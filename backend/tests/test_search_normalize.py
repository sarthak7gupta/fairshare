from app.services.search_normalize import (
    expense_search_sql_words,
    matches_activity_search,
    matches_expense_search,
)


def test_matches_expense_search_substring():
    assert matches_expense_search("Rapido to office", None, "rapido")


def test_matches_expense_search_multi_word():
    assert matches_expense_search("Team chai break", "paid cash", "chai break")


def test_empty_query_matches_all():
    assert matches_expense_search("Anything", None, "")


def test_matches_activity_search_summary():
    assert matches_activity_search(
        "Added 'Groceries' expense",
        None,
        {"description": "Groceries", "notes": "BigBasket"},
        "bigbasket",
    )


def test_expense_search_sql_words():
    assert expense_search_sql_words("chai break") == ["chai", "break"]
    assert expense_search_sql_words("  ") is None
