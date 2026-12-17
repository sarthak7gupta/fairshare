from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class RecurringExpenseCreate(BaseModel):
    payer_id: str | None = None
    description: str
    amount: float
    currency: str = "INR"
    split_type: str = "EQUAL"
    split_data: dict[str, Any] | None = None
    participant_ids: list[str] = []
    notes: str | None = None
    category: str | None = None
    interval_days: int = Field(default=30, ge=1, le=365)


class RecurringExpenseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    group_id: str
    created_by_id: str
    payer_id: str
    description: str
    amount: float
    currency: str
    split_type: str
    split_data: dict[str, Any] | None = None
    participant_ids: list[str]
    notes: str | None = None
    category: str | None = None
    interval_days: int
    next_run_at: datetime
    active: bool
    last_generated_at: datetime | None = None
    created_at: datetime
