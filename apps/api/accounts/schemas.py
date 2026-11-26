from datetime import datetime
from uuid import UUID
from ninja import Schema
from pydantic import EmailStr, Field


class UserOut(Schema):
    id: UUID
    email: str
    full_name: str
    role: str
    avatar_url: str


class LoginIn(Schema):
    email: EmailStr
    password: str


class RefreshIn(Schema):
    refresh: str


class TokenPairOut(Schema):
    access: str
    refresh: str
    user: UserOut


class MagicLinkVerifyIn(Schema):
    token: str
    password: str | None = Field(default=None, min_length=8)


class InviteCreateIn(Schema):
    email: EmailStr
    full_name: str = ""
    organization_id: UUID | None = None
    ttl_hours: int = Field(default=72, ge=1, le=336)


class InviteOut(Schema):
    id: UUID
    email: str
    full_name: str
    organization_id: UUID | None
    expires_at: datetime
    accepted_at: datetime | None
    magic_link_url: str | None = None


class AccountUpdateIn(Schema):
    full_name: str = Field(..., min_length=1, max_length=160)
    email: EmailStr
    avatar_url: str = ""


class PasswordChangeIn(Schema):
    current_password: str = ""
    new_password: str = Field(..., min_length=8, max_length=128)
