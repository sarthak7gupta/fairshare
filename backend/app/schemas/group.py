from datetime import datetime
from pydantic import BaseModel, ConfigDict
from app.schemas.user import UserOut

class GroupMemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: str
    odd_cents_count: int
    joined_at: datetime
    user: UserOut

class GroupBase(BaseModel):
    name: str
    currency: str = "INR"
    budget_amount: float | None = None
    trip_start_date: datetime | None = None
    trip_end_date: datetime | None = None

class GroupCreate(GroupBase):
    initial_member_ids: list[str] = []

class GroupOut(GroupBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    invite_code: str | None = None
    created_by_id: str
    created_at: datetime
    members: list[GroupMemberOut] = []

class GroupBudgetUpdate(BaseModel):
    budget_amount: float | None = None
    trip_start_date: datetime | None = None
    trip_end_date: datetime | None = None

class GroupBudgetOut(BaseModel):
    group_id: str
    currency: str
    budget_amount: float | None
    total_spent: float
    remaining_budget: float | None
    percentage_used: float | None
    trip_start_date: datetime | None
    trip_end_date: datetime | None
    total_days: int | None
    days_elapsed: int | None
    days_remaining: int | None
    expected_daily_budget: float | None
    actual_daily_spend: float | None
    projected_total_spend: float | None
    status: str  # NO_BUDGET, ON_TRACK, PACING_FAST, CRITICAL, OVER_BUDGET
    alert_message: str | None

class AddMemberRequest(BaseModel):
    user_id: str | None = None
    ghost_name: str | None = None
