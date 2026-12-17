from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict
from app.schemas.user import UserOut

class SettlementCreate(BaseModel):
    group_id: str | None = None
    receiver_id: str
    amount: float
    currency: str = "INR"
    date: datetime | None = None
    status: str = "confirmed"
    notes: str | None = None

class SettlementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    group_id: str | None = None
    payer_id: str
    receiver_id: str
    amount: float
    currency: str
    date: datetime
    status: str = "confirmed"
    notes: str | None = None
    created_at: datetime
    payer: UserOut | None = None
    receiver: UserOut | None = None
    upi_qr_url: str | None = None

class SimplifiedTransferOut(BaseModel):
    from_user: UserOut
    to_user: UserOut
    amount: float
    currency: str
    upi_link: str | None = None
    payment_methods: dict[str, Any] | None = None

class SettlementReminderRequest(BaseModel):
    friend_id: str
    amount: float
    currency: str = "INR"
    group_name: str | None = None
    web_base_url: str | None = None

class SettlementReminderResponse(BaseModel):
    whatsapp_url: str
    message_text: str
    pay_url: str | None
    payment_methods: dict[str, Any]

class BatchSettlementCreate(BaseModel):
    settlements: list[SettlementCreate]

class BatchSettlementOut(BaseModel):
    created_count: int
    settlements: list[SettlementOut]

class OptimizedDebtsGraphOut(BaseModel):
    user_id: str
    baseline_transfer_count: int
    optimized_transfer_count: int
    transfers_saved: int
    transfers: list[SimplifiedTransferOut]
