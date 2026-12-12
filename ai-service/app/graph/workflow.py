import re
from typing import Any, Literal, TypedDict

from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field

from app.config import settings
from app.db.postgres import execute_readonly_query
from app.models import ChartSpec
from app.security.sql_validator import SQLValidationError, validate_and_limit_sql


class AgentState(TypedDict):
    """State passed between LangGraph nodes."""

    question: str
    schema_context: str
    sql: str
    rows: list[dict[str, Any]]
    error: str | None
    retries: int
    summary: str
    chart: dict[str, str]


def _strip_sql_fences(text: str) -> str:
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:sql)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _get_llm() -> ChatGroq:
    if not settings.groq_api_key:
        raise ValueError("GROQ_API_KEY is not configured.")
    return ChatGroq(
        model=settings.groq_model,
        api_key=settings.groq_api_key,
        temperature=0.0,
    )


GENERATE_SQL_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You name is Black_Ai"
            "You are a Senior PostgreSQL Data Analyst. "
            "Given the database schema below, write a single valid PostgreSQL SELECT query "
            "to answer the user's question. Return ONLY the raw SQL query with no markdown, "
            "no explanations, and no comments.\n\n"
            "Schema:\n{schema_context}",
        ),
        ("human", "{question}"),
    ]
)

CORRECT_SQL_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are a Senior PostgreSQL Data Analyst. Fix the broken SQL query based on "
            "the error message and schema. Return ONLY the corrected raw PostgreSQL SELECT "
            "query with no markdown or explanation.\n\n"
            "Schema:\n{schema_context}",
        ),
        (
            "human",
            "Question: {question}\nFailed SQL:\n{failed_sql}\n\nError:\n{error}",
        ),
    ]
)


def generate_sql(state: AgentState) -> dict[str, Any]:
    """Generate an initial PostgreSQL SELECT query from the user's question."""
    chain = GENERATE_SQL_PROMPT | _get_llm()
    response = chain.invoke(
        {
            "schema_context": state["schema_context"],
            "question": state["question"],
        }
    )
    return {"sql": _strip_sql_fences(str(response.content)), "error": None}


def validate_sql(state: AgentState) -> dict[str, Any]:
    """Validate SQL AST with sqlglot and enforce LIMIT <= 500."""
    try:
        safe_sql = validate_and_limit_sql(state["sql"])
        return {"sql": safe_sql, "error": None}
    except SQLValidationError as exc:
        return {"error": f"Validation error: {exc}"}


def execute_sql(state: AgentState) -> dict[str, Any]:
    """Execute the validated SQL against analytics_db."""
    try:
        rows = execute_readonly_query(state["sql"])
        return {"rows": rows, "error": None}
    except Exception as exc:
        return {"error": f"PostgreSQL execution error: {exc}"}


def correct_sql(state: AgentState) -> dict[str, Any]:
    """Route validation or execution errors back to Groq to repair the SQL."""
    chain = CORRECT_SQL_PROMPT | _get_llm()
    response = chain.invoke(
        {
            "schema_context": state["schema_context"],
            "question": state["question"],
            "failed_sql": state["sql"],
            "error": state["error"] or "",
        }
    )
    return {
        "sql": _strip_sql_fences(str(response.content)),
        "retries": state["retries"] + 1,
        "error": None,
    }


class StructuredInsight(BaseModel):
    """Pydantic schema enforced on Groq's response in format_response."""

    summary: str = Field(
        ...,
        description="A concise 2-sentence plain-English business insight based on the query results.",
    )
    chart: ChartSpec


FORMAT_RESPONSE_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are a Business Intelligence Analyst. Given the user's question, the SQL columns, "
            "and sample rows, produce:\n"
            "1) A concise 2-sentence plain-English business insight.\n"
            "2) The best chart specification: 'line' for time trends, 'bar' for category comparisons, "
            "'pie' for small share breakdowns (<=6 items), or 'table' for detailed multi-column lists.\n"
            "x_key and y_key MUST exactly match column names from the rows (or '' for table).",
        ),
        (
            "human",
            "Question: {question}\nColumns: {columns}\nSample rows (up to 15):\n{sample_rows}",
        ),
    ]
)


def format_response(state: AgentState) -> dict[str, Any]:
    """Use Pydantic structured output to generate business summary and chart config."""
    rows = state["rows"]
    if not rows:
        return {
            "summary": "The query executed successfully, but no matching records were found.",
            "chart": {"type": "table", "x_key": "", "y_key": ""},
        }

    cols = list(rows[0].keys())
    structured_llm = _get_llm().with_structured_output(StructuredInsight)
    chain = FORMAT_RESPONSE_PROMPT | structured_llm

    try:
        insight = chain.invoke(
            {
                "question": state["question"],
                "columns": ", ".join(cols),
                "sample_rows": str(rows[:15]),
            }
        )
        return {
            "summary": insight.summary,
            "chart": insight.chart.model_dump(),
        }
    except Exception:
        x_key = cols[0] if cols else ""
        y_key = cols[1] if len(cols) > 1 else ""
        chart_type: Literal["bar", "line", "pie", "table"] = (
            "bar" if len(cols) >= 2 and isinstance(rows[0].get(y_key), (int, float)) else "table"
        )
        return {
            "summary": f"Query returned {len(rows)} row(s) for '{state['question']}'.",
            "chart": {"type": chart_type, "x_key": x_key, "y_key": y_key},
        }


def _route_after_validate(state: AgentState) -> Literal["execute_sql", "correct_sql", "__end__"]:
    if state.get("error"):
        if state["retries"] < settings.max_sql_retries:
            return "correct_sql"
        return "__end__"
    return "execute_sql"


def _route_after_execute(state: AgentState) -> Literal["format_response", "correct_sql", "__end__"]:
    if state.get("error"):
        if state["retries"] < settings.max_sql_retries:
            return "correct_sql"
        return "__end__"
    return "format_response"


def build_sql_graph():
    """Compile and return the self-correcting LangGraph StateGraph."""
    graph = StateGraph(AgentState)

    graph.add_node("generate_sql", generate_sql)
    graph.add_node("validate_sql", validate_sql)
    graph.add_node("execute_sql", execute_sql)
    graph.add_node("correct_sql", correct_sql)
    graph.add_node("format_response", format_response)

    graph.add_edge(START, "generate_sql")
    graph.add_edge("generate_sql", "validate_sql")
    graph.add_conditional_edges("validate_sql", _route_after_validate)
    graph.add_conditional_edges("execute_sql", _route_after_execute)
    graph.add_edge("correct_sql", "validate_sql")
    graph.add_edge("format_response", END)

    return graph.compile()


sql_copilot_graph = build_sql_graph()
