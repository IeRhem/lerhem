from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import logging
import math
import uuid
from uuid import UUID
from django.conf import settings
from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from ninja import Router, Schema
from ninja.errors import HttpError
from pydantic import EmailStr, Field, field_validator

from config.auth import admin_auth, enforce_rate_limit
from notifications.dispatcher import (
    EmailDispatchOutcome,
    notify_admins,
    send_email_notification,
)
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
logger = logging.getLogger(__name__)

MAX_MONETARY_AMOUNT = Decimal("9999999999.99")
ALLOWED_PROPOSAL_STATUS_TRANSITIONS: dict[str, set[str]] = {
    ProposalStatus.DRAFT: {
        ProposalStatus.DRAFT,
        ProposalStatus.SENT,
        ProposalStatus.EXPIRED,
    },
    ProposalStatus.SENT: {
        ProposalStatus.SENT,
        ProposalStatus.EXPIRED,
    },
    ProposalStatus.ACCEPTED: {ProposalStatus.ACCEPTED},
    ProposalStatus.DECLINED: {ProposalStatus.DECLINED},
    ProposalStatus.EXPIRED: {ProposalStatus.EXPIRED},
}


def _validate_money_value(value: float, *, allow_zero: bool) -> float:
    if not math.isfinite(value):
        raise ValueError("Amount must be a finite number.")
    try:
        dec = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError("Invalid monetary amount.") from exc
    if dec < 0:
        raise ValueError("Amount cannot be negative.")
    if dec > MAX_MONETARY_AMOUNT:
        raise ValueError("Amount exceeds maximum supported value (9,999,999,999.99).")
    exponent = dec.as_tuple().exponent
    if isinstance(exponent, int) and exponent < -2:
        raise ValueError("Amount cannot have more than 2 decimal places.")
    if not allow_zero and dec < Decimal("0.01"):
        raise ValueError("Amount must be at least 0.01.")
    return float(dec.quantize(Decimal("0.01")))


class ProposalLineItemIn(Schema):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    amount: float = Field(
        ...,
        ge=0,
        le=9999999999.99,
        json_schema_extra={"multipleOf": 0.01},
    )
    due_date: date | None = None

    @field_validator("amount")
    @classmethod
    def validate_amount(cls, v: float) -> float:
        return _validate_money_value(v, allow_zero=True)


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


class PublicProposalOut(Schema):
    id: UUID
    slug: str
    public_token: str
    public_url: str
    organization_name: str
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
    amount: float = Field(
        ...,
        ge=0.01,
        le=9999999999.99,
        json_schema_extra={"multipleOf": 0.01},
    )
    currency: str = "USD"
    status: str = "DRAFT"
    due_date: date | None = None
    payment_url: str = ""

    @field_validator("amount")
    @classmethod
    def validate_amount(cls, v: float) -> float:
        return _validate_money_value(v, allow_zero=False)


class StandaloneInvoiceUpdateIn(Schema):
    title: str | None = None
    description: str | None = None
    amount: float | None = Field(
        default=None,
        ge=0.01,
        le=9999999999.99,
        json_schema_extra={"multipleOf": 0.01},
    )
    status: str | None = None
    due_date: date | None = None
    payment_url: str | None = None

    @field_validator("amount")
    @classmethod
    def validate_amount(cls, v: float | None) -> float | None:
        if v is None:
            return None
        return _validate_money_value(v, allow_zero=False)


def _unique_slug(model_cls, seed: str, fallback: str, extra_suffix: str = "") -> str:
    base = slugify(seed)[:140] or fallback
    candidate = f"{base}-{extra_suffix}" if extra_suffix else base
    suffix = 2
    while model_cls.objects.filter(slug=candidate).exists():
        candidate = f"{base[:132]}-{suffix}"
        suffix += 1
    return candidate


def _create_with_unique_slug(model_cls, seed: str, fallback: str, create_kwargs: dict):
    for attempt in range(5):
        extra = uuid.uuid4().hex[:6] if attempt > 0 else ""
        slug = _unique_slug(model_cls, seed, fallback, extra_suffix=extra)
        try:
            with transaction.atomic():
                return model_cls.objects.create(slug=slug, **create_kwargs)
        except IntegrityError as exc:
            if "slug" not in str(exc).lower():
                raise
            if attempt == 4:
                raise HttpError(409, "Could not allocate a unique slug; please retry.") from exc
    raise HttpError(409, "Could not allocate a unique slug; please retry.")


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


