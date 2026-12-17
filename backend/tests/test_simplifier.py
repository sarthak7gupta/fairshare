from app.services.simplifier import simplify_debts

def test_transitive_simplification():
    # Alice (A) paid $20 for Bob (B) -> A is +20, B is -20
    # Bob (B) paid $20 for Carol (C) -> B net 0, C is -20
    # Net balances: A: +20, B: 0, C: -20
    net_balances = {
        "A": 20.0,
        "B": 0.0,
        "C": -20.0,
    }
    transfers = simplify_debts(net_balances)
    assert len(transfers) == 1
    assert transfers[0].from_user_id == "C"
    assert transfers[0].to_user_id == "A"
    assert transfers[0].amount == 20.0

def test_cyclic_debt_elimination():
    # A owes B $10, B owes C $10, C owes A $10
    # Net balances for all three are 0
    net_balances = {
        "A": 0.0,
        "B": 0.0,
        "C": 0.0,
    }
    transfers = simplify_debts(net_balances)
    assert len(transfers) == 0

def test_four_party_dense_debt_simplification():
    # A paid 60 for A, B, C, D (15 each) -> A: +45, B: -15, C: -15, D: -15
    # B paid 40 for C and D (20 each) -> B: +40 - 15 = +25, C: -15 - 20 = -35, D: -15 - 20 = -35
    net_balances = {
        "A": 45.0,
        "B": 25.0,
        "C": -35.0,
        "D": -35.0,
    }
    transfers = simplify_debts(net_balances)
    # Number of transactions should be <= 3 (at most N-1 where N=4)
    assert len(transfers) <= 3
    total_paid = sum(t.amount for t in transfers)
    assert round(total_paid, 2) == 70.0
