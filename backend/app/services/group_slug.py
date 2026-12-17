import re
import secrets

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Group


def slugify_name(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:40]
    return base or "group"


async def unique_group_slug(db: AsyncSession, name: str, exclude_id: str | None = None) -> str:
    base = slugify_name(name)
    candidate = base
    n = 1
    while True:
        stmt = select(Group.id).where(Group.slug == candidate)
        if exclude_id:
            stmt = stmt.where(Group.id != exclude_id)
        exists = (await db.execute(stmt)).scalar_one_or_none()
        if not exists:
            return candidate
        n += 1
        candidate = f"{base}-{n}"


def new_invite_code() -> str:
    return secrets.token_urlsafe(8)
