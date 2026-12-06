from datetime import date, datetime
from uuid import UUID
from ninja import Schema
from pydantic import Field


class MilestoneCreateIn(Schema):
    title: str = Field(..., min_length=2, max_length=180)
    description: str = ""
    order: int = 0
    status: str = "PENDING"
    due_date: date | None = None
    invoice_amount: float | None = Field(default=None, ge=0)
    invoice_status: str = "NONE"
    payment_url: str = ""


class MilestoneUpdateIn(Schema):
    title: str | None = None
    description: str | None = None
    order: int | None = None
    status: str | None = None
    due_date: date | None = None
    invoice_amount: float | None = Field(default=None, ge=0)
    invoice_status: str | None = None
    payment_url: str | None = None


class MilestoneOut(Schema):
    id: UUID
    title: str
    description: str
    order: int
    status: str
    due_date: date | None
    completed_at: datetime | None
    invoice_amount: float | None
    invoice_status: str
    payment_url: str
    client_approved_at: datetime | None = None
    client_approved_by_name: str = ""


class ProjectDocumentOut(Schema):
    id: UUID
    title: str
    original_filename: str
    content_type: str
    size_bytes: int
    is_client_visible: bool
    created_at: datetime


class TaskCommentCreateIn(Schema):
    body: str = Field(..., min_length=1, max_length=3000)


class TaskCommentOut(Schema):
    id: UUID
    author_name: str
    author_role: str
    body: str
    created_at: datetime


class TaskCreateIn(Schema):
    milestone_id: UUID | None = None
    title: str = Field(..., min_length=2, max_length=220)
    description: str = ""
    status: str = "BACKLOG"
    priority: str = "MEDIUM"
    is_client_visible: bool = False
    internal_notes: str = ""
    due_date: date | None = None


class TaskUpdateIn(Schema):
    milestone_id: UUID | None = None
    title: str | None = None
    description: str | None = None
    status: str | None = None
    priority: str | None = None
    is_client_visible: bool | None = None
    internal_notes: str | None = None
    due_date: date | None = None


class AdminTaskOut(Schema):
    id: UUID
    milestone_id: UUID | None
    title: str
    description: str
    status: str
    priority: str
    is_client_visible: bool
    internal_notes: str
    due_date: date | None
    comments: list[TaskCommentOut]
    updated_at: datetime


class PortalTaskOut(Schema):
    id: UUID
    milestone_id: UUID | None
    title: str
    description: str
    status: str
    priority: str
    due_date: date | None
    comments: list[TaskCommentOut]
    updated_at: datetime


class ProjectCreateIn(Schema):
    organization_id: UUID
    name: str = Field(..., min_length=2, max_length=180)
    slug: str = Field(..., min_length=2, max_length=180)
    summary: str = ""
    status: str = "ACTIVE"
    repo_full_name: str = ""
    staging_url: str = ""
    production_url: str = ""
    target_launch_date: date | None = None


class ProjectUpdateIn(Schema):
    name: str | None = None
    summary: str | None = None
    status: str | None = None
    repo_full_name: str | None = None
    staging_url: str | None = None
    production_url: str | None = None
    target_launch_date: date | None = None


class AdminProjectOut(Schema):
    id: UUID
    organization_id: UUID
    organization_name: str
    organization_currency: str = "USD"
    name: str
    slug: str
    summary: str
    status: str
    repo_full_name: str
    staging_url: str
    production_url: str
    target_launch_date: date | None
    progress_percent: int
    milestones: list[MilestoneOut]
    tasks: list[AdminTaskOut]
    documents: list[ProjectDocumentOut] = Field(default_factory=list)
    updated_at: datetime


class PortalEndpointStatusOut(Schema):
    environment: str
    url: str
    is_up: bool | None = None
    last_status_code: int | None = None
    last_latency_ms: int | None = None
    ssl_days_remaining: int | None = None
    last_checked_at: datetime | None = None


class PortalProjectOut(Schema):
    id: UUID
    organization_name: str
    organization_currency: str = "USD"
    name: str
    slug: str
    summary: str
    status: str
    staging_url: str
    production_url: str
    target_launch_date: date | None
    progress_percent: int
    milestones: list[MilestoneOut]
    visible_tasks: list[PortalTaskOut]
    documents: list[ProjectDocumentOut] = Field(default_factory=list)
    endpoints: list[PortalEndpointStatusOut] = Field(default_factory=list)
    updated_at: datetime


class PortalProposalOut(Schema):
    id: UUID
    public_token: str
    title: str
    summary: str
    currency: str
    total_amount: float
    status: str
    valid_until: date | None
    sent_at: datetime | None
    accepted_at: datetime | None
    declined_at: datetime | None
    updated_at: datetime


class PortalStandaloneInvoiceOut(Schema):
    id: UUID
    invoice_number: str
    organization_name: str
    project_name: str
    title: str
    description: str
    amount: float
    currency: str
    status: str
    due_date: date | None
    payment_url: str
    paid_at: datetime | None
    created_at: datetime


class PortalBillingOut(Schema):
    proposals: list[PortalProposalOut] = Field(default_factory=list)
    standalone_invoices: list[PortalStandaloneInvoiceOut] = Field(default_factory=list)


class AdminOverviewOut(Schema):
    active_projects: int
    total_clients: int
    new_inquiries: int
    published_case_studies: int
    published_journal_entries: int
    unread_notifications: int
    outstanding_invoices_count: int = 0
    paid_invoices_count: int = 0
    open_security_alerts: int = 0
    critical_security_alerts: int = 0
    down_monitors: int = 0
    tracked_repos: int = 0
    pending_proposals: int = 0
    open_tasks: int = 0
    overdue_tasks: int = 0


class GitHubRepoOut(Schema):
    id: int
    name: str
    full_name: str
    description: str
    html_url: str
    homepage: str
    language: str
    topics: list[str]
    private: bool
    archived: bool
    stargazers_count: int
    default_branch: str
    pushed_at: datetime | None
    already_imported_as_case_study: bool = False
    linked_client_project_count: int = 0


class GitHubRepoListOut(Schema):
    authenticated: bool
    username: str
    repos: list[GitHubRepoOut]
