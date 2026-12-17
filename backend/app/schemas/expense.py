from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict
from app.schemas.user import UserOut

class ExpenseSplitOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    amount: float
    user: UserOut | None = None


class ExpensePayerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    amount: float
    user: UserOut | None = None

class ExpenseBase(BaseModel):
    description: str
    amount: float
    currency: str = "INR"
    split_type: str = "EQUAL"  # EQUAL, EXACT, SHARES, PERCENTAGE, ADJUSTMENT
    split_data: dict[str, Any] | None = None
    date: datetime | None = None
    notes: str | None = None

class ExpenseCreate(ExpenseBase):
    group_id: str | None = None
    payer_id: str | None = None
    payer_ids: list[str] | None = None
    payer_type: str | None = None
    payer_data: dict[str, Any] | None = None
    participant_ids: list[str] = []

class ExpenseUpdate(BaseModel):
    description: str | None = None
    amount: float | None = None
    currency: str | None = None
    payer_id: str | None = None
    payer_ids: list[str] | None = None
    payer_type: str | None = None
    payer_data: dict[str, Any] | None = None
    split_type: str | None = None
    split_data: dict[str, Any] | None = None
    participant_ids: list[str] | None = None
    date: datetime | None = None
    notes: str | None = None

class ExpenseReactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    expense_id: str
    user_id: str
    emoji: str
    created_at: datetime
    user_name: str | None = None

class ExpenseReactionToggle(BaseModel):
    emoji: str

class ExpenseHistoryOut(BaseModel):
    id: str
    actor_id: str
    actor_name: str | None = None
    action: str
    summary: str
    diff: dict[str, Any] | None = None
    created_at: datetime

class ExpenseOut(ExpenseBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    group_id: str | None = None
    payer_id: str
    payer_type: str = "SINGLE"
    payer_data: dict[str, Any] | None = None
    is_deleted: bool
    created_at: datetime
    updated_at: datetime
    payer: UserOut | None = None
    payers: list[ExpensePayerOut] = []
    splits: list[ExpenseSplitOut] = []
    reactions: list[ExpenseReactionOut] = []
