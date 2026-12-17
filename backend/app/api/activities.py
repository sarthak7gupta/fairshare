from typing import Annotated, List
from fastapi import APIRouter, Depends
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import ActivityLog, GroupMember, User
from app.schemas.activity import ActivityLogOut

router = APIRouter(prefix="/activities", tags=["activities"])

@router.get("/", response_model=List[ActivityLogOut])
async def list_global_activities(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    limit: int = 50,
):
    # Find groups user is a member of
    gm_stmt = select(GroupMember.group_id).where(GroupMember.user_id == current_user.id)
    gm_res = await db.execute(gm_stmt)
    group_ids = [r[0] for r in gm_res.all()]

    stmt = (
        select(ActivityLog)
        .options(selectinload(ActivityLog.actor))
        .where(
            or_(
                ActivityLog.actor_id == current_user.id,
                ActivityLog.group_id.in_(group_ids),
            )
        )
        .order_by(ActivityLog.created_at.desc())
        .limit(limit)
    )
    res = await db.execute(stmt)
    logs = res.scalars().all()
    # Filter in python if affected_user_ids includes current_user as fallback
    return logs

@router.get("/group/{group_id}", response_model=List[ActivityLogOut])
async def list_group_activities(
    group_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    limit: int = 50,
):
    stmt = (
        select(ActivityLog)
        .options(selectinload(ActivityLog.actor))
        .where(ActivityLog.group_id == group_id)
        .order_by(ActivityLog.created_at.desc())
        .limit(limit)
    )
    res = await db.execute(stmt)
    return res.scalars().all()

@router.get("/friend/{friend_id}", response_model=List[ActivityLogOut])
async def list_friend_activities(
    friend_id: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    limit: int = 50,
):
    stmt = (
        select(ActivityLog)
        .options(selectinload(ActivityLog.actor))
        .order_by(ActivityLog.created_at.desc())
    )
    res = await db.execute(stmt)
    all_logs = res.scalars().all()

    # Filter logs that involve both current_user and friend_id
    filtered = []
    for log in all_logs:
        involved = set(log.affected_user_ids or [])
        involved.add(log.actor_id)
        if current_user.id in involved and friend_id in involved:
            filtered.append(log)
        if len(filtered) >= limit:
            break

    return filtered
