from fastapi import FastAPI, HTTPException

from app.db.postgres import get_schema_context
from app.graph.workflow import sql_copilot_graph
from app.models import ChartSpec, QueryRequest, QueryResponse

app = FastAPI(
    title="AI SQL & BI Copilot - AI Service",
    version="0.2.0",
    description="LangGraph + Groq + sqlglot read-only SQL generation service.",
)


@app.get("/health")
def health_check() -> dict[str, str]:
    """Liveness probe."""
    return {"status": "ok"}


@app.post("/query", response_model=QueryResponse)
def run_query(request: QueryRequest) -> QueryResponse:
    """Translate a natural-language question into safe SQL and return rows + chart config."""
    try:
        schema_context = get_schema_context(question=request.question)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Failed to introspect analytics_db schema: {exc}",
        ) from exc

    initial_state = {
        "question": request.question,
        "schema_context": schema_context,
        "sql": "",
        "rows": [],
        "error": None,
        "retries": 0,
        "summary": "",
        "chart": {"type": "table", "x_key": "", "y_key": ""},
    }

    try:
        result = sql_copilot_graph.invoke(initial_state)
    except ValueError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    if result.get("error"):
        raise HTTPException(
            status_code=422,
            detail=f"Could not produce a valid query after retries: {result['error']}",
        )

    return QueryResponse(
        sql=result["sql"],
        rows=result["rows"],
        summary=result["summary"],
        chart=ChartSpec(**result["chart"]),
        retries_used=result["retries"],
    )
