from typing import Annotated
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.services.exchange_rates import convert_currency, get_or_update_exchange_rates

router = APIRouter(prefix="/currencies", tags=["currencies"])


class ConvertRequest(BaseModel):
    amount: float
    from_currency: str
    to_currency: str


class ConvertResponse(BaseModel):
    amount: float
    from_currency: str
    to_currency: str
    converted_amount: float
    rate: float


@router.get("/rates")
async def get_rates(
    db: Annotated[AsyncSession, Depends(get_db)],
    refresh: bool = Query(False, description="Force fresh fetch"),
):
    rate_record = await get_or_update_exchange_rates(db, force_refresh=refresh)
    return {
        "base_currency": rate_record.base_currency,
        "rates": rate_record.rates,
        "fetched_at": rate_record.fetched_at.isoformat(),
    }


@router.post("/convert", response_model=ConvertResponse)
async def convert_endpoint(
    req: ConvertRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    rate_record = await get_or_update_exchange_rates(db)
    converted, rate = convert_currency(
        amount=req.amount,
        from_curr=req.from_currency,
        to_curr=req.to_currency,
        rates=rate_record.rates,
    )
    return ConvertResponse(
        amount=req.amount,
        from_currency=req.from_currency.upper(),
        to_currency=req.to_currency.upper(),
        converted_amount=converted,
        rate=rate,
    )
