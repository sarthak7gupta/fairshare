from datetime import datetime, timezone
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user
from app.core.fair_use import ensure_user_can_add_transaction
from app.core.rate_limit import rate_limit
from app.core.time import to_utc
from app.db.session import get_db
from app.models import ActivityLog, Expense, ExpenseComment, ExpensePayer, ExpenseReaction, ExpenseSplit, GroupMember, User
from app.schemas.comment import ExpenseCommentCreate, ExpenseCommentOut
from app.schemas.expense import ExpenseCreate, ExpenseHistoryOut, ExpenseOut, ExpenseReactionOut, ExpenseReactionToggle, ExpenseUpdate
from app.services.activity import create_activity_record, generate_expense_diff
from app.services.expense_payers import paid_map_for_expense, replace_expense_payers
from app.core.realtime import realtime_manager
from app.services.notifications import notify_users
from app.services.split_calculator import ParticipantCandidate, calculate_splits

router = APIRouter(prefix="/expenses", tags=["expenses"])

EXPENSE_LOAD = (
    selectinload(Expense.payer),
    selectinload(Expense.splits).selectinload(ExpenseSplit.user),
    selectinload(Expense.payers).selectinload(ExpensePayer.user),
    selectinload(Expense.reactions).selectinload(ExpenseReaction.user),
)


async def _payer_display_name(db: AsyncSession, expense: Expense, paid_map: dict[str, float]) -> str:
    names: dict[str, str] = {}
    for uid in paid_map:
        user = await db.get(User, uid)
        names[uid] = user.name if user else "Someone"
    if len(paid_map) <= 1:
        uid = next(iter(paid_map))
        return names.get(uid, "Someone")
    parts = []
    for uid, amt in sorted(paid_map.items(), key=lambda x: -x[1]):
        parts.append(f"{names.get(uid, uid)} ({amt:.2f})")
    return ", ".join(parts)

