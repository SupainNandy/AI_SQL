from typing import Any, Literal

from pydantic import BaseModel, Field


class QueryRequest(BaseModel):
    """Incoming natural-language BI question."""

    question: str = Field(..., min_length=3, max_length=1000)


class ChartSpec(BaseModel):
    """Chart rendering configuration for the frontend."""

    type: Literal["bar", "line", "pie", "table"] = "table"
    x_key: str = ""
    y_key: str = ""


class QueryResponse(BaseModel):
    """Structured response returned by POST /query."""

    sql: str
    rows: list[dict[str, Any]]
    summary: str
    chart: ChartSpec
    retries_used: int = 0
