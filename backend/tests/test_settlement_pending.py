from app.models import Settlement
from app.services.group_balances import compute_group_net_balances


def test_pending_settlement_does_not_affect_balance():
    class Exp:
        is_deleted = False
        payer_id = "a"
        amount = 100.0
        splits = [type("S", (), {"user_id": "b", "amount": 100.0})()]

    pending = Settlement(
        payer_id="b",
        receiver_id="a",
        amount=100.0,
        currency="INR",
        status="pending",
    )
    confirmed = Settlement(
        payer_id="b",
        receiver_id="a",
        amount=50.0,
        currency="INR",
        status="confirmed",
    )

    nets_pending_only = compute_group_net_balances([Exp()], [pending])
    nets_confirmed = compute_group_net_balances([Exp()], [confirmed])

    assert abs(nets_pending_only["a"] - 100.0) < 0.01
    assert abs(nets_pending_only["b"] + 100.0) < 0.01
    assert abs(nets_confirmed["a"] - 50.0) < 0.01
    assert abs(nets_confirmed["b"] + 50.0) < 0.01
