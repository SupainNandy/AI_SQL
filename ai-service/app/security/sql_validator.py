import sqlglot
from sqlglot import exp

from app.config import settings

FORBIDDEN_EXPRESSION_TYPES: tuple[type[exp.Expression], ...] = (
    exp.Insert,
    exp.Update,
    exp.Delete,
    exp.Drop,
    exp.Alter,
    exp.Create,
    exp.Command,
    exp.TruncateTable,
)


class SQLValidationError(ValueError):
    """Raised when generated SQL violates zero-trust read-only rules."""


def validate_and_limit_sql(raw_sql: str, max_rows: int = settings.max_result_rows) -> str:
    """Parse SQL with sqlglot, allow a single SELECT, block mutations, and enforce LIMIT."""
    cleaned = raw_sql.strip().rstrip(";").strip()
    if not cleaned:
        raise SQLValidationError("Generated SQL is empty.")

    try:
        parsed = sqlglot.parse(cleaned, read="postgres")
    except sqlglot.errors.ParseError as exc:
        raise SQLValidationError(f"SQL syntax error: {exc}") from exc

    if len(parsed) != 1 or parsed[0] is None:
        raise SQLValidationError("Only a single SQL statement is allowed.")

    statement = parsed[0]
    if not isinstance(statement, (exp.Select, exp.Union)):
        raise SQLValidationError(
            f"Only SELECT queries are permitted, got: {type(statement).__name__}"
        )

    for node in statement.walk():
        if isinstance(node, FORBIDDEN_EXPRESSION_TYPES):
            raise SQLValidationError(
                f"Forbidden SQL operation detected: {type(node).__name__}"
            )

    limit_expr = statement.args.get("limit")
    if limit_expr is None:
        statement = statement.limit(max_rows)
    elif isinstance(limit_expr, exp.Limit) and isinstance(limit_expr.expression, exp.Literal):
        try:
            if int(limit_expr.expression.this) > max_rows:
                statement = statement.limit(max_rows)
        except ValueError:
            statement = statement.limit(max_rows)

    return statement.sql(dialect="postgres")
