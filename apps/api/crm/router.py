from uuid import UUID
from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from ninja import Router
from ninja.errors import HttpError

from accounts.models import MagicLinkInvite
from config.auth import admin_auth, enforce_rate_limit
from notifications.dispatcher import notify_admins, send_email_notification
from notifications.email_templates import build_email_content
from notifications.models import NotificationCategory, NotificationSeverity
from projects.models import Project, ProjectStatus
from .models import ClientOrganization, CurrencyChoice, Inquiry, InquiryStatus
from .schemas import (
    ClientOrganizationCreateIn,
    ClientOrganizationOut,
    ClientOrganizationUpdateIn,
    InquiryAdminOut,
    InquiryConvertIn,
    InquiryConvertOut,
    InquiryCreateIn,
    InquiryStatusUpdateIn,
    InquirySubmittedOut,
)

public_crm_router = Router(tags=["Public Inquiries"])
admin_crm_router = Router(tags=["Admin CRM"], auth=admin_auth)


@public_crm_router.post(
    "/inquiries",
    response={201: InquirySubmittedOut},
    operation_id="submitInquiry",
)
def submit_inquiry(request, payload: InquiryCreateIn):
    enforce_rate_limit(request, scope="submit_inquiry", limit=5, window_seconds=60)
    if payload.website_honeypot.strip():
        return 201, InquirySubmittedOut(
            id=UUID(int=0),
            status="RECEIVED",
            message="Thanks for reaching out — I'll review your message shortly.",
        )

    inquiry = Inquiry.objects.create(
        name=payload.name.strip(),
        email=payload.email.strip().lower(),
        phone=payload.phone.strip(),
        company=payload.company.strip(),
        budget_range=payload.budget_range.strip(),
        timeline=payload.timeline.strip(),
        project_summary=payload.project_summary.strip(),
    )
    notify_admins(
        category=NotificationCategory.INQUIRY,
        severity=NotificationSeverity.INFO,
        title=f"New project inquiry from {inquiry.name}",
        body=(
            f"{inquiry.name} ({inquiry.email})"
            f"{f' at {inquiry.company}' if inquiry.company else ''} "
            f"submitted an inquiry ({inquiry.budget_range or 'budget unspecified'})."
        ),
        action_url="/inquiries",
    )
    return 201, InquirySubmittedOut(
        id=inquiry.id,
        status=inquiry.status,
        message="Thanks for reaching out — I'll get back to you within one business day.",
    )


def _unique_slug(model_cls, seed: str, fallback: str) -> str:
    base = slugify(seed)[:150] or fallback
    candidate = base
    suffix = 2
    while model_cls.objects.filter(slug=candidate).exists():
        candidate = f"{base[:140]}-{suffix}"
        suffix += 1
    return candidate


@admin_crm_router.post(
    "/inquiries/{inquiry_id}/convert",
    response={201: InquiryConvertOut},
    operation_id="adminConvertInquiry",
)
def convert_inquiry_to_project(
    request, inquiry_id: UUID, payload: InquiryConvertIn
):
    inquiry = get_object_or_404(Inquiry, id=inquiry_id)
    org_name = (
        payload.organization_name.strip()
        or inquiry.company.strip()
        or inquiry.name.strip()
    )[:160]
    currency = (
        payload.currency
        if payload.currency in CurrencyChoice.values
        else CurrencyChoice.USD
    )

    org = ClientOrganization.objects.filter(name__iexact=org_name).first()
    if org is None:
        org = ClientOrganization.objects.create(
            name=org_name,
            slug=_unique_slug(ClientOrganization, org_name, "client"),
            billing_email=inquiry.email,
            currency=currency,
        )

    project_name = (
        payload.project_name.strip() or f"{org.name} Build"
    )[:180]
    project = Project.objects.create(
        organization=org,
        name=project_name,
        slug=_unique_slug(Project, project_name, "project"),
        summary=inquiry.project_summary,
        status=ProjectStatus.DISCOVERY,
    )

    invite_url: str | None = None
    if payload.send_invite:
        invite, raw_token = MagicLinkInvite.issue_invite(
            email=inquiry.email,
            full_name=inquiry.name,
            organization=org,
            created_by=request.auth,
            ttl_hours=72,
        )
        invite_url = f"{settings.DASHBOARD_PUBLIC_URL}/login?magic={raw_token}"
        plain_body, html_body = build_email_content(
            subject="Your leRhem Client Portal Invitation",
            heading=f"Your workspace for {project.name} is ready",
            body=(
                f"Hi {invite.full_name or invite.email},\n\n"
                f"Your client workspace for '{project.name}' is ready.\n\n"
                f"Sign in to track milestones, review deliverables, and download project files (valid for 72 hours)."
            ),
            cta_label="Open Client Portal",
            cta_url=invite_url,
        )
        send_email_notification(
            to_email=invite.email,
            subject="Your leRhem Client Portal Invitation",
            body=plain_body,
            html_body=html_body,
        )

    inquiry.status = InquiryStatus.CONVERTED
    inquiry.save(update_fields=["status", "updated_at"])

    return 201, InquiryConvertOut(
        inquiry=InquiryAdminOut.from_orm(inquiry),
        organization=ClientOrganizationOut.from_orm(org),
        project_id=project.id,
        project_slug=project.slug,
        project_name=project.name,
        invite_url=invite_url,
    )


