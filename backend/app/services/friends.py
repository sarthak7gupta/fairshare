"""Implicit friends: shared group members + direct (non-group) expense counterparts."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Expense, GroupMember, User


async def list_friend_users(db: AsyncSession, current_user_id: str) -> list[User]:
    gm = await db.execute(
        select(GroupMember.group_id).where(GroupMember.user_id == current_user_id)
    )
    group_ids = [r[0] for r in gm.all()]

    friend_ids: set[str] = set()
    if group_ids:
        members = await db.execute(
            select(GroupMember.user_id).where(
                GroupMember.group_id.in_(group_ids),
                GroupMember.user_id != current_user_id,
            )
        )
        friend_ids.update(r[0] for r in members.all())

    direct_stmt = (
        select(Expense)
        .options(selectinload(Expense.splits))
        .where(Expense.group_id.is_(None), Expense.is_deleted == False)
    )
    direct_res = await db.execute(direct_stmt)
    for exp in direct_res.scalars().all():
        involved = {exp.payer_id, *(s.user_id for s in exp.splits)}
        if current_user_id not in involved:
            continue
        friend_ids.update(involved - {current_user_id})

    if not friend_ids:
        return []

    users = await db.execute(
        select(User).where(User.id.in_(friend_ids), User.is_ghost == False).order_by(User.name)
    )
    return list(users.scalars().all())
