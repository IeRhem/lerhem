from datetime import date, datetime
from decimal import Decimal
import uuid
from uuid import UUID
from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from ninja import Router, Schema
from ninja.errors import HttpError
from pydantic import EmailStr, Field

from config.auth import admin_auth, enforce_rate_limit
from notifications.dispatcher import notify_admins, send_email_notification
from notifications.email_templates import build_email_content
from notifications.models import NotificationCategory, NotificationSeverity
from projects.models import (
    InvoiceStatus,
    Milestone,
    MilestoneStatus,
    Project,
    ProjectStatus,
)
from .models import (
    ClientOrganization,
    CurrencyChoice,
    Inquiry,
    InquiryStatus,
    Proposal,
    ProposalLineItem,
    ProposalStatus,
    StandaloneInvoice,
    StandaloneInvoiceStatus,
)

admin_billing_router = Router(tags=["Admin Proposals & Billing"], auth=admin_auth)
public_proposals_router = Router(tags=["Public Proposals"])


class ProposalLineItemIn(Schema):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    amount: float = Field(..., ge=0)
    due_date: date | None = None


class ProposalLineItemOut(Schema):
    id: UUID
    order: int
    title: str
    description: str
    amount: float
    due_date: date | None


class ProposalCreateIn(Schema):
    title: str = Field(..., min_length=2, max_length=200)
    client_name: str = Field(..., min_length=2, max_length=160)
    client_email: EmailStr
    organization_id: UUID | None = None
    inquiry_id: UUID | None = None
    summary: str = ""
    scope_markdown: str = ""
    currency: str = "USD"
    valid_until: date | None = None
    items: list[ProposalLineItemIn] = Field(default_factory=list)


class ProposalUpdateIn(Schema):
    title: str | None = None
    summary: str | None = None
    scope_markdown: str | None = None
    currency: str | None = None
    valid_until: date | None = None
    status: str | None = None
    items: list[ProposalLineItemIn] | None = None


class ProposalOut(Schema):
    id: UUID
    slug: str
    public_token: str
    public_url: str
    organization_id: UUID | None
    organization_name: str
    inquiry_id: UUID | None
    converted_project_id: UUID | None
    converted_project_slug: str
    title: str
    client_name: str
    client_email: str
    summary: str
    scope_markdown: str
    currency: str
    total_amount: float
    valid_until: date | None
    status: str
    sent_at: datetime | None
    accepted_at: datetime | None
    declined_at: datetime | None
    accepted_by_name: str
    client_feedback: str
    items: list[ProposalLineItemOut]
    created_at: datetime
    updated_at: datetime


class ProposalRespondIn(Schema):
    decision: str  # ACCEPTED or DECLINED
    signer_name: str = ""
    feedback: str = ""


class ProposalConvertOut(Schema):
    proposal_id: UUID
    project_id: UUID
    project_slug: str
    project_name: str
    milestones_created: int


class BillingInvoiceItemOut(Schema):
    id: UUID
    source: str  # MILESTONE | STANDALONE
    invoice_number: str
    organization_id: UUID
    organization_name: str
    project_id: UUID | None
    project_name: str
    project_slug: str
    title: str
    amount: float
    currency: str
    status: str
    due_date: date | None
    is_overdue: bool
    payment_url: str
    invoice_sheet_path: str
    created_at: datetime


class StandaloneInvoiceCreateIn(Schema):
    organization_id: UUID
    project_id: UUID | None = None
    title: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    amount: float = Field(..., gt=0)
    currency: str = "USD"
    status: str = "DRAFT"
    due_date: date | None = None
    payment_url: str = ""


class StandaloneInvoiceUpdateIn(Schema):
    title: str | None = None
    description: str | None = None
    amount: float | None = Field(default=None, gt=0)
    status: str | None = None
    due_date: date | None = None
    payment_url: str | None = None


def _unique_slug(model_cls, seed: str, fallback: str) -> str:
    base = slugify(seed)[:150] or fallback
    candidate = base
    suffix = 2
    while model_cls.objects.filter(slug=candidate).exists():
        candidate = f"{base[:140]}-{suffix}"
        suffix += 1
    return candidate


