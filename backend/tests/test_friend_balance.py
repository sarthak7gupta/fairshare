from app.services.friend_balance import compute_friend_balance
from app.services.group_balances import compute_user_global_net_by_currency


class Split:
    def __init__(self, user_id: str, amount: float):
        self.user_id = user_id
        self.amount = amount


class Exp:
    def __init__(
        self,
        payer_id: str,
        splits: list[Split],
        *,
        amount: float = 100.0,
        group_id: str | None = None,
        currency: str = "INR",
    ):
        self.payer_id = payer_id
        self.splits = splits
        self.amount = amount
        self.group_id = group_id
        self.currency = currency
        self.is_deleted = False


def test_friend_balance_groups_and_direct():
    alice, bob = "alice", "bob"
    expenses = [
        Exp(
            alice,
            [Split(alice, 50), Split(bob, 50)],
            amount=100,
            group_id="g1",
            currency="USD",
        ),
        Exp(
            bob,
            [Split(alice, 500), Split(bob, 500)],
            amount=1000,
            group_id=None,
            currency="INR",
        ),
    ]
    total, breakdown = compute_friend_balance(
        alice,
        bob,
        expenses,
        [],
        {"g1": "Trip"},
    )
    assert total["USD"] == 50.0
    assert total["INR"] == -500.0
    assert len(breakdown) == 2
    assert breakdown[0].group_name == "Trip"
    assert breakdown[0].balances_by_currency["USD"] == 50.0
    assert breakdown[1].group_name == "Direct expenses"
    assert breakdown[1].balances_by_currency["INR"] == -500.0


class St:
    def __init__(
        self,
        payer_id: str,
        receiver_id: str,
        amount: float,
        *,
        currency: str = "INR",
    ):
        self.payer_id = payer_id
        self.receiver_id = receiver_id
        self.amount = amount
        self.currency = currency
        self.group_id = None


def test_user_global_net_by_currency():
    alice = "alice"
    expenses = [
        Exp(
            "bob",
            [Split(alice, 40), Split("bob", 60)],
            amount=100,
            currency="INR",
        ),
    ]
    settlements = [St(alice, "bob", 10, currency="INR")]
    nets = compute_user_global_net_by_currency(alice, expenses, settlements)
    assert nets["INR"] == -30.0
