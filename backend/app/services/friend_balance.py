from __future__ import annotations

from dataclasses import dataclass, field

from app.models import Expense, Settlement
from app.services.expense_payers import paid_map_for_expense

DIRECT_KEY = "__direct__"


def _settlement_affects_balance(st: Settlement) -> bool:
    return (st.status or "confirmed") != "pending"


@dataclass
class FriendBalanceBreakdown:
    group_id: str | None
    group_name: str
    balances_by_currency: dict[str, float] = field(default_factory=dict)


def _bump(bucket: dict[str, float], currency: str, delta: float) -> None:
    cur = currency or "INR"
    bucket[cur] = bucket.get(cur, 0.0) + delta


def _prune(bucket: dict[str, float]) -> dict[str, float]:
    return {k: round(v, 2) for k, v in bucket.items() if abs(v) >= 0.005}


def _pair_contribution(
    exp: Expense,
    split_map: dict[str, float],
    current_user_id: str,
    friend_id: str,
    currency: str,
    bucket: dict[str, float],
) -> None:
    paid_map = paid_map_for_expense(exp)
    delta = split_map.get(friend_id, 0.0) - paid_map.get(friend_id, 0.0)
    _bump(bucket, currency, delta)


def _expense_involves_pair(exp: Expense, current_user_id: str, friend_id: str) -> bool:
    split_u = {s.user_id for s in exp.splits}
    paid_u = set(paid_map_for_expense(exp).keys())
    involved = split_u | paid_u
    return current_user_id in involved and friend_id in involved


def compute_friend_balance(
    current_user_id: str,
    friend_id: str,
    expenses: list[Expense],
    settlements: list[Settlement],
    group_names: dict[str, str],
) -> tuple[dict[str, float], list[FriendBalanceBreakdown]]:
    """Positive balance = friend owes current user (same as settlements API)."""
    buckets: dict[str, dict[str, float]] = {}
    bucket_labels: dict[str, tuple[str | None, str]] = {
        DIRECT_KEY: (None, "Direct expenses"),
    }

    def get_bucket(key: str, group_id: str | None) -> dict[str, float]:
        if key not in buckets:
            buckets[key] = {}
            if key != DIRECT_KEY and group_id:
                bucket_labels[key] = (group_id, group_names.get(group_id, "Group"))
        return buckets[key]

    for exp in expenses:
        if not _expense_involves_pair(exp, current_user_id, friend_id):
            continue
        split_map = {s.user_id: s.amount for s in exp.splits}
        key = exp.group_id or DIRECT_KEY
        if key != DIRECT_KEY and key not in bucket_labels:
            bucket_labels[key] = (exp.group_id, group_names.get(exp.group_id or "", "Group"))
        _pair_contribution(
            exp,
            split_map,
            current_user_id,
            friend_id,
            exp.currency or "INR",
            get_bucket(key, exp.group_id),
        )

    for st in settlements:
        if not _settlement_affects_balance(st):
            continue
        if not (
            (st.payer_id == current_user_id and st.receiver_id == friend_id)
            or (st.payer_id == friend_id and st.receiver_id == current_user_id)
        ):
            continue
        key = st.group_id or DIRECT_KEY
        if key != DIRECT_KEY and key not in bucket_labels:
            bucket_labels[key] = (st.group_id, group_names.get(st.group_id or "", "Group"))
        b = get_bucket(key, st.group_id)
        cur = st.currency or "INR"
        if st.payer_id == current_user_id:
            _bump(b, cur, st.amount)
        else:
            _bump(b, cur, -st.amount)

    total: dict[str, float] = {}
    for b in buckets.values():
        for cur, amt in b.items():
            _bump(total, cur, amt)

    breakdown: list[FriendBalanceBreakdown] = []
    # Stable order: named groups first (alpha), direct last
    keys = [k for k in buckets if k != DIRECT_KEY]
    keys.sort(key=lambda k: bucket_labels.get(k, (None, k))[1].lower())
    if DIRECT_KEY in buckets:
        keys.append(DIRECT_KEY)

    for key in keys:
        gid, label = bucket_labels[key]
        pruned = _prune(buckets[key])
        breakdown.append(
            FriendBalanceBreakdown(
                group_id=gid,
                group_name=label,
                balances_by_currency=pruned,
            )
        )

    return _prune(total), breakdown
