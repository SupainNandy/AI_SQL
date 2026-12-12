import re
from dataclasses import dataclass, field


@dataclass
class TableSchema:
    name: str
    columns: list[str] = field(default_factory=list)
    fk_neighbors: set[str] = field(default_factory=set)


_STOPWORDS = {
    "the",
    "a",
    "an",
    "of",
    "in",
    "on",
    "for",
    "to",
    "by",
    "with",
    "is",
    "are",
    "was",
    "were",
    "what",
    "which",
    "who",
    "how",
    "many",
    "much",
    "show",
    "me",
    "list",
    "get",
    "find",
    "all",
    "top",
    "last",
    "total",
    "and",
    "or",
}


def _tokenize(text: str) -> set[str]:
    tokens = set(re.findall(r"[a-z0-9]+", text.lower()))
    expanded: set[str] = set()
    for t in tokens:
        if t in _STOPWORDS or len(t) < 2:
            continue
        expanded.add(t)
        # Simple singular/plural normalization
        if t.endswith("s") and len(t) > 3:
            expanded.add(t[:-1])
    return expanded


def prune_tables(
    question: str,
    tables: dict[str, TableSchema],
    top_k: int = 5,
) -> list[TableSchema]:
    """Select the top_k most relevant tables for a question, including 1-hop FK neighbors."""
    if len(tables) <= top_k:
        return list(tables.values())

    q_tokens = _tokenize(question)
    scored: list[tuple[float, str]] = []

    for tbl_name, tbl in tables.items():
        name_tokens = _tokenize(tbl_name.replace("_", " "))
        col_tokens = _tokenize(" ".join(tbl.columns).replace("_", " "))

        name_overlap = len(q_tokens & name_tokens) * 3.0
        col_overlap = len(q_tokens & col_tokens) * 1.0
        score = name_overlap + col_overlap
        scored.append((score, tbl_name))

    scored.sort(key=lambda item: item[0], reverse=True)
    selected_names: list[str] = [name for _, name in scored[:top_k]]
    selected_set = set(selected_names)

    # Include 1-hop foreign-key neighbors so JOINs remain valid
    for name in list(selected_names):
        for neighbor in tables[name].fk_neighbors:
            if neighbor in tables and neighbor not in selected_set:
                selected_set.add(neighbor)
                selected_names.append(neighbor)

    return [tables[name] for name in selected_names]