@admin_crm_router.get(
    "/inquiries",
    response=list[InquiryAdminOut],
    operation_id="adminListInquiries",
)
def list_inquiries(request):
    return list(Inquiry.objects.all())


@admin_crm_router.patch(
    "/inquiries/{inquiry_id}",
    response=InquiryAdminOut,
    operation_id="adminUpdateInquiryStatus",
)
def update_inquiry_status(request, inquiry_id: UUID, payload: InquiryStatusUpdateIn):
    if payload.status not in InquiryStatus.values:
        raise HttpError(400, f"Invalid status '{payload.status}'.")
    inquiry = get_object_or_404(Inquiry, id=inquiry_id)
    inquiry.status = payload.status
    inquiry.save(update_fields=["status", "updated_at"])
    return inquiry


@admin_crm_router.get(
    "/clients",
    response=list[ClientOrganizationOut],
    operation_id="adminListClients",
)
def list_clients(request):
    return list(ClientOrganization.objects.all())


@admin_crm_router.post(
    "/clients",
    response={201: ClientOrganizationOut},
    operation_id="adminCreateClient",
)
def create_client(request, payload: ClientOrganizationCreateIn):
    if ClientOrganization.objects.filter(slug=payload.slug).exists():
        raise HttpError(400, "A client organization with this slug already exists.")
    org = ClientOrganization.objects.create(
        name=payload.name.strip(),
        slug=payload.slug.strip(),
        website=payload.website.strip(),
        billing_email=payload.billing_email.strip(),
        currency=payload.currency,
        internal_notes=payload.internal_notes,
    )
    return 201, org


@admin_crm_router.patch(
    "/clients/{org_id}",
    response=ClientOrganizationOut,
    operation_id="adminUpdateClient",
)
def update_client(request, org_id: UUID, payload: ClientOrganizationUpdateIn):
    org = get_object_or_404(ClientOrganization, id=org_id)
    updates = payload.dict(exclude_unset=True)
    for non_null_field in (
        "name",
        "website",
        "billing_email",
        "currency",
        "internal_notes",
    ):
        if non_null_field in updates and updates[non_null_field] is None:
            raise HttpError(400, f"Field '{non_null_field}' cannot be null.")
    for field in ("name", "website", "billing_email", "internal_notes"):
        if field in updates:
            updates[field] = updates[field].strip()
    if "name" in updates and len(updates["name"]) < 2:
        raise HttpError(400, "Organization name must be at least 2 characters.")
    if "currency" in updates:
        if updates["currency"] not in CurrencyChoice.values:
            raise HttpError(400, f"Invalid currency '{updates['currency']}'.")
    if not updates:
        return org
    for field, value in updates.items():
        setattr(org, field, value)
    org.save(update_fields=[*updates.keys(), "updated_at"])
    return org


@admin_crm_router.delete(
    "/clients/{org_id}",
    response={204: None},
    operation_id="adminDeleteClient",
)
def delete_client(request, org_id: UUID):
    org = get_object_or_404(ClientOrganization, id=org_id)
    org.delete()
    return 204, None