def _serialize_public_proposal(proposal: Proposal) -> PublicProposalOut:
    full = _serialize_proposal(proposal)
    return PublicProposalOut(
        id=full.id,
        slug=full.slug,
        public_token=full.public_token,
        public_url=full.public_url,
        organization_name=full.organization_name,
        title=full.title,
        client_name=full.client_name,
        client_email=full.client_email,
        summary=full.summary,
        scope_markdown=full.scope_markdown,
        currency=full.currency,
        total_amount=full.total_amount,
        valid_until=full.valid_until,
        status=full.status,
        sent_at=full.sent_at,
        accepted_at=full.accepted_at,
        declined_at=full.declined_at,
        accepted_by_name=full.accepted_by_name,
        client_feedback=full.client_feedback,
        items=full.items,
        created_at=full.created_at,
        updated_at=full.updated_at,
    )


def _send_proposal_email(proposal: Proposal) -> EmailDispatchOutcome:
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
    return send_email_notification(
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

    with transaction.atomic():
        proposal = _create_with_unique_slug(
            Proposal,
            payload.title,
            "proposal",
            {
                "organization": org,
                "inquiry": inquiry,
                "title": payload.title.strip(),
                "client_name": payload.client_name.strip(),
                "client_email": str(payload.client_email).strip().lower(),
                "summary": payload.summary.strip(),
                "scope_markdown": payload.scope_markdown.strip(),
                "currency": currency,
                "valid_until": payload.valid_until,
            },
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
    updates = payload.dict(exclude_unset=True)
    items_payload = updates.pop("items", None)
    term_fields = {"title", "summary", "scope_markdown", "currency", "valid_until"}

    if "status" in updates:
        if updates["status"] not in ProposalStatus.values:
            raise HttpError(400, f"Invalid proposal status '{updates['status']}'.")
    if "currency" in updates:
        if updates["currency"] not in CurrencyChoice.values:
            raise HttpError(400, f"Invalid currency '{updates['currency']}'.")

    with transaction.atomic():
        proposal = get_object_or_404(
            Proposal.objects.select_for_update(),
            id=proposal_id,
        )
        prev_status = proposal.status

        if "status" in updates:
            target_status = updates["status"]
            allowed_targets = ALLOWED_PROPOSAL_STATUS_TRANSITIONS.get(prev_status, set())
            if target_status not in allowed_targets:
                raise HttpError(
                    400,
                    f"Cannot transition proposal status from '{prev_status}' to '{target_status}'.",
                )

        editing_terms = bool(term_fields.intersection(updates.keys())) or (
            items_payload is not None
        )
        if prev_status != ProposalStatus.DRAFT and editing_terms:
            raise HttpError(
                400,
                "Cannot edit terms of a proposal that has already been sent or finalized.",
            )

        for field, value in updates.items():
            if value is not None or field == "valid_until":
                setattr(
                    proposal,
                    field,
                    value.strip() if isinstance(value, str) else value,
                )

        transitioning_to_sent = (
            proposal.status == ProposalStatus.SENT
            and prev_status != ProposalStatus.SENT
        )
        if transitioning_to_sent:
            if (
                proposal.valid_until is not None
                and proposal.valid_until < timezone.localdate()
            ):
                raise HttpError(
                    400,
                    "Cannot send a proposal that has already expired. Update valid_until and try again.",
                )
            if proposal.organization_id:
                linked_org = ClientOrganization.objects.filter(
                    id=proposal.organization_id
                ).first()
                if (
                    linked_org is not None
                    and (linked_org.currency or "USD").upper()
                    != (proposal.currency or "USD").upper()
                ):
                    raise HttpError(
                        400,
                        f"Currency mismatch: proposal uses {proposal.currency} but organization '{linked_org.name}' is billed in {linked_org.currency}.",
                    )
            proposal.sent_at = timezone.now()
            if proposal.inquiry_id:
                inquiry = Inquiry.objects.filter(id=proposal.inquiry_id).first()
                if inquiry and inquiry.status in {
                    InquiryStatus.NEW,
                    InquiryStatus.IN_REVIEW,
                }:
                    inquiry.status = InquiryStatus.PROPOSAL_SENT
                    inquiry.save(update_fields=["status", "updated_at"])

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

        if transitioning_to_sent:
            outcome = _send_proposal_email(proposal)
            if outcome == "failed":
                raise HttpError(
                    502,
                    "Failed to deliver proposal email. Proposal remains in draft so you can retry.",
                )

    proposal = (
        Proposal.objects.select_related("organization", "converted_project")
        .prefetch_related("items")
        .get(id=proposal.id)
    )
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
    with transaction.atomic():
        # Lock only the Proposal row (no nullable outer joins in FOR UPDATE)
        proposal = get_object_or_404(
            Proposal.objects.select_for_update(),
            id=proposal_id,
        )
        if proposal.converted_project_id:
            existing_proj = Project.objects.filter(
                id=proposal.converted_project_id
            ).first()
            if existing_proj is not None:
                return 201, ProposalConvertOut(
                    proposal_id=proposal.id,
                    project_id=existing_proj.id,
                    project_slug=existing_proj.slug,
                    project_name=existing_proj.name,
                    milestones_created=existing_proj.milestones.count(),
                )

        if proposal.status != ProposalStatus.ACCEPTED:
            raise HttpError(
                400,
                "Proposal must be accepted before converting it into a project.",
            )

        org = (
            ClientOrganization.objects.filter(id=proposal.organization_id).first()
            if proposal.organization_id
            else None
        )
        if org is None:
            org = ClientOrganization.objects.filter(
                billing_email__iexact=proposal.client_email
            ).first()
        if org is None:
            org = _create_with_unique_slug(
                ClientOrganization,
                proposal.client_name,
                "client",
                {
                    "name": proposal.client_name[:160],
                    "billing_email": proposal.client_email,
                    "currency": proposal.currency,
                },
            )

        if (org.currency or "USD").upper() != (proposal.currency or "USD").upper():
            raise HttpError(
                400,
                f"Currency mismatch: proposal uses {proposal.currency} but organization '{org.name}' is billed in {org.currency}.",
            )

        proposal.organization = org

        project = _create_with_unique_slug(
            Project,
            proposal.title,
            "project",
            {
                "organization": org,
                "name": proposal.title[:180],
                "summary": proposal.summary or proposal.scope_markdown[:500],
                "status": ProjectStatus.ACTIVE,
            },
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
        proposal.save(
            update_fields=[
                "organization",
                "converted_project",
                "updated_at",
            ]
        )

        if proposal.inquiry_id:
            Inquiry.objects.filter(id=proposal.inquiry_id).update(
                status=InquiryStatus.CONVERTED,
                updated_at=timezone.now(),
            )

    return 201, ProposalConvertOut(
        proposal_id=proposal.id,
        project_id=project.id,
        project_slug=project.slug,
        project_name=project.name,
        milestones_created=len(items),
    )


@public_proposals_router.get(
    "/{public_token}",
    response=PublicProposalOut,
    operation_id="publicGetProposal",
)
def public_get_proposal(request, public_token: str):
    proposal = get_object_or_404(
        Proposal.objects.select_related("organization", "converted_project").prefetch_related("items"),
        public_token=public_token,
    )
    return _serialize_public_proposal(proposal)


@public_proposals_router.post(
    "/{public_token}/respond",
    response=PublicProposalOut,
    operation_id="publicRespondProposal",
)
def public_respond_proposal(request, public_token: str, payload: ProposalRespondIn):
    enforce_rate_limit(request, scope="proposal_respond", limit=10, window_seconds=60)

    decision = payload.decision.strip().upper()
    if decision not in {ProposalStatus.ACCEPTED, ProposalStatus.DECLINED}:
        raise HttpError(400, "Decision must be ACCEPTED or DECLINED.")

    signer = payload.signer_name.strip()
    if decision == ProposalStatus.ACCEPTED and len(signer) < 2:
        raise HttpError(400, "Please enter your full name to accept the proposal.")

    now = timezone.now()
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    client_ip = (
        xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR", "")
    )[:64]

    with transaction.atomic():
        proposal = get_object_or_404(
            Proposal.objects.select_for_update(),
            public_token=public_token,
        )
        today = timezone.localdate()
        if proposal.status == ProposalStatus.DRAFT:
            raise HttpError(
                400,
                "This proposal has not been sent yet and cannot receive a response.",
            )
        if proposal.status in {
            ProposalStatus.ACCEPTED,
            ProposalStatus.DECLINED,
            ProposalStatus.EXPIRED,
        }:
            raise HttpError(
                400,
                f"This proposal has already been {proposal.status.lower()}.",
            )
        if proposal.valid_until is not None and proposal.valid_until < today:
            raise HttpError(
                400,
                "This proposal has expired and can no longer be accepted or declined.",
            )

        if decision == ProposalStatus.ACCEPTED:
            proposal.status = ProposalStatus.ACCEPTED
            proposal.accepted_at = now
            proposal.accepted_by_name = signer[:160]
            proposal.accepted_ip = client_ip
            proposal.client_feedback = payload.feedback.strip()
        else:
            proposal.status = ProposalStatus.DECLINED
            proposal.declined_at = now
            proposal.client_feedback = payload.feedback.strip()

        proposal.save()

    # Notify admins only after the atomic transition commits; isolate notification failures
    try:
        if decision == ProposalStatus.ACCEPTED:
            notify_admins(
                category=NotificationCategory.BILLING,
                severity=NotificationSeverity.WARNING,
                title=f"Proposal ACCEPTED: {proposal.title}"[:200],
                body=f"{signer} accepted '{proposal.title}' ({proposal.currency}). Ready to convert into a project.",
                action_url="/billing",
            )
        else:
            notify_admins(
                category=NotificationCategory.BILLING,
                severity=NotificationSeverity.INFO,
                title=f"Proposal declined: {proposal.title}"[:200],
                body=f"{proposal.client_name} declined '{proposal.title}'. Feedback: {proposal.client_feedback or 'none'}",
                action_url="/billing",
            )
    except Exception as exc:  # pragma: no cover
        logger.warning(
            "Failed to dispatch proposal response notification for %s: %s",
            proposal.id,
            exc,
        )

    proposal = (
        Proposal.objects.select_related("organization", "converted_project")
        .prefetch_related("items")
        .get(id=proposal.id)
    )
    return _serialize_public_proposal(proposal)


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
        if project.organization_id != org.id:
            raise HttpError(
                400,
                "Selected project does not belong to the chosen client organization.",
            )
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

    inv: StandaloneInvoice | None = None
    for attempt in range(5):
        inv_num = f"RET-{uuid.uuid4().hex[:10].upper()}"
        try:
            with transaction.atomic():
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
                    paid_at=timezone.now()
                    if status == StandaloneInvoiceStatus.PAID
                    else None,
                )
            break
        except IntegrityError as exc:
            if "invoice_number" not in str(exc).lower():
                raise
            if attempt == 4:
                raise HttpError(
                    409, "Could not allocate a unique invoice number; please retry."
                ) from exc

    assert inv is not None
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
    updates = payload.dict(exclude_unset=True)
    if "status" in updates and updates["status"] not in StandaloneInvoiceStatus.values:
        raise HttpError(400, f"Invalid invoice status '{updates['status']}'.")

    with transaction.atomic():
        inv = get_object_or_404(
            StandaloneInvoice.objects.select_for_update(),
            id=invoice_id,
        )
        update_fields: set[str] = set()
        for field, value in updates.items():
            if field == "amount" and value is not None:
                setattr(inv, field, Decimal(str(value)).quantize(Decimal("0.01")))
                update_fields.add(field)
            elif value is not None or field == "due_date":
                setattr(inv, field, value.strip() if isinstance(value, str) else value)
                update_fields.add(field)
        if (
            "status" in update_fields
            and inv.status == StandaloneInvoiceStatus.PAID
            and inv.paid_at is None
        ):
            inv.paid_at = timezone.now()
            update_fields.add("paid_at")
        if update_fields:
            update_fields.add("updated_at")
            inv.save(update_fields=sorted(update_fields))

    inv = (
        StandaloneInvoice.objects.select_related("organization", "project")
        .get(id=invoice_id)
    )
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
