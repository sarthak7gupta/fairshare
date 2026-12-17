from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user
from app.db.session import get_db
from app.models import User
from app.services.notifications import notify_users, register_device_token, unregister_device_token

router = APIRouter(prefix="/notifications", tags=["notifications"])


class TokenRegisterRequest(BaseModel):
    token: str
    platform: str = "web"  # "ios", "android", "web"


class TestNotificationRequest(BaseModel):
    title: str = "Fairshare Test Notification"
    body: str = "Push notifications are working smoothly!"


@router.post("/tokens")
async def register_token_endpoint(
    req: TokenRegisterRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    record = await register_device_token(
        db=db,
        user_id=current_user.id,
        token=req.token,
        platform=req.platform,
    )
    return {
        "status": "registered",
        "token": record.token,
        "platform": record.platform,
    }


@router.delete("/tokens/{token}")
async def unregister_token_endpoint(
    token: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    removed = await unregister_device_token(db=db, token=token)
    return {"status": "unregistered" if removed else "not_found"}


@router.post("/test")
async def test_notification_endpoint(
    req: TestNotificationRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    sent = await notify_users(
        db=db,
        user_ids=[current_user.id],
        title=req.title,
        body=req.body,
        data={"type": "TEST", "sender": current_user.name},
    )
    return {"sent_count": sent, "user_id": current_user.id}
