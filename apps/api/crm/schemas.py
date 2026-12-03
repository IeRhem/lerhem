from datetime import datetime
from uuid import UUID
from ninja import Schema
from pydantic import EmailStr, Field


class InquiryCreateIn(Schema):
    name: str = Field(..., min_length=2, max_length=160)
    email: EmailStr
    phone: str = Field(default="", max_length=40)
    company: str = Field(default="", max_length=160)
    budget_range: str = Field(default="", max_length=80)
    timeline: str = Field(default="", max_length=80)
    project_summary: str = Field(..., min_length=15, max_length=5000)
    website_honeypot: str = Field(default="", max_length=200)


class InquirySubmittedOut(Schema):
    id: UUID
    status: str
    message: str


class InquiryAdminOut(Schema):
    id: UUID
    name: str
    email: str
    phone: str
    company: str
    budget_range: str
    timeline: str
    project_summary: str
    status: str
    created_at: datetime


class InquiryStatusUpdateIn(Schema):
    status: str


class ClientOrganizationCreateIn(Schema):
    name: str = Field(..., min_length=2, max_length=160)
    slug: str = Field(..., min_length=2, max_length=160)
    website: str = ""
    billing_email: str = ""
    currency: str = "USD"
    internal_notes: str = ""


class ClientOrganizationUpdateIn(Schema):
    name: str | None = None
    website: str | None = None
    billing_email: str | None = None
    currency: str | None = None
    internal_notes: str | None = None


class ClientOrganizationOut(Schema):
    id: UUID
    name: str
    slug: str
    website: str
    billing_email: str
    currency: str
    internal_notes: str
    created_at: datetime


class InquiryConvertIn(Schema):
    organization_name: str = Field(default="", max_length=160)
    project_name: str = Field(default="", max_length=180)
    currency: str = "USD"
    send_invite: bool = True


class InquiryConvertOut(Schema):
    inquiry: InquiryAdminOut
    organization: ClientOrganizationOut
    project_id: UUID
    project_slug: str
    project_name: str
    invite_url: str | None = None