def _serialize_proposal(proposal: Proposal) -> ProposalOut:
    items = list(proposal.items.all())
    total = sum((Decimal(item.amount) for item in items), Decimal("0.00"))
    return ProposalOut(
        id=proposal.id,
        slug=proposal.slug,
        public_token=proposal.public_token,
        public_url=f"{settings.DASHBOARD_PUBLIC_URL}/proposals/{proposal.public_token}",
        organization_id=proposal.organization_id,
        organization_name=(
            proposal.organization.name
            if proposal.organization_id and proposal.organization
            else ""
        ),
        inquiry_id=proposal.inquiry_id,
        converted_project_id=proposal.converted_project_id,
        converted_project_slug=(
            proposal.converted_project.slug
            if proposal.converted_project_id and proposal.converted_project
            else ""
        ),
        title=proposal.title,
        client_name=proposal.client_name,
        client_email=proposal.client_email,
        summary=proposal.summary,
        scope_markdown=proposal.scope_markdown,
        currency=proposal.currency,
        total_amount=float(total),
        valid_until=proposal.valid_until,
        status=proposal.status,
        sent_at=proposal.sent_at,
        accepted_at=proposal.accepted_at,
        declined_at=proposal.declined_at,
        accepted_by_name=proposal.accepted_by_name,
        client_feedback=proposal.client_feedback,
        items=[
            ProposalLineItemOut(
                id=item.id,
                order=item.order,
                title=item.title,
                description=item.description,
                amount=float(item.amount),
                due_date=item.due_date,
            )
            for item in items
        ],
        created_at=proposal.created_at,
        updated_at=proposal.updated_at,
    )


def _send_proposal_email(proposal: Proposal) -> None:
    public_url = f"{settings.DASHBOARD_PUBLIC_URL}/proposals/{proposal.public_token}"
    plain_body, html_body = build_email_content(
        subject=f"Proposal Ready: {proposal.title}",
        heading=f"Proposal: {proposal.title}",
        body=(
            f"Hi {proposal.client_name},\n\n"
            f"Your project proposal for '{proposal.title}' is ready for review.\n\n"
            f"You can review the scope, itemized milestones, and accept directly online."
        ),
        cta_label="Review Proposal",
        cta_url=public_url,
    )
    send_email_notification(
        to_email=proposal.client_email,
        subject=f"Proposal Ready: {proposal.title}",
        body=plain_body,
        html_body=html_body,
    )


@admin_billing_router.get(
    "/proposals",
    response=list[ProposalOut],
    operation_id="adminListProposals",
)
def list_proposals(request):
    proposals = (
        Proposal.objects.select_related("organization", "converted_project")
        .prefetch_related("items")
        .all()
    )
    return [_serialize_proposal(p) for p in proposals]


@admin_billing_router.post(
    "/proposals",
    response={201: ProposalOut},
    operation_id="adminCreateProposal",
)
def create_proposal(request, payload: ProposalCreateIn):
    currency = (
        payload.currency
        if payload.currency in CurrencyChoice.values
        else CurrencyChoice.USD
    )
    org = None
    if payload.organization_id:
        org = get_object_or_404(ClientOrganization, id=payload.organization_id)
    inquiry = None
    if payload.inquiry_id:
        inquiry = get_object_or_404(Inquiry, id=payload.inquiry_id)

    proposal = Proposal.objects.create(
        slug=_unique_slug(Proposal, payload.title, "proposal"),
        organization=org,
        inquiry=inquiry,
        title=payload.title.strip(),
        client_name=payload.client_name.strip(),
        client_email=str(payload.client_email).strip().lower(),
        summary=payload.summary.strip(),
        scope_markdown=payload.scope_markdown.strip(),
        currency=currency,
        valid_until=payload.valid_until,
    )
    for idx, item in enumerate(payload.items):
        ProposalLineItem.objects.create(
            proposal=proposal,
            order=idx,
            title=item.title.strip(),
            description=item.description.strip(),
            amount=Decimal(str(item.amount)).quantize(Decimal("0.01")),
            due_date=item.due_date,
        )
    proposal = (
        Proposal.objects.select_related("organization", "converted_project")
        .prefetch_related("items")
        .get(id=proposal.id)
    )
    return 201, _serialize_proposal(proposal)