@router.post("/", response_model=ExpenseOut, dependencies=[Depends(rate_limit(max_requests=60, window_seconds=60, key_prefix="expense"))])
async def create_expense(
    req: ExpenseCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    await ensure_user_can_add_transaction(db, current_user.id, req.group_id)
    payer_id = req.payer_id or current_user.id
    participant_ids = req.participant_ids or [payer_id]
    if payer_id not in participant_ids:
        # Payer might be paying for others without participating, which is valid
        pass

    # Gather participant candidates with their odd_cents_count if group exists
    candidates: List[ParticipantCandidate] = []
    if req.group_id:
        gm_stmt = select(GroupMember).where(
            GroupMember.group_id == req.group_id,
            GroupMember.user_id.in_(participant_ids),
        )
        gm_res = await db.execute(gm_stmt)
        gm_map = {gm.user_id: gm for gm in gm_res.scalars().all()}
        for uid in participant_ids:
            gm = gm_map.get(uid)
            candidates.append(
                ParticipantCandidate(
                    user_id=uid,
                    odd_cents_count=gm.odd_cents_count if gm else 0,
                    joined_at=gm.joined_at if gm else None,
                )
            )
    else:
        for uid in participant_ids:
            candidates.append(ParticipantCandidate(user_id=uid))

    # Calculate splits
    calc_res = calculate_splits(
        total_amount=req.amount,
        split_type=req.split_type,
        participants=candidates,
        split_data=req.split_data,
    )

    # Increment odd_cents_count for members who received extra remainder cents
    if req.group_id and calc_res.incremented_user_ids:
        for uid in calc_res.incremented_user_ids:
            gm = gm_map.get(uid)
            if gm:
                gm.odd_cents_count += 1

    expense = Expense(
        group_id=req.group_id,
        payer_id=payer_id,
        description=req.description,
        amount=req.amount,
        currency=req.currency,
        split_type=req.split_type,
        split_data=req.split_data,
        date=to_utc(req.date),
        notes=req.notes,
    )
    db.add(expense)
    await db.flush()

    for uid, amt in calc_res.splits.items():
        db.add(ExpenseSplit(expense_id=expense.id, user_id=uid, amount=amt))

    paid_map = await replace_expense_payers(
        db,
        expense,
        total_amount=req.amount,
        payer_id=payer_id,
        payer_ids=req.payer_ids,
        payer_type=req.payer_type,
        payer_data=req.payer_data,
        group_id=req.group_id,
    )
    payer_id = expense.payer_id
    payer_name = await _payer_display_name(db, expense, paid_map)
    summary = (
        f"{current_user.name} added '{expense.description}' "
        f"({expense.currency} {expense.amount:.2f}) paid by {payer_name}"
    )

    activity = create_activity_record(
        actor_id=current_user.id,
        action="EXPENSE_CREATED",
        summary=summary,
        affected_user_ids=list(set(participant_ids + list(paid_map.keys()))),
        group_id=req.group_id,
        expense_id=expense.id,
        new_state={
            "description": expense.description,
            "amount": expense.amount,
            "currency": expense.currency,
            "payer_name": payer_name,
            "split_type": expense.split_type,
        },
    )
    db.add(activity)

    await db.commit()

    if expense.group_id:
        await realtime_manager.broadcast(f"group:{expense.group_id}", "EXPENSE_CREATED", {"expense_id": expense.id})
        other_participants = [uid for uid in participant_ids if uid != current_user.id]
        await notify_users(
            db,
            other_participants,
            title=f"New expense: {expense.description}",
            body=f"{current_user.name} added {expense.currency} {expense.amount:.2f}",
            data={"expense_id": expense.id, "group_id": expense.group_id},
        )

    stmt = (
        select(Expense)
        .options(*EXPENSE_LOAD)
        .where(Expense.id == expense.id)
    )
    res = await db.execute(stmt)
    return res.scalar_one()

@router.get("/", response_model=List[ExpenseOut])
async def list_expenses(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    group_id: Optional[str] = None,
    friend_id: Optional[str] = None,
):
    stmt = (
        select(Expense)
        .options(*EXPENSE_LOAD)
        .where(Expense.is_deleted == False)
        .order_by(Expense.date.desc())
    )
    if group_id:
        stmt = stmt.where(Expense.group_id == group_id)
    elif friend_id:
        # Shared expenses between current_user and friend_id
        stmt = (
            stmt.join(ExpenseSplit, Expense.id == ExpenseSplit.expense_id)
            .where(
                (
                    (Expense.payer_id == current_user.id)
                    & (ExpenseSplit.user_id == friend_id)
                )
                | (
                    (Expense.payer_id == friend_id)
                    & (ExpenseSplit.user_id == current_user.id)
                )
            )
            .distinct()
        )
    res = await db.execute(stmt)
    return res.scalars().all()

@router.get("/{expense_id}", response_model=ExpenseOut)
async def get_expense(
    expense_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    stmt = select(Expense).options(*EXPENSE_LOAD).where(Expense.id == expense_id)
    res = await db.execute(stmt)
    expense = res.scalar_one_or_none()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    return expense

@router.put("/{expense_id}", response_model=ExpenseOut)
async def update_expense(
    expense_id: str,
    req: ExpenseUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    stmt = select(Expense).options(*EXPENSE_LOAD).where(Expense.id == expense_id)
    res = await db.execute(stmt)
    expense = res.scalar_one_or_none()
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    old_paid = paid_map_for_expense(expense)
    old_state = {
        "description": expense.description,
        "amount": expense.amount,
        "currency": expense.currency,
        "payer_name": await _payer_display_name(db, expense, old_paid),
        "split_type": expense.split_type,
    }

    if req.description is not None:
        expense.description = req.description
    if req.amount is not None:
        expense.amount = req.amount
    if req.currency is not None:
        expense.currency = req.currency
    if req.date is not None:
        expense.date = to_utc(req.date)
    if req.notes is not None:
        expense.notes = req.notes
    if req.payer_id is not None:
        expense.payer_id = req.payer_id
    if req.split_type is not None:
        expense.split_type = req.split_type
    if req.split_data is not None:
        expense.split_data = req.split_data

    new_participant_ids = req.participant_ids or [s.user_id for s in expense.splits]
    candidates = []
    gm_map: dict[str, GroupMember] = {}
    if expense.group_id:
        gm_stmt = select(GroupMember).where(
            GroupMember.group_id == expense.group_id,
            GroupMember.user_id.in_(new_participant_ids),
        )
        gm_res = await db.execute(gm_stmt)
        gm_map = {gm.user_id: gm for gm in gm_res.scalars().all()}
        for uid in new_participant_ids:
            gm = gm_map.get(uid)
            candidates.append(
                ParticipantCandidate(
                    user_id=uid,
                    odd_cents_count=gm.odd_cents_count if gm else 0,
                    joined_at=gm.joined_at if gm else None,
                )
            )
    else:
        candidates = [ParticipantCandidate(user_id=uid) for uid in new_participant_ids]

    calc_res = calculate_splits(
        total_amount=expense.amount,
        split_type=expense.split_type,
        participants=candidates,
        split_data=expense.split_data,
    )

    for sp in list(expense.splits):
        await db.delete(sp)
    await db.flush()

    for uid, amt in calc_res.splits.items():
        db.add(ExpenseSplit(expense_id=expense.id, user_id=uid, amount=amt))

    payer_ids_for_calc = req.payer_ids
    if payer_ids_for_calc is None and expense.payers:
        payer_ids_for_calc = [p.user_id for p in expense.payers]

    paid_map = await replace_expense_payers(
        db,
        expense,
        total_amount=expense.amount,
        payer_id=req.payer_id or expense.payer_id,
        payer_ids=payer_ids_for_calc,
        payer_type=req.payer_type or (expense.payer_type if expense.payer_type != "SINGLE" else None),
        payer_data=req.payer_data if req.payer_data is not None else expense.payer_data,
        group_id=expense.group_id,
    )

    payer_name = await _payer_display_name(db, expense, paid_map)
    new_state = {
        "description": expense.description,
        "amount": expense.amount,
        "currency": expense.currency,
        "payer_name": payer_name,
        "split_type": expense.split_type,
    }

    summary = generate_expense_diff(current_user.name, old_state, new_state)

    activity = create_activity_record(
        actor_id=current_user.id,
        action="EXPENSE_UPDATED",
        summary=summary,
        affected_user_ids=list(set(new_participant_ids + list(paid_map.keys()))),
        group_id=expense.group_id,
        expense_id=expense.id,
        previous_state=old_state,
        new_state=new_state,
    )
    db.add(activity)

    await db.commit()

    if expense.group_id:
        await realtime_manager.broadcast(f"group:{expense.group_id}", "EXPENSE_UPDATED", {"expense_id": expense.id})

    refetch = select(Expense).options(*EXPENSE_LOAD).where(Expense.id == expense_id)
    res = await db.execute(refetch)
    return res.scalar_one()

@router.delete("/{expense_id}")
async def delete_expense(
    expense_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    expense = await db.get(Expense, expense_id)
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    expense.is_deleted = True

    activity = ActivityLog(
        actor_id=current_user.id,
        action="EXPENSE_DELETED",
        summary=f"{current_user.name} deleted expense '{expense.description}' ({expense.currency} {expense.amount:.2f})",
        affected_user_ids=[expense.payer_id],
        group_id=expense.group_id,
        expense_id=expense.id,
    )
    db.add(activity)
    await db.commit()

    if expense.group_id:
        await realtime_manager.broadcast(f"group:{expense.group_id}", "EXPENSE_DELETED", {"expense_id": expense_id})

    return {"message": "Expense deleted successfully"}


@router.post("/{expense_id}/comments", response_model=ExpenseCommentOut)
async def add_expense_comment(
    expense_id: str,
    req: ExpenseCommentCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    expense = await db.get(Expense, expense_id)
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    comment = ExpenseComment(
        expense_id=expense_id,
        author_id=current_user.id,
        body=req.body,
    )
    db.add(comment)
    await db.commit()
    await db.refresh(comment)
    stmt = (
        select(ExpenseComment)
        .options(selectinload(ExpenseComment.author))
        .where(ExpenseComment.id == comment.id)
    )
    res = await db.execute(stmt)
    return res.scalar_one()


@router.get("/{expense_id}/comments", response_model=List[ExpenseCommentOut])
async def list_expense_comments(
    expense_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    expense = await db.get(Expense, expense_id)
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    stmt = (
        select(ExpenseComment)
        .options(selectinload(ExpenseComment.author))
        .where(ExpenseComment.expense_id == expense_id)
        .order_by(ExpenseComment.created_at.asc())
    )
    res = await db.execute(stmt)
    return res.scalars().all()


@router.post("/{expense_id}/reactions")
async def toggle_expense_reaction(
    expense_id: str,
    req: ExpenseReactionToggle,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    expense = await db.get(Expense, expense_id)
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    emoji = req.emoji.strip()
    if not emoji:
        raise HTTPException(status_code=400, detail="Emoji cannot be empty")

    stmt = select(ExpenseReaction).where(
        ExpenseReaction.expense_id == expense_id,
        ExpenseReaction.user_id == current_user.id,
        ExpenseReaction.emoji == emoji,
    )
    res = await db.execute(stmt)
    existing = res.scalar_one_or_none()

    if existing:
        await db.delete(existing)
        await db.commit()
        return {"action": "removed", "emoji": emoji, "user_id": current_user.id}
    else:
        reaction = ExpenseReaction(
            expense_id=expense_id,
            user_id=current_user.id,
            emoji=emoji,
        )
        db.add(reaction)
        await db.commit()
        return {"action": "added", "emoji": emoji, "user_id": current_user.id}


@router.get("/{expense_id}/history", response_model=List[ExpenseHistoryOut])
async def get_expense_history(
    expense_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    stmt = (
        select(ActivityLog)
        .options(selectinload(ActivityLog.actor))
        .where(ActivityLog.expense_id == expense_id)
        .order_by(ActivityLog.created_at.desc())
    )
    res = await db.execute(stmt)
    logs = res.scalars().all()

    output: list[ExpenseHistoryOut] = []
    for log in logs:
        diff = {}
        prev = log.previous_state or {}
        curr = log.new_state or {}
        keys = set(prev.keys()) | set(curr.keys())
        for k in keys:
            v_old = prev.get(k)
            v_new = curr.get(k)
            if v_old != v_new:
                diff[k] = {"old": v_old, "new": v_new}

        output.append(
            ExpenseHistoryOut(
                id=log.id,
                actor_id=log.actor_id,
                actor_name=log.actor.name if log.actor else "User",
                action=log.action,
                summary=log.summary,
                diff=diff if diff else None,
                created_at=log.created_at,
            )
        )
    return output
