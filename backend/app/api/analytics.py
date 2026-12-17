from collections import defaultdict
from datetime import timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.time import UTC, now_utc, to_utc
from app.db.session import get_db
from app.models import Expense, GroupMember, Settlement, User
from app.services.categorizer import category_labels, suggest_category
from app.services.expense_payers import paid_map_for_expense

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/suggest-category")
async def suggest_category_api(q: str, notes: str | None = None):
    return {"category": suggest_category(q, notes), "labels": category_labels()}


@router.get("/me")
async def my_analytics(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    months: int = 6,
) -> dict[str, Any]:
    gm = await db.execute(
        select(GroupMember.group_id).where(GroupMember.user_id == current_user.id)
    )
    group_ids = [r[0] for r in gm.all()]

    stmt = (
        select(Expense)
        .options(selectinload(Expense.splits), selectinload(Expense.payers))
        .where(Expense.is_deleted == False)
    )
    if group_ids:
        stmt = stmt.where(
            (Expense.group_id.in_(group_ids))
            | (Expense.group_id.is_(None))
        )
    else:
        stmt = stmt.where(Expense.group_id.is_(None))

    res = await db.execute(stmt)
    expenses = list(res.scalars().all())

    set_stmt = select(Settlement).where(
        (Settlement.payer_id == current_user.id) | (Settlement.receiver_id == current_user.id)
    )
    set_res = await db.execute(set_stmt)
    settlements = list(set_res.scalars().all())

    by_category: dict[str, float] = defaultdict(float)
    by_month: dict[str, float] = defaultdict(float)
    by_currency: dict[str, float] = defaultdict(float)
    your_share_total = 0.0

    cutoff = now_utc() - timedelta(days=months * 31)

    for exp in expenses:
        split_map = {s.user_id: s.amount for s in exp.splits}
        paid_map = paid_map_for_expense(exp)
        if current_user.id not in split_map and current_user.id not in paid_map:
            continue
        share = split_map.get(current_user.id, 0.0)
        cat = exp.category or suggest_category(exp.description, exp.notes)
        cur = exp.currency or "INR"
        by_category[cat] += share
        by_currency[cur] += share
        your_share_total += share
        exp_date = to_utc(exp.date, assume_tz=UTC)
        if exp_date >= cutoff:
            key = exp_date.strftime("%Y-%m")
            by_month[key] += share

    labels = category_labels()
    category_breakdown = [
        {
            "category": cat,
            "label": labels.get(cat, cat),
            "amount": round(amt, 2),
        }
        for cat, amt in sorted(by_category.items(), key=lambda x: -x[1])
        if abs(amt) >= 0.01
    ]

    monthly = [
        {"month": m, "your_share": round(by_month[m], 2)}
        for m in sorted(by_month.keys())
    ]

    settlement_out = sum(
        s.amount
        for s in settlements
        if s.payer_id == current_user.id
        and s.currency == "INR"
        and (s.status or "confirmed") != "pending"
    )
    settlement_in = sum(
        s.amount
        for s in settlements
        if s.receiver_id == current_user.id
        and s.currency == "INR"
        and (s.status or "confirmed") != "pending"
    )

    return {
        "months": months,
        "your_share_total": round(your_share_total, 2),
        "by_currency": {k: round(v, 2) for k, v in by_currency.items()},
        "category_breakdown": category_breakdown,
        "monthly_spend": monthly,
        "settlements_paid_inr": round(settlement_out, 2),
        "settlements_received_inr": round(settlement_in, 2),
        "expense_count": len(
            [
                e
                for e in expenses
                if current_user.id in {s.user_id for s in e.splits}
                or current_user.id in paid_map_for_expense(e)
            ]
        ),
        "labels": labels,
    }
