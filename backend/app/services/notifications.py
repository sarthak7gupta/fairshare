import logging
from typing import Any
import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import DeviceToken, utc_now

logger = logging.getLogger(__name__)

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


async def register_device_token(
    db: AsyncSession,
    user_id: str,
    token: str,
    platform: str = "web",
) -> DeviceToken:
    clean_token = token.strip()
    stmt = select(DeviceToken).where(DeviceToken.token == clean_token)
    res = await db.execute(stmt)
    existing = res.scalar_one_or_none()

    if existing:
        existing.user_id = user_id
        existing.platform = platform
        existing.enabled = True
        existing.updated_at = utc_now()
        await db.commit()
        await db.refresh(existing)
        return existing

    new_token = DeviceToken(
        user_id=user_id,
        token=clean_token,
        platform=platform,
        enabled=True,
    )
    db.add(new_token)
    await db.commit()
    await db.refresh(new_token)
    return new_token


async def unregister_device_token(db: AsyncSession, token: str) -> bool:
    clean_token = token.strip()
    stmt = select(DeviceToken).where(DeviceToken.token == clean_token)
    res = await db.execute(stmt)
    existing = res.scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.commit()
        return True
    return False


async def send_expo_push_notifications(
    tokens: list[str],
    title: str,
    body: str,
    data: dict[str, Any] | None = None,
) -> int:
    valid_tokens = [t for t in tokens if t.startswith("ExponentPushToken[") or t.startswith("ExpoPushToken[")]
    if not valid_tokens:
        logger.info("No valid Expo push tokens found in list; skipping remote dispatch.")
        return 0

    messages = [
        {
            "to": t,
            "sound": "default",
            "title": title,
            "body": body,
            "data": data or {},
        }
        for t in valid_tokens
    ]

    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.post(
                EXPO_PUSH_URL,
                headers={"Accept": "application/json", "Content-Type": "application/json"},
                json=messages,
            )
            resp.raise_for_status()
            logger.info(f"Dispatched {len(messages)} push notifications via Expo.")
            return len(messages)
    except Exception as e:
        logger.warning(f"Failed to dispatch Expo push notifications: {e}")
        return 0


async def notify_users(
    db: AsyncSession,
    user_ids: list[str],
    title: str,
    body: str,
    data: dict[str, Any] | None = None,
) -> int:
    if not user_ids:
        return 0

    stmt = select(DeviceToken.token).where(
        DeviceToken.user_id.in_(user_ids),
        DeviceToken.enabled == True,
    )
    res = await db.execute(stmt)
    tokens = list(res.scalars().all())

    if not tokens:
        return 0

    return await send_expo_push_notifications(tokens, title, body, data)
