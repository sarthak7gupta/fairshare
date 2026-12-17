import json
from pathlib import Path

from app.services.categorizer import suggest_category

LEXICON = Path(__file__).resolve().parent.parent / "app" / "data" / "category_lexicon.json"


def test_lexicon_has_many_entries():
    data = json.loads(LEXICON.read_text())
    assert len(data["entries"]) >= 1000


def test_milk_is_groceries():
    assert suggest_category("Bought milk from kirana") == "groceries"


def test_misspelling_milc():
    assert suggest_category("milc packet") == "groceries"


def test_uber_transport():
    assert suggest_category("Uber ride home") == "transport"
