from pydantic import BaseModel, EmailStr


class EmailInviteRequest(BaseModel):
    email: EmailStr
    message: str | None = None


class EmailInviteResponse(BaseModel):
    sent: bool
    detail: str
    invite_url: str


class GroupInvitePreview(BaseModel):
    name: str
    currency: str
    member_count: int
