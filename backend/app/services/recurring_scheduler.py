import asyncio
from datetime import timedelta
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.time import now_utc
from app.db.session import AsyncSessionLocal
from app.models import Expense, ExpenseSplit, GroupMember, RecurringExpense, User
from app.services.activity import create_activity_record
from app.services.categorizer import suggest_category
from app.services.split_calculator import ParticipantCandidate, calculate_splits

logger = logging.getLogger("fairshare.scheduler")

CHECK_INTERVAL_SECONDS = 3600


async def _materialize_recurring(db: AsyncSession, rec: RecurringExpense) -> None:
    creator = await db.get(User, rec.created_by_id)
    if not creator:
        return

    participant_ids = list(rec.participant_ids or [])
    payer_id = rec.payer_id
    if payer_id not in participant_ids:
        participant_ids.append(payer_id)

    candidates: list[ParticipantCandidate] = []
    gm_stmt = select(GroupMember).where(
        GroupMember.group_id == rec.group_id,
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

    calc_res = calculate_splits(
        total_amount=rec.amount,
        split_type=rec.split_type,
        participants=candidates,
        split_data=rec.split_data,
    )

    if calc_res.incremented_user_ids:
        for uid in calc_res.incremented_user_ids:
            gm = gm_map.get(uid)
            if gm:
                gm.odd_cents_count += 1

    cat = rec.category or suggest_category(rec.description, rec.notes)
    expense = Expense(
        group_id=rec.group_id,
        payer_id=payer_id,
        description=rec.description,
        amount=rec.amount,
        currency=rec.currency,
        split_type=rec.split_type,
        split_data=rec.split_data,
        date=now_utc(),
        notes=rec.notes,
        category=cat,
    )
    db.add(expense)
    await db.flush()

    for uid, amt in calc_res.splits.items():
        db.add(ExpenseSplit(expense_id=expense.id, user_id=uid, amount=amt))

    payer = await db.get(User, payer_id)
    payer_name = payer.name if payer else "Someone"
    summary = (
        f"Recurring: '{expense.description}' ({expense.currency} {expense.amount:.2f}) "
        f"paid by {payer_name}"
    )
    db.add(
        create_activity_record(
            actor_id=rec.created_by_id,
            action="EXPENSE_CREATED",
            summary=summary,
            affected_user_ids=list(set(participant_ids + [payer_id])),
            group_id=rec.group_id,
            expense_id=expense.id,
            new_state={
                "description": expense.description,
                "amount": expense.amount,
                "currency": expense.currency,
                "payer_name": payer_name,
                "split_type": expense.split_type,
                "recurring_id": rec.id,
            },
        )
    )

    rec.last_generated_at = now_utc()
    rec.next_run_at = now_utc() + timedelta(days=rec.interval_days)


async def process_due_recurring_expenses() -> int:
    now = now_utc()
    count = 0
    async with AsyncSessionLocal() as db:
        stmt = select(RecurringExpense).where(
            RecurringExpense.active == True,
            RecurringExpense.next_run_at <= now,
        )
        res = await db.execute(stmt)
        due = list(res.scalars().all())
        for rec in due:
            try:
                await _materialize_recurring(db, rec)
                count += 1
            except Exception:
                logger.exception("Failed recurring expense %s", rec.id)
        if due:
            await db.commit()
    return count


async def recurring_scheduler_loop() -> None:
    """Hourly background loop (FastAPI lifespan task)."""
    while True:
        try:
            n = await process_due_recurring_expenses()
            if n:
                logger.info("Generated %s recurring expense(s)", n)
        except Exception:
            logger.exception("Recurring scheduler tick failed")
        await asyncio.sleep(CHECK_INTERVAL_SECONDS)
