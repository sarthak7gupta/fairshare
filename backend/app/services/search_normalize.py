"""Match frontend @fairshare/core searchNormalize for server-side expense q filter."""

import re
import unicodedata


def normalize_for_search(text: str) -> str:
    s = unicodedata.normalize("NFD", (text or "").lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return " ".join(s.split())


def matches_expense_search(description: str, notes: str | None, query: str) -> bool:
    q = normalize_for_search(query)
    if not q:
        return True
    hay = normalize_for_search(f"{description} {notes or ''}")
    if q in hay:
        return True
    return all(len(w) < 2 or w in hay for w in q.split())


def expense_search_sql_words(query: str) -> list[str] | None:
    """Tokens for coarse SQL LIKE prefilter (refine with matches_expense_search)."""
    normalized = normalize_for_search(query)
    if not normalized:
        return None
    words = [w for w in normalized.split() if len(w) >= 2]
    if not words and len(normalized) >= 2:
        words = [normalized]
    return words or None


def matches_activity_search(
    summary: str,
    previous_state: dict | None,
    new_state: dict | None,
    query: str,
) -> bool:
    desc = None
    notes = None
    if isinstance(new_state, dict):
        if isinstance(new_state.get("description"), str):
            desc = new_state["description"]
        if isinstance(new_state.get("notes"), str):
            notes = new_state["notes"]
    if desc is None and isinstance(previous_state, dict):
        if isinstance(previous_state.get("description"), str):
            desc = previous_state["description"]
    hay_parts = [summary]
    if desc:
        hay_parts.append(desc)
    return matches_expense_search(" ".join(hay_parts), notes, query)
