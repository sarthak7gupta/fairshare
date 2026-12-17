from app.models import Expense, Settlement
from app.services.expense_payers import paid_map_for_expense
from app.services.simplifier import simplify_debts


def _settlement_affects_balance(st: Settlement) -> bool:
    return (getattr(st, "status", None) or "confirmed") != "pending"


def _round_money(n: float) -> float:
    return round(n, 2)


def compute_user_global_net_by_currency(
    user_id: str,
    expenses: list[Expense],
    settlements: list[Settlement],
) -> dict[str, float]:
    """Positive = user is owed money overall, negative = user owes. Per currency."""
    nets: dict[str, float] = {}

    def bump(currency: str, delta: float) -> None:
        cur = currency or "INR"
        nets[cur] = _round_money(nets.get(cur, 0.0) + delta)

    for exp in expenses:
        if exp.is_deleted:
            continue
        split_map = {s.user_id: s.amount for s in exp.splits}
        paid_map = paid_map_for_expense(exp)
        if user_id not in split_map and user_id not in paid_map:
            continue
        cur = exp.currency or "INR"
        if user_id in paid_map:
            bump(cur, paid_map[user_id])
        if user_id in split_map:
            bump(cur, -split_map[user_id])

    for st in settlements:
        if not _settlement_affects_balance(st):
            continue
        if st.payer_id != user_id and st.receiver_id != user_id:
            continue
        cur = st.currency or "INR"
        if st.payer_id == user_id:
            bump(cur, st.amount)
        if st.receiver_id == user_id:
            bump(cur, -st.amount)

    return {k: v for k, v in nets.items() if abs(v) >= 0.005}


def compute_group_net_balances(
    expenses: list[Expense],
    settlements: list[Settlement],
) -> dict[str, float]:
    net_balances: dict[str, float] = {}

    for exp in expenses:
        if exp.is_deleted:
            continue
        for uid, paid_amt in paid_map_for_expense(exp).items():
            net_balances[uid] = net_balances.get(uid, 0.0) + paid_amt
        for split in exp.splits:
            net_balances[split.user_id] = net_balances.get(split.user_id, 0.0) - split.amount

    for st in settlements:
        if not _settlement_affects_balance(st):
            continue
        net_balances[st.payer_id] = net_balances.get(st.payer_id, 0.0) + st.amount
        net_balances[st.receiver_id] = net_balances.get(st.receiver_id, 0.0) - st.amount

    return net_balances


def simplify_group_debts(
    expenses: list[Expense],
    settlements: list[Settlement],
):
    net_balances = compute_group_net_balances(expenses, settlements)
    return simplify_debts(net_balances)
