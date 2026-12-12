from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

from app.config import settings
from app.db.schema_pruner import TableSchema, prune_tables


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


def get_schema_context(question: str | None = None, top_k: int = 5) -> str:
    """Fetch table and column metadata from analytics_db, optionally pruned for the question."""
    schema_sql = """
        SELECT table_name, column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position;
    """
    fk_sql = """
        SELECT
            tc.table_name AS source_table,
            ccu.table_name AS target_table
        FROM information_schema.table_constraints tc
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
            AND tc.table_schema = ccu.table_schema
        WHERE tc.table_schema = 'public'
          AND tc.constraint_type = 'FOREIGN KEY';
    """
    rows = execute_readonly_query(schema_sql)
    fk_rows = execute_readonly_query(fk_sql)

    tables: dict[str, TableSchema] = {}
    for row in rows:
        tbl = str(row["table_name"])
        col = f"{row['column_name']} ({row['data_type']})"
        if tbl not in tables:
            tables[tbl] = TableSchema(name=tbl)
        tables[tbl].columns.append(col)

    for fk in fk_rows:
        src = str(fk["source_table"])
        tgt = str(fk["target_table"])
        if src in tables and tgt in tables and src != tgt:
            tables[src].fk_neighbors.add(tgt)
            tables[tgt].fk_neighbors.add(src)

    selected = (
        prune_tables(question, tables, top_k=top_k)
        if question
        else list(tables.values())
    )

    lines = [
        f"Table {tbl.name}: {', '.join(tbl.columns)}"
        for tbl in selected
    ]
    return "\n".join(lines)