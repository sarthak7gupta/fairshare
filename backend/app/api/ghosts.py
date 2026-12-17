import secrets
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.core.security import create_access_token, get_password_hash
from app.db.session import get_db
from app.models import ActivityLog, GroupMember, User
from app.schemas.user import ClaimGhostRequest, GhostUserCreate, Token, UserOut

router = APIRouter(prefix="/ghosts", tags=["ghosts"])

@router.post("/create", response_model=UserOut)
async def create_ghost_user(
    req: GhostUserCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    claim_code = secrets.token_urlsafe(16)
    ghost = User(
        name=req.name,
        is_ghost=True,
        claim_code=claim_code,
    )
    db.add(ghost)
    await db.flush()

    if req.group_id:
        member = GroupMember(
            group_id=req.group_id,
            user_id=ghost.id,
            odd_cents_count=0,
        )
        db.add(member)

        activity = ActivityLog(
            actor_id=current_user.id,
            group_id=req.group_id,
            action="GHOST_CREATED",
            summary=f"{current_user.name} added non-registered member '{ghost.name}'",
            affected_user_ids=[ghost.id],
        )
        db.add(activity)

    await db.commit()
    await db.refresh(ghost)
    return ghost

@router.post("/claim", response_model=Token)
async def claim_ghost_user(
    req: ClaimGhostRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = select(User).where(User.claim_code == req.claim_code, User.is_ghost == True)
    res = await db.execute(stmt)
    ghost = res.scalar_one_or_none()
    if not ghost:
        raise HTTPException(status_code=404, detail="Invalid claim code or account already claimed")

    # Ensure email is not already taken
    email_check = await db.execute(select(User).where(User.email == req.email))
    if email_check.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email is already registered")

    ghost.email = req.email
    ghost.hashed_password = get_password_hash(req.password)
    if req.name:
        ghost.name = req.name
    ghost.is_ghost = False
    ghost.claim_code = None

    activity = ActivityLog(
        actor_id=ghost.id,
        action="GHOST_CLAIMED",
        summary=f"{ghost.name} claimed their account and joined Fairshare",
        affected_user_ids=[ghost.id],
    )
    db.add(activity)

    await db.commit()
    await db.refresh(ghost)

    token = create_access_token(ghost.id)
    return Token(access_token=token, user=UserOut.model_validate(ghost))
