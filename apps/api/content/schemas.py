from datetime import datetime
from uuid import UUID
from ninja import Schema
from pydantic import Field


class CaseStudyPublicOut(Schema):
    id: UUID
    slug: str
    title: str
    category: str
    summary: str
    body_markdown: str
    cover_image_url: str
    cover_image_alt: str
    live_url: str
    repo_url: str
    tech_stack: list[str]
    featured_order: int
    published_at: datetime | None


class CaseStudyAdminOut(CaseStudyPublicOut):
    status: str
    linked_project_id: UUID | None
    created_at: datetime
    updated_at: datetime


class CaseStudyWriteIn(Schema):
    slug: str = Field(default="", max_length=180)
    title: str = Field(..., min_length=2, max_length=200)
    category: str = Field(..., min_length=2, max_length=80)
    summary: str = Field(..., min_length=10)
    body_markdown: str = Field(..., min_length=10)
    cover_image_url: str = ""
    cover_image_alt: str = ""
    live_url: str = ""
    repo_url: str = ""
    tech_stack: list[str] = Field(default_factory=list)
    featured_order: int = 0
    status: str = "DRAFT"
    linked_project_id: UUID | None = None


class CaseStudyGitHubImportIn(Schema):
    repo_full_name: str = Field(..., min_length=3, max_length=200)
    status: str = "DRAFT"


class CaseStudyPatchIn(Schema):
    slug: str | None = None
    title: str | None = None
    category: str | None = None
    summary: str | None = None
    body_markdown: str | None = None
    cover_image_url: str | None = None
    cover_image_alt: str | None = None
    live_url: str | None = None
    repo_url: str | None = None
    tech_stack: list[str] | None = None
    featured_order: int | None = None
    status: str | None = None
    linked_project_id: UUID | None = None


class JournalEntryPublicOut(Schema):
    id: UUID
    slug: str
    title: str
    excerpt: str
    body_markdown: str
    cover_image_url: str
    cover_image_alt: str
    reading_time_minutes: int
    tags: list[str]
    published_at: datetime | None


class JournalEntryAdminOut(JournalEntryPublicOut):
    status: str
    created_at: datetime
    updated_at: datetime


class JournalEntryWriteIn(Schema):
    slug: str = Field(default="", max_length=180)
    title: str = Field(..., min_length=2, max_length=220)
    excerpt: str = Field(..., min_length=10)
    body_markdown: str = Field(..., min_length=10)
    cover_image_url: str = ""
    cover_image_alt: str = ""
    reading_time_minutes: int = Field(default=4, ge=1, le=120)
    tags: list[str] = Field(default_factory=list)
    status: str = "DRAFT"


class JournalEntryPatchIn(Schema):
    slug: str | None = None
    title: str | None = None
    excerpt: str | None = None
    body_markdown: str | None = None
    cover_image_url: str | None = None
    cover_image_alt: str | None = None
    reading_time_minutes: int | None = None
    tags: list[str] | None = None
    status: str | None = None


class SiteSettingsOut(Schema):
    contact_email: str
    whatsapp_number: str
    whatsapp_url: str
    location: str
    prefer_whatsapp_on_contact: bool
    availability_status: str = "AVAILABLE"
    availability_note: str = ""


class SiteSettingsUpdateIn(Schema):
    contact_email: str = Field(default="", max_length=254)
    whatsapp_number: str = Field(default="", max_length=40)
    location: str = Field(default="Taraba, Nigeria", max_length=120)
    prefer_whatsapp_on_contact: bool = True
    availability_status: str = Field(default="AVAILABLE", max_length=16)
    availability_note: str = Field(default="", max_length=160)


class MediaUploadOut(Schema):
    url: str
    path: str
    filename: str
    content_type: str
    size: int
    storage: str = "local"


class TestimonialPublicOut(Schema):
    id: UUID
    author_name: str
    author_role: str
    company: str
    quote: str
    project_name: str | None = None
    featured_order: int


class TestimonialAdminOut(TestimonialPublicOut):
    project_id: UUID | None = None
    status: str
    created_at: datetime
    updated_at: datetime


class TestimonialWriteIn(Schema):
    author_name: str = Field(..., min_length=2, max_length=120)
    author_role: str = Field(default="", max_length=120)
    company: str = Field(default="", max_length=160)
    quote: str = Field(..., min_length=10)
    project_id: UUID | None = None
    status: str = "DRAFT"
    featured_order: int = 0


class TestimonialPatchIn(Schema):
    author_name: str | None = Field(default=None, min_length=2, max_length=120)
    author_role: str | None = Field(default=None, max_length=120)
    company: str | None = Field(default=None, max_length=160)
    quote: str | None = Field(default=None, min_length=10)
    project_id: UUID | None = None
    status: str | None = None
    featured_order: int | None = None


class PortalTestimonialIn(Schema):
    quote: str = Field(..., min_length=10)
    author_role: str = Field(default="", max_length=120)
