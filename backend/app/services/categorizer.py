"""Auto-categorize expense descriptions using lexicon + fuzzy token match."""

from __future__ import annotations

from difflib import SequenceMatcher
from functools import lru_cache
import json
from pathlib import Path
import re

DEFAULT_CATEGORY = "other"

_LEXICON_PATH = Path(__file__).resolve().parent.parent / "data" / "category_lexicon.json"


@lru_cache(maxsize=1)
def _load_maps() -> tuple[dict[str, str], list[str]]:
    raw = json.loads(_LEXICON_PATH.read_text(encoding="utf-8"))
    exact: dict[str, str] = {}
    for row in raw["entries"]:
        exact[row["k"]] = row["c"]
    keys = list(exact.keys())
    return exact, keys


def _normalize(text: str) -> str:
    t = text.lower()
    t = re.sub(r"[^a-z0-9\s@]", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t


def _fuzzy_category(token: str, exact: dict[str, str], keys: list[str]) -> str | None:
    if token in exact:
        return exact[token]
    if len(token) < 3:
        return None
    best_cat = None
    best_score = 0.0
    # Only compare to keys of similar length for speed
    for k in keys:
        if abs(len(k) - len(token)) > 2:
            continue
        score = SequenceMatcher(None, token, k).ratio()
        if score > best_score and score >= 0.84:
            best_score = score
            best_cat = exact[k]
    return best_cat


def suggest_category(description: str, notes: str | None = None) -> str:
    text = _normalize(f"{description or ''} {notes or ''}")
    if not text:
        return DEFAULT_CATEGORY

    exact, keys = _load_maps()
    scores: dict[str, float] = {}

    # Full-text substring match for multi-word keywords (longest first)
    for k, cat in sorted(exact.items(), key=lambda x: -len(x[0])):
        if len(k) >= 4 and k in text:
            scores[cat] = scores.get(cat, 0) + len(k)

    for token in text.split():
        cat = _fuzzy_category(token, exact, keys)
        if cat:
            scores[cat] = scores.get(cat, 0) + 2.0

    if not scores:
        return DEFAULT_CATEGORY
    return max(scores.items(), key=lambda x: x[1])[0]


def category_labels() -> dict[str, str]:
    return {
        "groceries": "Groceries",
        "food_dining": "Food & dining",
        "transport": "Transport",
        "rent_housing": "Rent & housing",
        "utilities": "Utilities & bills",
        "entertainment": "Entertainment",
        "travel": "Travel",
        "healthcare": "Healthcare",
        "shopping": "Shopping",
        "personal_care": "Personal care",
        "education": "Education",
        "subscriptions": "Subscriptions",
        "fees_charges": "Fees & taxes",
        "office_work": "Office & work",
        "wedding_events": "Wedding & events",
        "other": "Other",
    }
