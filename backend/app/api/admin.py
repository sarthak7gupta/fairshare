from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import get_db
from app.models import Expense, Group, Settlement, User
from app.services.categorizer import category_labels

router = APIRouter(prefix="/admin", tags=["admin"])


def require_admin(x_admin_key: Annotated[str | None, Header()] = None) -> None:
    if not settings.ADMIN_API_KEY:
        raise HTTPException(status_code=503, detail="Admin API not configured")
    if not x_admin_key or x_admin_key != settings.ADMIN_API_KEY:
        raise HTTPException(status_code=403, detail="Invalid admin key")


@router.get("/metrics")
async def admin_metrics(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[None, Depends(require_admin)],
):
    users_total = (await db.execute(select(func.count()).select_from(User))).scalar_one()
    registered = (
        await db.execute(select(func.count()).select_from(User).where(User.is_ghost == False))
    ).scalar_one()
    ghosts = (
        await db.execute(select(func.count()).select_from(User).where(User.is_ghost == True))
    ).scalar_one()
    groups = (await db.execute(select(func.count()).select_from(Group))).scalar_one()
    expenses = (
        await db.execute(
            select(func.count()).select_from(Expense).where(Expense.is_deleted == False)
        )
    ).scalar_one()
    settlements = (await db.execute(select(func.count()).select_from(Settlement))).scalar_one()

    cat_rows = await db.execute(
        select(Expense.category, func.count())
        .where(Expense.is_deleted == False)
        .group_by(Expense.category)
    )
    by_category = {row[0] or "other": row[1] for row in cat_rows.all()}

    currency_rows = await db.execute(
        select(Expense.currency, func.sum(Expense.amount))
        .where(Expense.is_deleted == False)
        .group_by(Expense.currency)
    )
    volume_by_currency = {row[0]: round(float(row[1] or 0), 2) for row in currency_rows.all()}

    split_types = await db.execute(
        select(Expense.split_type, func.count())
        .where(Expense.is_deleted == False)
        .group_by(Expense.split_type)
    )

    return {
        "users_total": users_total,
        "users_registered": registered,
        "ghost_users": ghosts,
        "groups": groups,
        "expenses": expenses,
        "settlements": settlements,
        "expenses_by_category": by_category,
        "volume_by_currency": volume_by_currency,
        "split_types": {row[0]: row[1] for row in split_types.all()},
        "category_labels": category_labels(),
        "pii": "none — aggregate counts only",
    }
