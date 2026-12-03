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
    remember_me: bool = True


class RefreshIn(Schema):
    refresh: str


class LogoutIn(Schema):
    refresh: str | None = None


class TokenPairOut(Schema):
    access: str
    refresh: str
    session_id: UUID
    expires_at: datetime
    remember_me: bool = True
    user: UserOut


class SessionOut(Schema):
    id: UUID
    device_label: str
    device_type: str
    auth_method: str
    ip_address: str
    is_current: bool
    remember_me: bool
    created_at: datetime
    last_active_at: datetime
    expires_at: datetime


class RevokeSessionOut(Schema):
    ok: bool
    revoked_current: bool


class RevokeOtherSessionsOut(Schema):
    revoked_count: int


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


class InviteListOut(Schema):
    items: list[InviteOut]
    total: int
    limit: int
    offset: int


class AccountUpdateIn(Schema):
    full_name: str = Field(..., min_length=1, max_length=160)
    email: EmailStr
    avatar_url: str = ""


class PasswordChangeIn(Schema):
    current_password: str = ""
    new_password: str = Field(..., min_length=8, max_length=128)


class PasswordResetRequestIn(Schema):
    email: EmailStr


class PasswordResetConfirmIn(Schema):
    token: str
    new_password: str = Field(..., min_length=8, max_length=128)


class ActionDetailOut(Schema):
    ok: bool
    detail: str = ""