@admin_billing_router.patch(
    "/proposals/{proposal_id}",
    response=ProposalOut,
    operation_id="adminUpdateProposal",
)
def update_proposal(request, proposal_id: UUID, payload: ProposalUpdateIn):
    proposal = get_object_or_404(
        Proposal.objects.select_related("organization", "converted_project").prefetch_related("items"),
        id=proposal_id,
    )
    prev_status = proposal.status
    updates = payload.dict(exclude_unset=True)
    items_payload = updates.pop("items", None)

    if "status" in updates:
        if updates["status"] not in ProposalStatus.values:
            raise HttpError(400, f"Invalid proposal status '{updates['status']}'.")
    if "currency" in updates:
        if updates["currency"] not in CurrencyChoice.values:
            raise HttpError(400, f"Invalid currency '{updates['currency']}'.")

    for field, value in updates.items():
        if value is not None or field == "valid_until":
            setattr(proposal, field, value.strip() if isinstance(value, str) else value)

    if proposal.status == ProposalStatus.SENT and prev_status != ProposalStatus.SENT:
        proposal.sent_at = timezone.now()
        if proposal.inquiry_id and proposal.inquiry and proposal.inquiry.status in {
            InquiryStatus.NEW,
            InquiryStatus.IN_REVIEW,
        }:
            proposal.inquiry.status = InquiryStatus.PROPOSAL_SENT
            proposal.inquiry.save(update_fields=["status", "updated_at"])

    proposal.save()

    if items_payload is not None:
        proposal.items.all().delete()
        for idx, item in enumerate(items_payload):
            ProposalLineItem.objects.create(
                proposal=proposal,
                order=idx,
                title=item["title"].strip(),
                description=item.get("description", "").strip(),
                amount=Decimal(str(item["amount"])).quantize(Decimal("0.01")),
                due_date=item.get("due_date"),
            )

    if proposal.status == ProposalStatus.SENT and prev_status != ProposalStatus.SENT:
        _send_proposal_email(proposal)

    proposal.refresh_from_db()
    return _serialize_proposal(proposal)


@admin_billing_router.delete(
    "/proposals/{proposal_id}",
    response={204: None},
    operation_id="adminDeleteProposal",
)
def delete_proposal(request, proposal_id: UUID):
    proposal = get_object_or_404(Proposal, id=proposal_id)
    proposal.delete()
    return 204, None


@admin_billing_router.post(
    "/proposals/{proposal_id}/convert",
    response={201: ProposalConvertOut},
    operation_id="adminConvertProposalToProject",
)
def convert_proposal_to_project(request, proposal_id: UUID):
    proposal = get_object_or_404(
        Proposal.objects.select_related("organization", "inquiry", "converted_project").prefetch_related("items"),
        id=proposal_id,
    )
    if proposal.converted_project_id and proposal.converted_project:
        return 201, ProposalConvertOut(
            proposal_id=proposal.id,
            project_id=proposal.converted_project.id,
            project_slug=proposal.converted_project.slug,
            project_name=proposal.converted_project.name,
            milestones_created=proposal.converted_project.milestones.count(),
        )

    org = proposal.organization
    if org is None:
        org = ClientOrganization.objects.filter(
            billing_email__iexact=proposal.client_email
        ).first()
    if org is None:
        org = ClientOrganization.objects.create(
            name=proposal.client_name[:160],
            slug=_unique_slug(ClientOrganization, proposal.client_name, "client"),
            billing_email=proposal.client_email,
            currency=proposal.currency,
        )
        proposal.organization = org

    project = Project.objects.create(
        organization=org,
        name=proposal.title[:180],
        slug=_unique_slug(Project, proposal.title, "project"),
        summary=proposal.summary or proposal.scope_markdown[:500],
        status=ProjectStatus.ACTIVE,
    )

    items = list(proposal.items.all())
    for idx, item in enumerate(items):
        Milestone.objects.create(
            project=project,
            title=item.title[:180],
            description=item.description,
            order=idx,
            status=MilestoneStatus.PENDING,
            due_date=item.due_date,
            invoice_amount=item.amount,
            invoice_status=InvoiceStatus.DRAFT,
        )

    proposal.converted_project = project
    if proposal.status != ProposalStatus.ACCEPTED:
        proposal.status = ProposalStatus.ACCEPTED
        proposal.accepted_at = proposal.accepted_at or timezone.now()
    proposal.save(
        update_fields=[
            "organization",
            "converted_project",
            "status",
            "accepted_at",
            "updated_at",
        ]
    )

    if proposal.inquiry_id and proposal.inquiry:
        proposal.inquiry.status = InquiryStatus.CONVERTED
        proposal.inquiry.save(update_fields=["status", "updated_at"])

    return 201, ProposalConvertOut(
        proposal_id=proposal.id,
        project_id=project.id,
        project_slug=project.slug,
        project_name=project.name,
        milestones_created=len(items),
    )


@public_proposals_router.get(
    "/{public_token}",
    response=ProposalOut,
    operation_id="publicGetProposal",
)
def public_get_proposal(request, public_token: str):
    proposal = get_object_or_404(
        Proposal.objects.select_related("organization", "converted_project").prefetch_related("items"),
        public_token=public_token,
    )
    return _serialize_proposal(proposal)


