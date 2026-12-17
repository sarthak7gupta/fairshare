"""Multi-payer contributions (Splitwise-style)."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import delete, select
from sqlalchemy import inspect as sa_inspect
from sqlalchemy.orm import selectinload

from app.models import Expense, ExpensePayer, GroupMember
from app.services.split_calculator import ParticipantCandidate, calculate_splits

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession


def paid_map_for_expense(expense: Expense) -> dict[str, float]:
    """Use loaded payers only — never lazy-load (async SQLAlchemy)."""
    try:
        insp = sa_inspect(expense)
        if "payers" not in insp.unloaded:
            payers = insp.dict.get("payers")
            if payers:
                return {p.user_id: p.amount for p in payers}
    except Exception:
        payers = getattr(expense, "payers", None)
        if payers:
            return {p.user_id: p.amount for p in payers}
    return {expense.payer_id: expense.amount}


EXPENSE_BALANCE_LOAD = (
    selectinload(Expense.payers),
)


def format_payer_summary(expense: Expense, names: dict[str, str]) -> str:
    paid = paid_map_for_expense(expense)
    if len(paid) <= 1:
        uid = next(iter(paid))
        return names.get(uid, expense.payer.name if expense.payer else "Someone")
    parts = []
    for uid, amt in sorted(paid.items(), key=lambda x: -x[1]):
        label = names.get(uid, uid)
        parts.append(f"{label} ({amt:.2f})")
    return ", ".join(parts)


async def replace_expense_payers(
    db: AsyncSession,
    expense: Expense,
    *,
    total_amount: float,
    payer_id: str | None,
    payer_ids: list[str] | None,
    payer_type: str | None,
    payer_data: dict | None,
    group_id: str | None,
) -> dict[str, float]:
    """Compute payer shares, sync expense.payer_id (largest share), and expense_payers rows."""
    ids = [x for x in (payer_ids or []) if x]
    if not ids:
        if not payer_id:
            raise ValueError("At least one payer is required")
        ids = [payer_id]

    if len(ids) == 1:
        paid = {ids[0]: total_amount}
        expense.payer_type = "SINGLE"
        expense.payer_data = None
    else:
        ptype = payer_type or "EQUAL"
        expense.payer_type = ptype
        expense.payer_data = payer_data
        candidates: list[ParticipantCandidate] = []
        if group_id:
            gm_stmt = select(GroupMember).where(
                GroupMember.group_id == group_id,
                GroupMember.user_id.in_(ids),
            )
            gm_res = await db.execute(gm_stmt)
            gm_map = {gm.user_id: gm for gm in gm_res.scalars().all()}
            for uid in ids:
                gm = gm_map.get(uid)
                candidates.append(
                    ParticipantCandidate(
                        user_id=uid,
                        odd_cents_count=gm.odd_cents_count if gm else 0,
                        joined_at=gm.joined_at if gm else None,
                    )
                )
        else:
            candidates = [ParticipantCandidate(user_id=uid) for uid in ids]
        calc = calculate_splits(
            total_amount=total_amount,
            split_type=ptype,
            participants=candidates,
            split_data=payer_data,
        )
        paid = calc.splits

    expense.payer_id = max(paid.items(), key=lambda x: x[1])[0]

    await db.execute(delete(ExpensePayer).where(ExpensePayer.expense_id == expense.id))
    await db.flush()

    for uid, amt in paid.items():
        db.add(ExpensePayer(expense_id=expense.id, user_id=uid, amount=amt))

    return paid
