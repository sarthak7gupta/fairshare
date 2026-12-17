from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.user import UserOut


class ExpenseCommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class ExpenseCommentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    expense_id: str
    author_id: str
    body: str
    created_at: datetime
    author: UserOut | None = None
