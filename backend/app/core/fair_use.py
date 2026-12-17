"""Free-account fair-use quotas — keep in sync with packages/core/src/guestLimits.ts."""

from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Expense, ExpenseSplit, GroupMember, Settlement

ACCOUNT_FAIR_USE_LIMITS = {
    "max_groups": 200,
    "max_transactions_per_scope": 5000,
}


async def count_user_group_memberships(db: AsyncSession, user_id: str) -> int:
    stmt = select(func.count()).select_from(GroupMember).where(GroupMember.user_id == user_id)
    return int((await db.execute(stmt)).scalar_one())


async def count_user_transactions_in_scope(
    db: AsyncSession,
    user_id: str,
    group_id: str | None,
) -> int:
    split_exp_ids = select(ExpenseSplit.expense_id).where(ExpenseSplit.user_id == user_id)
    exp_filters = [
        Expense.is_deleted.is_(False),
        or_(Expense.payer_id == user_id, Expense.id.in_(split_exp_ids)),
    ]
    if group_id is None:
        exp_filters.append(Expense.group_id.is_(None))
    else:
        exp_filters.append(Expense.group_id == group_id)

    exp_stmt = select(func.count()).select_from(Expense).where(*exp_filters)
    exp_count = int((await db.execute(exp_stmt)).scalar_one())

    set_filters = [
        or_(Settlement.payer_id == user_id, Settlement.receiver_id == user_id),
    ]
    if group_id is None:
        set_filters.append(Settlement.group_id.is_(None))
    else:
        set_filters.append(Settlement.group_id == group_id)

    set_stmt = select(func.count()).select_from(Settlement).where(*set_filters)
    set_count = int((await db.execute(set_stmt)).scalar_one())
    return exp_count + set_count


def assert_account_group_limit(current_count: int) -> None:
    cap = ACCOUNT_FAIR_USE_LIMITS["max_groups"]
    if current_count >= cap:
        raise HTTPException(
            status_code=403,
            detail=f"Fair-use limit: {cap} groups max on a free account. Contact support if you need more.",
        )


def assert_account_transaction_limit(current_count: int) -> None:
    cap = ACCOUNT_FAIR_USE_LIMITS["max_transactions_per_scope"]
    if current_count >= cap:
        raise HTTPException(
            status_code=403,
            detail=(
                f"Fair-use limit: {cap} expenses and settlements per group (or friend ledger). "
                "Contact support if you need more."
            ),
        )


async def ensure_user_can_join_another_group(db: AsyncSession, user_id: str) -> None:
    """Call before adding a user to a new group membership."""
    count = await count_user_group_memberships(db, user_id)
    assert_account_group_limit(count)


async def ensure_user_can_add_transaction(
    db: AsyncSession,
    user_id: str,
    group_id: str | None,
) -> None:
    count = await count_user_transactions_in_scope(db, user_id, group_id)
    assert_account_transaction_limit(count)
