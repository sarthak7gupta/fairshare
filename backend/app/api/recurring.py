from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.fair_use import ensure_user_can_add_transaction
from app.core.time import now_utc
from app.db.session import get_db
from app.models import ActivityLog, Group, GroupMember, RecurringExpense, User
from app.schemas.recurring import RecurringExpenseCreate, RecurringExpenseOut
from app.services.categorizer import suggest_category

router = APIRouter(prefix="/recurring-expenses", tags=["recurring-expenses"])


async def _assert_group_member(db: AsyncSession, group_id: str, user_id: str) -> Group:
    group = await db.get(Group, group_id)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    check = await db.execute(
        select(GroupMember).where(GroupMember.group_id == group_id, GroupMember.user_id == user_id)
    )
    if not check.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a member of this group")
    return group


@router.get("/", response_model=list[RecurringExpenseOut])
async def list_recurring(
    group_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    await _assert_group_member(db, group_id, current_user.id)
    res = await db.execute(
        select(RecurringExpense)
        .where(RecurringExpense.group_id == group_id)
        .order_by(RecurringExpense.created_at.desc())
    )
    return res.scalars().all()


@router.post("/", response_model=RecurringExpenseOut)
async def create_recurring(
    group_id: str,
    req: RecurringExpenseCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    await _assert_group_member(db, group_id, current_user.id)
    await ensure_user_can_add_transaction(db, current_user.id, group_id)

    payer_id = req.payer_id or current_user.id
    participant_ids = req.participant_ids or [payer_id]
    rec = RecurringExpense(
        group_id=group_id,
        created_by_id=current_user.id,
        payer_id=payer_id,
        description=req.description,
        amount=req.amount,
        currency=req.currency,
        split_type=req.split_type,
        split_data=req.split_data,
        participant_ids=participant_ids,
        notes=req.notes,
        category=req.category or suggest_category(req.description, req.notes),
        interval_days=req.interval_days,
        next_run_at=now_utc(),
        active=True,
    )
    db.add(rec)
    db.add(
        ActivityLog(
            actor_id=current_user.id,
            group_id=group_id,
            action="RECURRING_CREATED",
            summary=f"{current_user.name} scheduled “{req.description}” every {req.interval_days} days",
            affected_user_ids=participant_ids,
        )
    )
    await db.commit()
    await db.refresh(rec)
    return rec


@router.post("/{recurring_id}/pause", response_model=RecurringExpenseOut)
async def pause_recurring(
    recurring_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    rec = await db.get(RecurringExpense, recurring_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Not found")
    await _assert_group_member(db, rec.group_id, current_user.id)
    rec.active = False
    await db.commit()
    await db.refresh(rec)
    return rec


@router.post("/{recurring_id}/resume", response_model=RecurringExpenseOut)
async def resume_recurring(
    recurring_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    rec = await db.get(RecurringExpense, recurring_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Not found")
    await _assert_group_member(db, rec.group_id, current_user.id)
    rec.active = True
    rec.next_run_at = now_utc()
    await db.commit()
    await db.refresh(rec)
    return rec
