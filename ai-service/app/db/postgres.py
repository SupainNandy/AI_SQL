from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

from app.config import settings


def _build_sqlalchemy_url(raw_url: str) -> str:
    if raw_url.startswith("postgresql://"):
        return raw_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return raw_url


engine: Engine = create_engine(
    _build_sqlalchemy_url(settings.analytics_database_url),
    pool_size=5,
    max_overflow=10,
    pool_pre_ping=True,
)


def serialize_value(value: Any) -> Any:
    """Convert PostgreSQL-specific types into JSON-serializable Python primitives."""
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, UUID):
        return str(value)
    return value


def serialize_rows(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Serialize all values in a list of database row dictionaries."""
    return [
        {key: serialize_value(val) for key, val in row.items()}
        for row in rows
    ]


def execute_readonly_query(sql: str) -> list[dict[str, Any]]:
    """Execute a validated SELECT query using SQLAlchemy connection pool."""
    with engine.connect() as conn:
        result = conn.execute(text(sql))
        rows = [dict(row) for row in result.mappings().all()]
        return serialize_rows(rows)


def get_schema_context() -> str:
    """Fetch table and column metadata from analytics_db for LLM prompting."""
    schema_sql = """
        SELECT table_name, column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position;
    """
    rows = execute_readonly_query(schema_sql)
    tables: dict[str, list[str]] = {}
    for row in rows:
        tbl = str(row["table_name"])
        col = f"{row['column_name']} ({row['data_type']})"
        tables.setdefault(tbl, []).append(col)

    lines = [
        f"Table {tbl}: {', '.join(cols)}"
        for tbl, cols in tables.items()
    ]
    return "\n".join(lines)