@public_proposals_router.post(
    "/{public_token}/respond",
    response=ProposalOut,
    operation_id="publicRespondProposal",
)
def public_respond_proposal(request, public_token: str, payload: ProposalRespondIn):
    enforce_rate_limit(request, scope="proposal_respond", limit=10, window_seconds=60)
    proposal = get_object_or_404(
        Proposal.objects.select_related("organization", "converted_project").prefetch_related("items"),
        public_token=public_token,
    )
    if proposal.status in {ProposalStatus.ACCEPTED, ProposalStatus.DECLINED}:
        raise HttpError(400, f"This proposal has already been {proposal.status.lower()}.")

    decision = payload.decision.strip().upper()
    if decision not in {ProposalStatus.ACCEPTED, ProposalStatus.DECLINED}:
        raise HttpError(400, "Decision must be ACCEPTED or DECLINED.")

    now = timezone.now()
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    client_ip = (xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR", ""))[:64]

    if decision == ProposalStatus.ACCEPTED:
        signer = payload.signer_name.strip()
        if len(signer) < 2:
            raise HttpError(400, "Please enter your full name to accept the proposal.")
        proposal.status = ProposalStatus.ACCEPTED
        proposal.accepted_at = now
        proposal.accepted_by_name = signer[:160]
        proposal.accepted_ip = client_ip
        proposal.client_feedback = payload.feedback.strip()
        notify_admins(
            category=NotificationCategory.BILLING,
            severity=NotificationSeverity.WARNING,
            title=f"Proposal ACCEPTED: {proposal.title}",
            body=f"{signer} accepted '{proposal.title}' ({proposal.currency}). Ready to convert into a project.",
            action_url="/billing",
        )
    else:
        proposal.status = ProposalStatus.DECLINED
        proposal.declined_at = now
        proposal.client_feedback = payload.feedback.strip()
        notify_admins(
            category=NotificationCategory.BILLING,
            severity=NotificationSeverity.INFO,
            title=f"Proposal declined: {proposal.title}",
            body=f"{proposal.client_name} declined '{proposal.title}'. Feedback: {proposal.client_feedback or 'none'}",
            action_url="/billing",
        )

    proposal.save()
    return _serialize_proposal(proposal)


@admin_billing_router.get(
    "/billing/invoices",
    response=list[BillingInvoiceItemOut],
    operation_id="adminListBillingInvoices",
)
def list_billing_invoices(request):
    today = timezone.localdate()
    ledger: list[BillingInvoiceItemOut] = []

    milestones = Milestone.objects.select_related("project", "project__organization").exclude(
        invoice_status=InvoiceStatus.NONE,
        invoice_amount__isnull=True,
    )
    for ms in milestones:
        if ms.invoice_amount is None and ms.invoice_status == InvoiceStatus.NONE:
            continue
        is_overdue = (
            ms.invoice_status == InvoiceStatus.SENT
            and ms.due_date is not None
            and ms.due_date < today
        )
        ledger.append(
            BillingInvoiceItemOut(
                id=ms.id,
                source="MILESTONE",
                invoice_number=f"INV-{str(ms.id)[:8].upper()}",
                organization_id=ms.project.organization_id,
                organization_name=ms.project.organization.name,
                project_id=ms.project_id,
                project_name=ms.project.name,
                project_slug=ms.project.slug,
                title=ms.title,
                amount=float(ms.invoice_amount or 0),
                currency=ms.project.organization.currency or "USD",
                status=ms.invoice_status,
                due_date=ms.due_date,
                is_overdue=is_overdue,
                payment_url=ms.payment_url,
                invoice_sheet_path=f"/invoices/{ms.project.slug}/{ms.id}",
                created_at=ms.created_at,
            )
        )

    standalone = StandaloneInvoice.objects.select_related("organization", "project").all()
    for inv in standalone:
        is_overdue = (
            inv.status == StandaloneInvoiceStatus.SENT
            and inv.due_date is not None
            and inv.due_date < today
        )
        ledger.append(
            BillingInvoiceItemOut(
                id=inv.id,
                source="STANDALONE",
                invoice_number=inv.invoice_number,
                organization_id=inv.organization_id,
                organization_name=inv.organization.name,
                project_id=inv.project_id,
                project_name=inv.project.name if inv.project_id and inv.project else "",
                project_slug=inv.project.slug if inv.project_id and inv.project else "",
                title=inv.title,
                amount=float(inv.amount),
                currency=inv.currency,
                status=inv.status,
                due_date=inv.due_date,
                is_overdue=is_overdue,
                payment_url=inv.payment_url,
                invoice_sheet_path="",
                created_at=inv.created_at,
            )
        )

    ledger.sort(key=lambda item: item.created_at, reverse=True)
    return ledger


@admin_billing_router.post(
    "/billing/invoices",
    response={201: BillingInvoiceItemOut},
    operation_id="adminCreateStandaloneInvoice",
)
def create_standalone_invoice(request, payload: StandaloneInvoiceCreateIn):
    org = get_object_or_404(ClientOrganization, id=payload.organization_id)
    project = None
    if payload.project_id:
        project = get_object_or_404(Project, id=payload.project_id)
    currency = (
        payload.currency
        if payload.currency in CurrencyChoice.values
        else org.currency
    )
    status = (
        payload.status
        if payload.status in StandaloneInvoiceStatus.values
        else StandaloneInvoiceStatus.DRAFT
    )
    inv_num = f"RET-{uuid.uuid4().hex[:6].upper()}"
    inv = StandaloneInvoice.objects.create(
        organization=org,
        project=project,
        invoice_number=inv_num,
        title=payload.title.strip(),
        description=payload.description.strip(),
        amount=Decimal(str(payload.amount)).quantize(Decimal("0.01")),
        currency=currency,
        status=status,
        due_date=payload.due_date,
        payment_url=payload.payment_url.strip(),
        paid_at=timezone.now() if status == StandaloneInvoiceStatus.PAID else None,
    )
    today = timezone.localdate()
    return 201, BillingInvoiceItemOut(
        id=inv.id,
        source="STANDALONE",
        invoice_number=inv.invoice_number,
        organization_id=org.id,
        organization_name=org.name,
        project_id=project.id if project else None,
        project_name=project.name if project else "",
        project_slug=project.slug if project else "",
        title=inv.title,
        amount=float(inv.amount),
        currency=inv.currency,
        status=inv.status,
        due_date=inv.due_date,
        is_overdue=(
            inv.status == StandaloneInvoiceStatus.SENT
            and inv.due_date is not None
            and inv.due_date < today
        ),
        payment_url=inv.payment_url,
        invoice_sheet_path="",
        created_at=inv.created_at,
    )


@admin_billing_router.patch(
    "/billing/invoices/{invoice_id}",
    response=BillingInvoiceItemOut,
    operation_id="adminUpdateStandaloneInvoice",
)
def update_standalone_invoice(
    request, invoice_id: UUID, payload: StandaloneInvoiceUpdateIn
):
    inv = get_object_or_404(
        StandaloneInvoice.objects.select_related("organization", "project"),
        id=invoice_id,
    )
    updates = payload.dict(exclude_unset=True)
    if "status" in updates and updates["status"] not in StandaloneInvoiceStatus.values:
        raise HttpError(400, f"Invalid invoice status '{updates['status']}'.")
    for field, value in updates.items():
        if field == "amount" and value is not None:
            setattr(inv, field, Decimal(str(value)).quantize(Decimal("0.01")))
        elif value is not None or field == "due_date":
            setattr(inv, field, value.strip() if isinstance(value, str) else value)
    if inv.status == StandaloneInvoiceStatus.PAID and inv.paid_at is None:
        inv.paid_at = timezone.now()
    inv.save()
    today = timezone.localdate()
    return BillingInvoiceItemOut(
        id=inv.id,
        source="STANDALONE",
        invoice_number=inv.invoice_number,
        organization_id=inv.organization_id,
        organization_name=inv.organization.name,
        project_id=inv.project_id,
        project_name=inv.project.name if inv.project_id and inv.project else "",
        project_slug=inv.project.slug if inv.project_id and inv.project else "",
        title=inv.title,
        amount=float(inv.amount),
        currency=inv.currency,
        status=inv.status,
        due_date=inv.due_date,
        is_overdue=(
            inv.status == StandaloneInvoiceStatus.SENT
            and inv.due_date is not None
            and inv.due_date < today
        ),
        payment_url=inv.payment_url,
        invoice_sheet_path="",
        created_at=inv.created_at,
    )


@admin_billing_router.delete(
    "/billing/invoices/{invoice_id}",
    response={204: None},
    operation_id="adminDeleteStandaloneInvoice",
)
def delete_standalone_invoice(request, invoice_id: UUID):
    inv = get_object_or_404(StandaloneInvoice, id=invoice_id)
    inv.delete()
    return 204, None
