from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict
from app.schemas.user import UserOut

class ActivityLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    group_id: str | None = None
    expense_id: str | None = None
    settlement_id: str | None = None
    actor_id: str
    affected_user_ids: list[str]
    action: str
    previous_state: dict[str, Any] | None = None
    new_state: dict[str, Any] | None = None
    summary: str
    created_at: datetime
    actor: UserOut | None = None
