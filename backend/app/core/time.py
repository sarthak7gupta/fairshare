"""UTC storage with Pendulum; normalize naive client datetimes and output in client timezone."""

from __future__ import annotations

import contextvars
from datetime import datetime
import re
from typing import Any

import pendulum

UTC = "UTC"

client_timezone_ctx: contextvars.ContextVar[str] = contextvars.ContextVar(
    "client_timezone_ctx", default=UTC
)

_ISO_DATETIME_RE = re.compile(
    r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$"
)


def get_current_client_timezone() -> str:
    return client_timezone_ctx.get()


def set_current_client_timezone(tz: str) -> None:
    client_timezone_ctx.set(resolve_timezone(tz, fallback=UTC))


def now_utc() -> datetime:
    return pendulum.now(UTC)


def is_valid_timezone(tz: str) -> bool:
    try:
        pendulum.timezone(tz)
        return True
    except Exception:
        return False


def resolve_timezone(tz: str | None, fallback: str = UTC) -> str:
    if tz:
        candidate = tz.strip()
        if candidate and is_valid_timezone(candidate):
            return candidate
    if fallback and is_valid_timezone(fallback):
        return fallback
    return UTC


def to_utc(dt: datetime | None, *, assume_tz: str | None = None) -> datetime:
    """Normalize any incoming datetime to aware UTC for database storage."""
    if dt is None:
        return now_utc()

    tz = resolve_timezone(assume_tz or get_current_client_timezone(), fallback=UTC)
    if dt.tzinfo is None:
        p = pendulum.datetime(
            dt.year,
            dt.month,
            dt.day,
            dt.hour,
            dt.minute,
            dt.second,
            dt.microsecond,
            tz=tz,
        )
    else:
        p = pendulum.instance(dt)
    return p.in_timezone(UTC)


def to_user_local(dt: datetime | None, user_tz: str | None = None) -> pendulum.DateTime | None:
    """Convert a UTC datetime to the specified (or request context) timezone."""
    if dt is None:
        return None
    tz = resolve_timezone(user_tz or get_current_client_timezone(), fallback=UTC)
    return pendulum.instance(dt).in_timezone(tz)


def convert_datetimes_to_client_timezone(data: Any, client_tz: str) -> Any:
    """Recursively convert ISO datetime strings in response payload to client timezone."""
    if client_tz == UTC:
        return data
    if isinstance(data, dict):
        return {k: convert_datetimes_to_client_timezone(v, client_tz) for k, v in data.items()}
    if isinstance(data, list):
        return [convert_datetimes_to_client_timezone(item, client_tz) for item in data]
    if isinstance(data, str) and _ISO_DATETIME_RE.match(data):
        try:
            p = pendulum.parse(data)
            return p.in_timezone(client_tz).isoformat()
        except Exception:
            return data
    return data
