import pytest
from app.services.currency import generate_upi_link
from app.services.split_calculator import ParticipantCandidate, calculate_splits

def test_exact_split_valid():
    candidates = [
        ParticipantCandidate(user_id="u1"),
        ParticipantCandidate(user_id="u2"),
    ]
    res = calculate_splits(
        50.00,
        "EXACT",
        candidates,
        split_data={"exact": {"u1": 32.50, "u2": 17.50}},
    )
    assert res.splits["u1"] == 32.50
    assert res.splits["u2"] == 17.50

def test_exact_split_mismatch_raises():
    candidates = [
        ParticipantCandidate(user_id="u1"),
        ParticipantCandidate(user_id="u2"),
    ]
    with pytest.raises(ValueError):
        calculate_splits(
            50.00,
            "EXACT",
            candidates,
            split_data={"exact": {"u1": 30.00, "u2": 15.00}},
        )

def test_shares_split():
    candidates = [
        ParticipantCandidate(user_id="u1"),
        ParticipantCandidate(user_id="u2"),
    ]
    # 2 shares vs 1 share of $30.00 -> $20.00 and $10.00
    res = calculate_splits(
        30.00,
        "SHARES",
        candidates,
        split_data={"shares": {"u1": 2, "u2": 1}},
    )
    assert res.splits["u1"] == 20.00
    assert res.splits["u2"] == 10.00

def test_percentage_split():
    candidates = [
        ParticipantCandidate(user_id="u1"),
        ParticipantCandidate(user_id="u2"),
    ]
    res = calculate_splits(
        100.00,
        "PERCENTAGE",
        candidates,
        split_data={"percentages": {"u1": 60, "u2": 40}},
    )
    assert res.splits["u1"] == 60.00
    assert res.splits["u2"] == 40.00

def test_percentage_split_not_100():
    candidates = [ParticipantCandidate(user_id="u1")]
    with pytest.raises(ValueError):
        calculate_splits(
            100.00,
            "PERCENTAGE",
            candidates,
            split_data={"percentages": {"u1": 95}},
        )

def test_adjustment_split():
    candidates = [
        ParticipantCandidate(user_id="u1"),
        ParticipantCandidate(user_id="u2"),
    ]
    # Total $40. u1 gets +$10 adjustment -> pool is $30. Base is $15 each.
    # u1 pays 15 + 10 = 25, u2 pays 15
    res = calculate_splits(
        40.00,
        "ADJUSTMENT",
        candidates,
        split_data={"adjustments": {"u1": 10.00, "u2": 0.00}},
    )
    assert res.splits["u1"] == 25.00
    assert res.splits["u2"] == 15.00

def test_upi_link_generation():
    link = generate_upi_link("john@upi", "John Doe", 250.50, "Dinner split")
    assert "pa=john%40upi" in link or "pa=john@upi" in link
    assert "am=250.50" in link
    assert "cu=INR" in link
