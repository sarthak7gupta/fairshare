from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import ActivityLog, Expense, Group, GroupMember, Settlement, User
from app.schemas.activity import ActivityLogOut
from app.schemas.group import GroupOut
from app.schemas.user import UserOut
from app.services.expense_payers import EXPENSE_BALANCE_LOAD
from app.services.friend_balance import compute_friend_balance
from app.services.friends import list_friend_users
from app.services.group_balances import compute_user_global_net_by_currency

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
async def dashboard_summary(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    activity_limit: int = 40,
) -> dict[str, Any]:
    gm = await db.execute(
        select(GroupMember.group_id).where(GroupMember.user_id == current_user.id)
    )
    group_ids = [r[0] for r in gm.all()]

    groups: list[Group] = []
    if group_ids:
        grp_res = await db.execute(
            select(Group)
            .options(selectinload(Group.members).selectinload(GroupMember.user))
            .where(Group.id.in_(group_ids))
            .order_by(Group.created_at.desc())
        )
        groups = list(grp_res.scalars().all())

    group_names = {g.id: g.name for g in groups}

    expenses: list[Expense] = []
    settlements: list[Settlement] = []
    if group_ids:
        exp_res = await db.execute(
            select(Expense)
            .options(selectinload(Expense.splits), *EXPENSE_BALANCE_LOAD)
            .where(Expense.group_id.in_(group_ids), Expense.is_deleted == False)
        )
        expenses = list(exp_res.scalars().all())
        set_res = await db.execute(select(Settlement).where(Settlement.group_id.in_(group_ids)))
        settlements = list(set_res.scalars().all())

    direct_exp = await db.execute(
        select(Expense)
        .options(selectinload(Expense.splits), *EXPENSE_BALANCE_LOAD)
        .where(Expense.group_id.is_(None), Expense.is_deleted == False)
    )
    direct_expenses = list(direct_exp.scalars().all())
    all_expenses = expenses + direct_expenses

    direct_set = await db.execute(select(Settlement).where(Settlement.group_id.is_(None)))
    all_settlements = settlements + list(direct_set.scalars().all())

    overall = compute_user_global_net_by_currency(
        current_user.id, all_expenses, all_settlements
    )

    group_nets: dict[str, dict[str, float]] = {}
    for g in groups:
        g_exps = [e for e in expenses if e.group_id == g.id]
        g_sets = [s for s in settlements if s.group_id == g.id]
        group_nets[g.id] = compute_user_global_net_by_currency(
            current_user.id, g_exps, g_sets
        )

    friends = await list_friend_users(db, current_user.id)
    friend_nets: dict[str, dict[str, float]] = {}
    for friend in friends:
        balances, _ = compute_friend_balance(
            current_user.id,
            friend.id,
            all_expenses,
            all_settlements,
            group_names,
        )
        friend_nets[friend.id] = balances

    if group_ids:
        act_stmt = (
            select(ActivityLog)
            .options(selectinload(ActivityLog.actor))
            .where(ActivityLog.group_id.in_(group_ids))
            .order_by(ActivityLog.created_at.desc())
            .limit(activity_limit)
        )
    else:
        act_stmt = (
            select(ActivityLog)
            .options(selectinload(ActivityLog.actor))
            .where(ActivityLog.actor_id == current_user.id)
            .order_by(ActivityLog.created_at.desc())
            .limit(activity_limit)
        )
    act_res = await db.execute(act_stmt)
    activities = list(act_res.scalars().all())

    return {
        "groups": [GroupOut.model_validate(g) for g in groups],
        "friends": [UserOut.model_validate(f) for f in friends],
        "overall_net": overall,
        "group_nets": group_nets,
        "friend_nets": friend_nets,
        "activities": [ActivityLogOut.model_validate(a) for a in activities],
    }
