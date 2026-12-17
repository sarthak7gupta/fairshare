from datetime import datetime, timezone
from typing import Annotated, Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import ActivityLog, Expense, ExpenseSplit, Group, GroupMember, Settlement, User

router = APIRouter(prefix="/data", tags=["data"])

@router.get("/export")
async def export_data(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    # Fetch user's groups
    gm_stmt = select(GroupMember.group_id).where(GroupMember.user_id == current_user.id)
    gm_res = await db.execute(gm_stmt)
    group_ids = [r[0] for r in gm_res.all()]

    grp_stmt = (
        select(Group)
        .options(selectinload(Group.members).selectinload(GroupMember.user))
        .where(Group.id.in_(group_ids))
    )
    grp_res = await db.execute(grp_stmt)
    groups = grp_res.scalars().all()

    # Fetch expenses
    exp_stmt = (
        select(Expense)
        .options(selectinload(Expense.splits), selectinload(Expense.payer))
        .where(Expense.group_id.in_(group_ids))
    )
    exp_res = await db.execute(exp_stmt)
    expenses = exp_res.scalars().all()

    # Fetch settlements
    set_stmt = (
        select(Settlement)
        .options(selectinload(Settlement.payer), selectinload(Settlement.receiver))
        .where(Settlement.group_id.in_(group_ids))
    )
    set_res = await db.execute(set_stmt)
    settlements = set_res.scalars().all()

    # Fetch activities
    act_stmt = (
        select(ActivityLog)
        .where(ActivityLog.group_id.in_(group_ids))
        .order_by(ActivityLog.created_at.desc())
    )
    act_res = await db.execute(act_stmt)
    activities = act_res.scalars().all()

    return {
        "version": "1.0",
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "exported_by": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
        },
        "groups": [
            {
                "id": g.id,
                "name": g.name,
                "currency": g.currency,
                "created_by_id": g.created_by_id,
                "created_at": g.created_at.isoformat(),
                "members": [
                    {
                        "user_id": m.user_id,
                        "odd_cents_count": m.odd_cents_count,
                        "name": m.user.name if m.user else "Unknown",
                        "email": m.user.email if m.user else None,
                        "is_ghost": m.user.is_ghost if m.user else False,
                        "joined_at": m.joined_at.isoformat(),
                    }
                    for m in g.members
                ],
            }
            for g in groups
        ],
        "expenses": [
            {
                "id": e.id,
                "group_id": e.group_id,
                "payer_id": e.payer_id,
                "payer_name": e.payer.name if e.payer else "Unknown",
                "description": e.description,
                "amount": e.amount,
                "currency": e.currency,
                "split_type": e.split_type,
                "split_data": e.split_data,
                "date": e.date.isoformat(),
                "notes": e.notes,
                "is_deleted": e.is_deleted,
                "splits": [
                    {"user_id": s.user_id, "amount": s.amount} for s in e.splits
                ],
            }
            for e in expenses
        ],
        "settlements": [
            {
                "id": s.id,
                "group_id": s.group_id,
                "payer_id": s.payer_id,
                "payer_name": s.payer.name if s.payer else "Unknown",
                "receiver_id": s.receiver_id,
                "receiver_name": s.receiver.name if s.receiver else "Unknown",
                "amount": s.amount,
                "currency": s.currency,
                "date": s.date.isoformat(),
                "notes": s.notes,
            }
            for s in settlements
        ],
        "activities": [
            {
                "id": a.id,
                "group_id": a.group_id,
                "actor_id": a.actor_id,
                "action": a.action,
                "summary": a.summary,
                "created_at": a.created_at.isoformat(),
            }
            for a in activities
        ],
    }

@router.post("/import")
async def import_data(
    payload: Dict[str, Any],
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    groups = payload.get("groups", [])
    expenses = payload.get("expenses", [])
    settlements = payload.get("settlements", [])

    imported_groups_count = 0
    imported_expenses_count = 0

    for g_data in groups:
        # Check if group already exists
        existing_g = await db.get(Group, g_data["id"])
        if not existing_g:
            new_grp = Group(
                id=g_data["id"],
                name=g_data["name"],
                currency=g_data.get("currency", "USD"),
                created_by_id=current_user.id,
            )
            db.add(new_grp)
            await db.flush()

            # Ensure members
            for m in g_data.get("members", []):
                u = await db.get(User, m["user_id"])
                if not u:
                    u = User(
                        id=m["user_id"],
                        name=m.get("name", "Imported User"),
                        email=m.get("email"),
                        is_ghost=m.get("is_ghost", True),
                    )
                    db.add(u)
                    await db.flush()

                gm = GroupMember(
                    group_id=new_grp.id,
                    user_id=u.id,
                    odd_cents_count=m.get("odd_cents_count", 0),
                )
                db.add(gm)

            # Ensure current user is in group
            cu_check = await db.execute(
                select(GroupMember).where(
                    GroupMember.group_id == new_grp.id,
                    GroupMember.user_id == current_user.id,
                )
            )
            if not cu_check.scalar_one_or_none():
                db.add(
                    GroupMember(
                        group_id=new_grp.id,
                        user_id=current_user.id,
                        odd_cents_count=0,
                    )
                )

            imported_groups_count += 1

    # Import expenses
    for e_data in expenses:
        existing_e = await db.get(Expense, e_data["id"])
        if not existing_e:
            new_exp = Expense(
                id=e_data["id"],
                group_id=e_data.get("group_id"),
                payer_id=e_data.get("payer_id") or current_user.id,
                description=e_data["description"],
                amount=e_data["amount"],
                currency=e_data.get("currency", "USD"),
                split_type=e_data.get("split_type", "EQUAL"),
                split_data=e_data.get("split_data"),
                notes=e_data.get("notes"),
                is_deleted=e_data.get("is_deleted", False),
            )
            db.add(new_exp)
            await db.flush()

            for sp in e_data.get("splits", []):
                db.add(
                    ExpenseSplit(
                        expense_id=new_exp.id,
                        user_id=sp["user_id"],
                        amount=sp["amount"],
                    )
                )
            imported_expenses_count += 1

    # Import settlements
    for s_data in settlements:
        existing_s = await db.get(Settlement, s_data["id"])
        if not existing_s:
            new_st = Settlement(
                id=s_data["id"],
                group_id=s_data.get("group_id"),
                payer_id=s_data["payer_id"],
                receiver_id=s_data["receiver_id"],
                amount=s_data["amount"],
                currency=s_data.get("currency", "USD"),
                notes=s_data.get("notes"),
            )
            db.add(new_st)

    await db.commit()
    return {
        "message": "Import completed successfully",
        "imported_groups": imported_groups_count,
        "imported_expenses": imported_expenses_count,
    }
