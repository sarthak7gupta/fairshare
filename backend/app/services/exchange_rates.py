from datetime import datetime, timedelta, timezone
import logging
from typing import Any
import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.time import to_utc
from app.models import ExchangeRate, utc_now

logger = logging.getLogger(__name__)

DEFAULT_BASE = "USD"

FALLBACK_RATES: dict[str, float] = {
    "USD": 1.0,
    "INR": 83.50,
    "EUR": 0.92,
    "GBP": 0.79,
    "CAD": 1.36,
    "AUD": 1.52,
    "JPY": 152.0,
    "SGD": 1.32,
    "AED": 3.67,
    "THB": 36.20,
    "CHF": 0.90,
    "CNY": 7.23,
    "NZD": 1.68,
    "SEK": 10.60,
    "MXN": 17.50,
}


async def fetch_live_rates() -> dict[str, float]:
    url = "https://open.er-api.com/v6/latest/USD"
    async with httpx.AsyncClient(timeout=4.0) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        data = resp.json()
        rates = data.get("rates", {})
        if isinstance(rates, dict) and rates:
            return {k.upper(): float(v) for k, v in rates.items()}
    return FALLBACK_RATES


async def get_or_update_exchange_rates(db: AsyncSession, force_refresh: bool = False) -> ExchangeRate:
    stmt = (
        select(ExchangeRate)
        .where(ExchangeRate.base_currency == DEFAULT_BASE)
        .order_by(ExchangeRate.fetched_at.desc())
        .limit(1)
    )
    res = await db.execute(stmt)
    latest = res.scalar_one_or_none()

    now = utc_now()
    cutoff = now - timedelta(hours=24)

    if latest and not force_refresh and to_utc(latest.fetched_at) >= cutoff:
        return latest

    # Needs refresh
    rates = None
    try:
        rates = await fetch_live_rates()
    except Exception as exc:
        logger.warning(f"Failed to fetch live exchange rates: {exc}. Using cache or fallback.")
        if latest:
            return latest
        rates = FALLBACK_RATES

    if latest:
        latest.rates = rates
        latest.fetched_at = now
        await db.commit()
        await db.refresh(latest)
        return latest
    else:
        new_record = ExchangeRate(
            base_currency=DEFAULT_BASE,
            rates=rates,
            fetched_at=now,
        )
        db.add(new_record)
        await db.commit()
        await db.refresh(new_record)
        return new_record


def convert_currency(amount: float, from_curr: str, to_curr: str, rates: dict[str, float]) -> tuple[float, float]:
    f = from_curr.upper()
    t = to_curr.upper()
    if f == t:
        return amount, 1.0

    rate_from = rates.get(f, 1.0)
    rate_to = rates.get(t, 1.0)

    if rate_from <= 0:
        rate_from = 1.0

    # Rate from f to t = rate_to / rate_from
    unit_rate = rate_to / rate_from
    converted = round(amount * unit_rate, 2)
    return converted, round(unit_rate, 4)
