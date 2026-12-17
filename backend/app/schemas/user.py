from datetime import datetime
import re
from pydantic import BaseModel, ConfigDict, EmailStr, field_validator

_USERNAME_RE = re.compile(r"^[a-zA-Z0-9_]{3,32}$")

class UserBase(BaseModel):
    name: str
    email: EmailStr | None = None
    upi_id: str | None = None
    venmo_handle: str | None = None
    cashapp_tag: str | None = None
    paypal_me: str | None = None
    revolut_tag: str | None = None

class UserCreate(UserBase):
    password: str | None = None
    username: str | None = None

    @field_validator("username")
    @classmethod
    def validate_username(cls, v: str | None) -> str | None:
        if v is None:
            return None
        trimmed = v.strip().lower()
        if not _USERNAME_RE.match(trimmed):
            raise ValueError("Username must be 3–32 characters: letters, numbers, underscore")
        return trimmed

class UserUpdate(BaseModel):
    name: str | None = None
    username: str | None = None
    upi_id: str | None = None
    venmo_handle: str | None = None
    cashapp_tag: str | None = None
    paypal_me: str | None = None
    revolut_tag: str | None = None

    @field_validator("username")
    @classmethod
    def validate_username(cls, v: str | None) -> str | None:
        if v is None:
            return None
        trimmed = v.strip().lower()
        if not _USERNAME_RE.match(trimmed):
            raise ValueError("Username must be 3–32 characters: letters, numbers, underscore")
        return trimmed

class GhostUserCreate(BaseModel):
    name: str
    group_id: str | None = None

class ClaimGhostRequest(BaseModel):
    claim_code: str
    email: EmailStr
    password: str
    name: str | None = None

class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str | None = None
    is_ghost: bool
    claim_code: str | None = None
    created_at: datetime

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class LoginRequest(BaseModel):
    email: EmailStr
    password: str
