from uuid import UUID
from django.shortcuts import get_object_or_404
from ninja import Router
from ninja.errors import HttpError

from config.auth import admin_auth, enforce_rate_limit
from notifications.dispatcher import notify_admins
from notifications.models import NotificationCategory, NotificationSeverity
from .models import ClientOrganization, Inquiry, InquiryStatus
from .schemas import (
    ClientOrganizationCreateIn,
    ClientOrganizationOut,
    InquiryAdminOut,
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
