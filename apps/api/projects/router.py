from decimal import Decimal, InvalidOperation
import json
import logging
import mimetypes
import os
from uuid import UUID, uuid4
import httpx
from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from ninja import File, Form, Router, UploadedFile
from ninja.errors import HttpError

from accounts.models import UserRole
from config.auth import admin_auth, jwt_auth
from config.github import list_github_repositories
from content.models import CaseStudy, ContentStatus, JournalEntry, Testimonial
from content.schemas import PortalTestimonialIn, TestimonialPublicOut
from crm.models import (
    ClientMembership,
    ClientOrganization,
    Inquiry,
    InquiryStatus,
    Proposal,
    ProposalStatus,
    StandaloneInvoice,
    StandaloneInvoiceStatus,
)
from notifications.dispatcher import notify_admins, notify_organization_clients
from notifications.models import Notification, NotificationCategory, NotificationSeverity
from repos.models import AlertSeverity, AlertStatus, EndpointMonitor, SecurityAlert, TrackedRepository
from .billing import create_bachs_checkout_link, verify_bachs_signature

logger = logging.getLogger(__name__)
from .models import (
    InvoiceStatus,
    Milestone,
    MilestoneStatus,
    Project,
    ProjectDocument,
    ProjectStatus,
    Task,
    TaskComment,
    TaskPriority,
    TaskStatus,
)
from .schemas import (
    AdminOverviewOut,
    AdminProjectOut,
    AdminTaskOut,
    GitHubRepoListOut,
    GitHubRepoOut,
    MilestoneCreateIn,
    MilestoneOut,
    MilestoneUpdateIn,
    PortalBillingOut,
    PortalEndpointStatusOut,
    PortalProjectOut,
    PortalProposalOut,
    PortalStandaloneInvoiceOut,
    PortalTaskOut,
    ProjectCreateIn,
    ProjectDocumentOut,
    ProjectUpdateIn,
    TaskCommentCreateIn,
    TaskCommentOut,
    TaskCreateIn,
    TaskUpdateIn,
)

admin_projects_router = Router(tags=["Admin Projects"], auth=admin_auth)
portal_projects_router = Router(tags=["Client Portal"], auth=jwt_auth)
billing_webhook_router = Router(tags=["Webhooks"])


def _serialize_comment(comment: TaskComment) -> TaskCommentOut:
    return TaskCommentOut(
        id=comment.id,
        author_name=comment.author.full_name or comment.author.email,
        author_role=comment.author.role,
        body=comment.body,
        created_at=comment.created_at,
    )


def _compute_progress(milestones: list[Milestone], tasks: list[Task]) -> int:
    if milestones:
        done = sum(1 for m in milestones if m.status == MilestoneStatus.COMPLETED)
        return round((done / len(milestones)) * 100)
    if tasks:
        done = sum(1 for t in tasks if t.status == TaskStatus.DONE)
        return round((done / len(tasks)) * 100)
    return 0


def _serialize_admin_task(task: Task) -> AdminTaskOut:
    return AdminTaskOut(
        id=task.id,
        milestone_id=task.milestone_id,
        title=task.title,
        description=task.description,
        status=task.status,
        priority=task.priority,
        is_client_visible=task.is_client_visible,
        internal_notes=task.internal_notes,
        due_date=task.due_date,
        comments=[_serialize_comment(c) for c in task.comments.all()],
        updated_at=task.updated_at,
    )


def _serialize_portal_task(task: Task) -> PortalTaskOut:
    return PortalTaskOut(
        id=task.id,
        milestone_id=task.milestone_id,
        title=task.title,
        description=task.description,
        status=task.status,
        priority=task.priority,
        due_date=task.due_date,
        comments=[_serialize_comment(c) for c in task.comments.all()],
        updated_at=task.updated_at,
    )


MAX_DOCUMENT_UPLOAD_BYTES = 10 * 1024 * 1024
ALLOWED_DOCUMENT_CONTENT_TYPES = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".zip": "application/zip",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".csv": "text/csv; charset=utf-8",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


def _get_document_storage():
    return storages["private_documents"]


def _serialize_milestone(milestone: Milestone) -> MilestoneOut:
    approved_by_name = ""
    if milestone.client_approved_by_id and milestone.client_approved_by:
        approved_by_name = (
            milestone.client_approved_by.full_name
            or milestone.client_approved_by.email
        )
    return MilestoneOut(
        id=milestone.id,
        title=milestone.title,
        description=milestone.description,
        order=milestone.order,
        status=milestone.status,
        due_date=milestone.due_date,
        completed_at=milestone.completed_at,
        invoice_amount=(
            float(milestone.invoice_amount)
            if milestone.invoice_amount is not None
            else None
        ),
        invoice_status=milestone.invoice_status,
        payment_url=milestone.payment_url,
        client_approved_at=milestone.client_approved_at,
        client_approved_by_name=approved_by_name,
    )


def _serialize_document(doc: ProjectDocument) -> ProjectDocumentOut:
    return ProjectDocumentOut(
        id=doc.id,
        title=doc.title,
        original_filename=doc.original_filename,
        content_type=doc.content_type,
        size_bytes=doc.size_bytes,
        is_client_visible=doc.is_client_visible,
        created_at=doc.created_at,
    )


def _serialize_admin_project(project: Project) -> AdminProjectOut:
    milestones = list(project.milestones.all())
    tasks = list(project.tasks.all())
    documents = list(project.documents.all())
    return AdminProjectOut(
        id=project.id,
        organization_id=project.organization_id,
        organization_name=project.organization.name,
        organization_currency=project.organization.currency,
        name=project.name,
        slug=project.slug,
        summary=project.summary,
        status=project.status,
        repo_full_name=project.repo_full_name,
        staging_url=project.staging_url,
        production_url=project.production_url,
        target_launch_date=project.target_launch_date,
        progress_percent=_compute_progress(milestones, tasks),
        milestones=[_serialize_milestone(m) for m in milestones],
        tasks=[_serialize_admin_task(t) for t in tasks],
        documents=[_serialize_document(d) for d in documents],
        updated_at=project.updated_at,
    )


def _serialize_portal_project(project: Project) -> PortalProjectOut:
    milestones = list(project.milestones.all())
    all_tasks = list(project.tasks.all())
    visible_tasks = [t for t in all_tasks if t.is_client_visible]
    visible_docs = [d for d in project.documents.all() if d.is_client_visible]
    staging_target = (project.staging_url or "").strip().rstrip("/")
    production_target = (project.production_url or "").strip().rstrip("/")
    active_endpoints: list[PortalEndpointStatusOut] = []
    for mon in project.endpoint_monitors.all():
        if not mon.is_active:
            continue
        mon_url_norm = (mon.url or "").strip().rstrip("/")
        if mon.environment == "STAGING" and staging_target and mon_url_norm != staging_target:
            active_endpoints.append(
                PortalEndpointStatusOut(
                    environment=mon.environment,
                    url=staging_target,
                    is_up=None,
                    last_status_code=None,
                    last_latency_ms=None,
                    ssl_days_remaining=None,
                    last_checked_at=None,
                )
            )
            continue
        if (
            mon.environment == "PRODUCTION"
            and production_target
            and mon_url_norm != production_target
        ):
            active_endpoints.append(
                PortalEndpointStatusOut(
                    environment=mon.environment,
                    url=production_target,
                    is_up=None,
                    last_status_code=None,
                    last_latency_ms=None,
                    ssl_days_remaining=None,
                    last_checked_at=None,
                )
            )
            continue
        active_endpoints.append(
            PortalEndpointStatusOut(
                environment=mon.environment,
                url=mon.url,
                is_up=mon.is_up,
                last_status_code=mon.last_status_code,
                last_latency_ms=mon.last_latency_ms,
                ssl_days_remaining=mon.ssl_days_remaining,
                last_checked_at=mon.last_checked_at,
            )
        )
    return PortalProjectOut(
        id=project.id,
        organization_name=project.organization.name,
        organization_currency=project.organization.currency,
        name=project.name,
        slug=project.slug,
        summary=project.summary,
        status=project.status,
        staging_url=project.staging_url,
        production_url=project.production_url,
        target_launch_date=project.target_launch_date,
        progress_percent=_compute_progress(milestones, visible_tasks or all_tasks),
        milestones=[_serialize_milestone(m) for m in milestones],
        visible_tasks=[_serialize_portal_task(t) for t in visible_tasks],
        documents=[_serialize_document(d) for d in visible_docs],
        endpoints=active_endpoints,
        updated_at=project.updated_at,
    )


def _project_queryset():
    return Project.objects.select_related("organization").prefetch_related(
        "milestones__client_approved_by",
        "tasks__comments__author",
        "documents",
        "endpoint_monitors",
    )


@admin_projects_router.get(
    "/overview",
    response=AdminOverviewOut,
    operation_id="adminGetOverview",
)
def get_admin_overview(request):
    today = timezone.localdate()
    milestone_outstanding = Milestone.objects.filter(
        invoice_status=InvoiceStatus.SENT
    ).count()
    standalone_outstanding = StandaloneInvoice.objects.filter(
        status=StandaloneInvoiceStatus.SENT
    ).count()
    milestone_paid = Milestone.objects.filter(
        invoice_status=InvoiceStatus.PAID
    ).count()
    standalone_paid = StandaloneInvoice.objects.filter(
        status=StandaloneInvoiceStatus.PAID
    ).count()

    return AdminOverviewOut(
        active_projects=Project.objects.filter(
            status__in=[ProjectStatus.DISCOVERY, ProjectStatus.ACTIVE, ProjectStatus.REVIEW]
        ).count(),
        total_clients=ClientOrganization.objects.count(),
        new_inquiries=Inquiry.objects.filter(status=InquiryStatus.NEW).count(),
        published_case_studies=CaseStudy.objects.filter(status=ContentStatus.PUBLISHED).count(),
        published_journal_entries=JournalEntry.objects.filter(
            status=ContentStatus.PUBLISHED
        ).count(),
        unread_notifications=Notification.objects.filter(
            recipient=request.auth,
            is_read=False,
        ).count(),
        outstanding_invoices_count=milestone_outstanding + standalone_outstanding,
        paid_invoices_count=milestone_paid + standalone_paid,
        open_security_alerts=SecurityAlert.objects.filter(
            status=AlertStatus.OPEN
        ).count(),
        critical_security_alerts=SecurityAlert.objects.filter(
            status=AlertStatus.OPEN,
            severity__in=[AlertSeverity.CRITICAL, AlertSeverity.HIGH],
        ).count(),
        down_monitors=EndpointMonitor.objects.filter(
            is_active=True,
            is_up=False,
        ).count(),
        tracked_repos=TrackedRepository.objects.filter(is_monitored=True).count(),
        pending_proposals=Proposal.objects.filter(
            status=ProposalStatus.SENT
        ).count(),
        open_tasks=Task.objects.exclude(status=TaskStatus.DONE).count(),
        overdue_tasks=Task.objects.exclude(status=TaskStatus.DONE)
        .filter(due_date__lt=today)
        .count(),
    )


@admin_projects_router.get(
    "/projects",
    response=list[AdminProjectOut],
    operation_id="adminListProjects",
)
def admin_list_projects(request):
    return [_serialize_admin_project(p) for p in _project_queryset()]


@admin_projects_router.get(
    "/github/repos",
    response=GitHubRepoListOut,
    operation_id="adminListGithubRepos",
)
def admin_list_github_repos(request, include_forks: bool = False):
    authenticated, username, repos = list_github_repositories(
        include_forks=include_forks,
    )
    imported_repo_urls = {
        url.rstrip("/").lower()
        for url in CaseStudy.objects.exclude(repo_url="").values_list(
            "repo_url", flat=True
        )
    }
    imported_slugs = set(CaseStudy.objects.values_list("slug", flat=True))

    linked_counts: dict[str, int] = {}
    for repo_name in Project.objects.exclude(repo_full_name="").values_list(
        "repo_full_name", flat=True
    ):
        key = repo_name.strip().lower()
        linked_counts[key] = linked_counts.get(key, 0) + 1

    items = [
        GitHubRepoOut(
            id=repo["id"],
            name=repo["name"],
            full_name=repo["full_name"],
            description=repo["description"],
            html_url=repo["html_url"],
            homepage=repo["homepage"],
            language=repo["language"],
            topics=repo["topics"],
            private=repo["private"],
            archived=repo["archived"],
            stargazers_count=repo["stargazers_count"],
            default_branch=repo["default_branch"],
            pushed_at=repo["pushed_at"],
            already_imported_as_case_study=(
                repo["html_url"].rstrip("/").lower() in imported_repo_urls
                or (slugify(repo["name"]) in imported_slugs)
            ),
            linked_client_project_count=linked_counts.get(
                repo["full_name"].lower(), 0
            ),
        )
        for repo in repos
    ]
    return GitHubRepoListOut(
        authenticated=authenticated,
        username=username,
        repos=items,
    )


@admin_projects_router.post(
    "/projects",
    response={201: AdminProjectOut},
    operation_id="adminCreateProject",
)
def admin_create_project(request, payload: ProjectCreateIn):
    if Project.objects.filter(slug=payload.slug).exists():
        raise HttpError(400, "A project with this slug already exists.")
    if payload.status not in ProjectStatus.values:
        raise HttpError(400, f"Invalid project status '{payload.status}'.")
    org = get_object_or_404(ClientOrganization, id=payload.organization_id)
    project = Project.objects.create(
        organization=org,
        name=payload.name.strip(),
        slug=payload.slug.strip(),
        summary=payload.summary,
        status=payload.status,
        repo_full_name=payload.repo_full_name.strip(),
        staging_url=payload.staging_url.strip(),
        production_url=payload.production_url.strip(),
        target_launch_date=payload.target_launch_date,
    )
    return 201, _serialize_admin_project(_project_queryset().get(id=project.id))


@admin_projects_router.patch(
    "/projects/{project_id}",
    response=AdminProjectOut,
    operation_id="adminUpdateProject",
)
def admin_update_project(request, project_id: UUID, payload: ProjectUpdateIn):
    project = get_object_or_404(Project, id=project_id)
    updates = payload.dict(exclude_unset=True)
    if "status" in updates and updates["status"] not in ProjectStatus.values:
        raise HttpError(400, f"Invalid project status '{updates['status']}'.")
    for str_field in ("name", "repo_full_name", "staging_url", "production_url"):
        if str_field in updates and isinstance(updates[str_field], str):
            updates[str_field] = updates[str_field].strip()
    for field, value in updates.items():
        setattr(project, field, value)
    project.save()
    return _serialize_admin_project(_project_queryset().get(id=project.id))


@admin_projects_router.delete(
    "/projects/{project_id}",
    response={204: None},
    operation_id="adminDeleteProject",
)
def admin_delete_project(request, project_id: UUID):
    project = get_object_or_404(Project, id=project_id)
    project.delete()
    return 204, None


@admin_projects_router.post(
    "/projects/{project_id}/milestones",
    response={201: MilestoneOut},
    operation_id="adminCreateMilestone",
)
def admin_create_milestone(request, project_id: UUID, payload: MilestoneCreateIn):
    project = get_object_or_404(Project, id=project_id)
    if payload.status not in MilestoneStatus.values:
        raise HttpError(400, f"Invalid milestone status '{payload.status}'.")
    if payload.invoice_status not in InvoiceStatus.values:
        raise HttpError(400, f"Invalid invoice status '{payload.invoice_status}'.")
    milestone = Milestone.objects.create(
        project=project,
        title=payload.title.strip(),
        description=payload.description,
        order=payload.order,
        status=payload.status,
        due_date=payload.due_date,
        completed_at=timezone.now() if payload.status == MilestoneStatus.COMPLETED else None,
        invoice_amount=(
            Decimal(str(payload.invoice_amount))
            if payload.invoice_amount is not None
            else None
        ),
        invoice_status=payload.invoice_status,
        payment_url=payload.payment_url.strip(),
    )
    return 201, _serialize_milestone(milestone)


@admin_projects_router.patch(
    "/milestones/{milestone_id}",
    response=MilestoneOut,
    operation_id="adminUpdateMilestone",
)
def admin_update_milestone(request, milestone_id: UUID, payload: MilestoneUpdateIn):
    milestone = get_object_or_404(
        Milestone.objects.select_related("project__organization", "client_approved_by"),
        id=milestone_id,
    )
    was_completed = milestone.status == MilestoneStatus.COMPLETED
    previous_amount = milestone.invoice_amount
    previous_payment_url = milestone.payment_url
    updates = payload.dict(exclude_unset=True)
    if "status" in updates:
        if updates["status"] not in MilestoneStatus.values:
            raise HttpError(400, f"Invalid milestone status '{updates['status']}'.")
        if updates["status"] == MilestoneStatus.COMPLETED and not milestone.completed_at:
            milestone.completed_at = timezone.now()
        elif updates["status"] != MilestoneStatus.COMPLETED:
            milestone.completed_at = None
    if "invoice_status" in updates:
        if updates["invoice_status"] not in InvoiceStatus.values:
            raise HttpError(
                400, f"Invalid invoice status '{updates['invoice_status']}'."
            )
    if "title" in updates and isinstance(updates["title"], str):
        updates["title"] = updates["title"].strip()
    if "payment_url" in updates and isinstance(updates["payment_url"], str):
        updates["payment_url"] = updates["payment_url"].strip()
    if "invoice_amount" in updates:
        raw_amt = updates["invoice_amount"]
        updates["invoice_amount"] = (
            Decimal(str(raw_amt)) if raw_amt is not None else None
        )
        prev_norm = (
            previous_amount.quantize(Decimal("0.01"))
            if previous_amount is not None
            else None
        )
        next_norm = (
            updates["invoice_amount"].quantize(Decimal("0.01"))
            if updates["invoice_amount"] is not None
            else None
        )
        if prev_norm != next_norm:
            submitted_url = updates.get("payment_url")
            if submitted_url is None or submitted_url == previous_payment_url:
                updates["payment_url"] = ""
    for field, value in updates.items():
        setattr(milestone, field, value)
    milestone.save()

    if not was_completed and milestone.status == MilestoneStatus.COMPLETED:
        notify_organization_clients(
            organization=milestone.project.organization,
            category=NotificationCategory.PROJECT_UPDATE,
            severity=NotificationSeverity.INFO,
            title=f"Milestone completed: {milestone.title}",
            email_subject=f"[{milestone.project.name}] Milestone completed: {milestone.title}",
            body=(
                f"Hello {milestone.project.organization.name},\n\n"
                f"The milestone '{milestone.title}' for {milestone.project.name} "
                f"has been marked completed and is ready for your review."
            ),
            action_url="/portal",
            cta_label="Review & Approve in Portal",
            cta_url=f"{settings.DASHBOARD_PUBLIC_URL}/portal",
        )
    return _serialize_milestone(milestone)


@admin_projects_router.delete(
    "/milestones/{milestone_id}",
    response={204: None},
    operation_id="adminDeleteMilestone",
)
def admin_delete_milestone(request, milestone_id: UUID):
    milestone = get_object_or_404(Milestone, id=milestone_id)
    milestone.delete()
    return 204, None


@admin_projects_router.post(
    "/milestones/{milestone_id}/checkout",
    response=MilestoneOut,
    operation_id="adminCreateMilestoneCheckout",
)
def admin_create_milestone_checkout(request, milestone_id: UUID):
    milestone = get_object_or_404(
        Milestone.objects.select_related("project__organization", "client_approved_by"),
        id=milestone_id,
    )
    try:
        checkout_url = create_bachs_checkout_link(milestone)
    except ValueError as exc:
        raise HttpError(400, str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HttpError(502, "Could not reach Bachs.io API.") from exc

    milestone.payment_url = checkout_url
    milestone.save(update_fields=["payment_url"])
    Milestone.objects.filter(
        id=milestone.id,
        invoice_status__in=[InvoiceStatus.NONE, InvoiceStatus.DRAFT],
    ).update(invoice_status=InvoiceStatus.SENT)
    milestone = Milestone.objects.select_related(
        "project__organization", "client_approved_by"
    ).get(id=milestone.id)
    amount_label = (
        f" ({milestone.project.organization.currency} {milestone.invoice_amount:.2f})"
        if milestone.invoice_amount is not None
        else ""
    )
    notify_organization_clients(
        organization=milestone.project.organization,
        category=NotificationCategory.BILLING,
        severity=NotificationSeverity.INFO,
        title=f"Invoice ready: {milestone.title}",
        email_subject=f"[{milestone.project.name}] Invoice ready: {milestone.title}",
        body=(
            f"Hello {milestone.project.organization.name},\n\n"
            f"A payment link for milestone '{milestone.title}'{amount_label} on {milestone.project.name} is ready."
        ),
        action_url=f"/invoices/{milestone.project.slug}/{milestone.id}",
        cta_label="Pay Invoice",
        cta_url=checkout_url,
    )
    return _serialize_milestone(milestone)


@admin_projects_router.post(
    "/projects/{project_id}/tasks",
    response={201: AdminTaskOut},
    operation_id="adminCreateTask",
)
def admin_create_task(request, project_id: UUID, payload: TaskCreateIn):
    project = get_object_or_404(Project, id=project_id)
    if payload.status not in TaskStatus.values:
        raise HttpError(400, f"Invalid task status '{payload.status}'.")
    if payload.priority not in TaskPriority.values:
        raise HttpError(400, f"Invalid task priority '{payload.priority}'.")
    milestone = None
    if payload.milestone_id:
        milestone = get_object_or_404(Milestone, id=payload.milestone_id, project=project)
    task = Task.objects.create(
        project=project,
        milestone=milestone,
        title=payload.title.strip(),
        description=payload.description,
        status=payload.status,
        priority=payload.priority,
        is_client_visible=payload.is_client_visible,
        internal_notes=payload.internal_notes,
        due_date=payload.due_date,
    )
    task = Task.objects.prefetch_related("comments__author").get(id=task.id)
    return 201, _serialize_admin_task(task)


def _portal_projects_for_user(user):
    qs = _project_queryset()
    if user.role == UserRole.ADMIN or user.is_superuser:
        return qs
    org_ids = ClientMembership.objects.filter(user=user).values_list(
        "organization_id", flat=True
    )
    return qs.filter(organization_id__in=org_ids)


@portal_projects_router.get(
    "/projects",
    response=list[PortalProjectOut],
    operation_id="portalListProjects",
)
def portal_list_projects(request):
    return [_serialize_portal_project(p) for p in _portal_projects_for_user(request.auth)]


@portal_projects_router.get(
    "/billing",
    response=PortalBillingOut,
    operation_id="portalGetBilling",
)
def portal_get_billing(request):
    user = request.auth
    proposals_qs = Proposal.objects.prefetch_related("items").exclude(
        status=ProposalStatus.DRAFT
    )
    invoices_qs = (
        StandaloneInvoice.objects.select_related("organization", "project")
        .exclude(status=StandaloneInvoiceStatus.DRAFT)
    )
    if user.role != UserRole.ADMIN and not user.is_superuser:
        org_ids = list(
            ClientMembership.objects.filter(user=user).values_list(
                "organization_id", flat=True
            )
        )
        proposals_qs = proposals_qs.filter(organization_id__in=org_ids)
        invoices_qs = invoices_qs.filter(organization_id__in=org_ids)

    proposals_out = [
        PortalProposalOut(
            id=prop.id,
            public_token=prop.public_token,
            title=prop.title,
            summary=prop.summary,
            currency=prop.currency,
            total_amount=float(
                sum((item.amount for item in prop.items.all()), Decimal("0.00"))
            ),
            status=prop.status,
            valid_until=prop.valid_until,
            sent_at=prop.sent_at,
            accepted_at=prop.accepted_at,
            declined_at=prop.declined_at,
            updated_at=prop.updated_at,
        )
        for prop in proposals_qs
    ]
    invoices_out = [
        PortalStandaloneInvoiceOut(
            id=inv.id,
            invoice_number=inv.invoice_number,
            organization_name=inv.organization.name,
            project_name=inv.project.name if inv.project_id and inv.project else "",
            title=inv.title,
            description=inv.description,
            amount=float(inv.amount),
            currency=inv.currency,
            status=inv.status,
            due_date=inv.due_date,
            payment_url=inv.payment_url,
            paid_at=inv.paid_at,
            created_at=inv.created_at,
        )
        for inv in invoices_qs
    ]
    return PortalBillingOut(
        proposals=proposals_out,
        standalone_invoices=invoices_out,
    )


@portal_projects_router.get(
    "/projects/{slug}",
    response=PortalProjectOut,
    operation_id="portalGetProject",
)
def portal_get_project(request, slug: str):
    project = _portal_projects_for_user(request.auth).filter(slug=slug).first()
    if not project:
        raise HttpError(404, "Project not found.")
    return _serialize_portal_project(project)


@portal_projects_router.post(
    "/tasks/{task_id}/comments",
    response={201: TaskCommentOut},
    operation_id="portalCreateTaskComment",
)
def portal_create_task_comment(
    request,
    task_id: UUID,
    payload: TaskCommentCreateIn,
):
    task = get_object_or_404(Task.objects.select_related("project"), id=task_id)
    user = request.auth
    if user.role != UserRole.ADMIN and not user.is_superuser:
        has_access = (
            task.is_client_visible
            and task.project_id is not None
            and task.project is not None
            and ClientMembership.objects.filter(
                user=user,
                organization_id=task.project.organization_id,
            ).exists()
        )
        if not has_access:
            raise HttpError(404, "Task not found.")

    comment = TaskComment.objects.create(
        task=task,
        author=user,
        body=payload.body.strip(),
    )
    if user.role == UserRole.CLIENT:
        notify_admins(
            category=NotificationCategory.PROJECT_UPDATE,
            severity=NotificationSeverity.INFO,
            title=f"Client comment on '{task.title}'",
            body=f"{user.full_name or user.email}: {comment.body[:180]}",
            action_url="/projects",
        )
    elif task.is_client_visible and task.project_id is not None and task.project is not None:
        notify_organization_clients(
            organization=task.project.organization,
            category=NotificationCategory.PROJECT_UPDATE,
            severity=NotificationSeverity.INFO,
            title=f"New reply on '{task.title}'",
            email_subject=f"[{task.project.name}] New comment on '{task.title}'",
            body=(
                f"{user.full_name or user.email} replied on deliverable '{task.title}':\n\n"
                f"{comment.body}"
            ),
            action_url="/portal",
            cta_label="View in Client Portal",
            cta_url=f"{settings.DASHBOARD_PUBLIC_URL}/portal",
        )
    return 201, _serialize_comment(comment)


@admin_projects_router.post(
    "/projects/{project_id}/documents",
    response={201: ProjectDocumentOut},
    operation_id="adminUploadProjectDocument",
)
def admin_upload_project_document(
    request,
    project_id: UUID,
    file: UploadedFile = File(...),
    title: str = Form(""),
    is_client_visible: bool = Form(True),
):
    project = get_object_or_404(Project, id=project_id)
    if file.size is not None and file.size > MAX_DOCUMENT_UPLOAD_BYTES:
        raise HttpError(400, "File must be 10 MB or smaller.")

    orig_name = os.path.basename(file.name or "document")[:220]
    ext = os.path.splitext(orig_name)[1].lower()
    canonical_content_type = ALLOWED_DOCUMENT_CONTENT_TYPES.get(ext)
    if not canonical_content_type:
        raise HttpError(
            400,
            "Unsupported file type. Allowed: PDF, PNG, JPG, WEBP, ZIP, TXT, MD, CSV, DOCX, XLSX.",
        )

    raw_bytes = file.read()
    if not raw_bytes:
        raise HttpError(400, "Uploaded file is empty.")
    if len(raw_bytes) > MAX_DOCUMENT_UPLOAD_BYTES:
        raise HttpError(400, "File must be 10 MB or smaller.")

    doc_storage = _get_document_storage()
    target_path = f"projects/{project.id}/{uuid4().hex}{ext}"
    try:
        saved_path = doc_storage.save(target_path, ContentFile(raw_bytes))
    except (BotoCoreError, ClientError, OSError) as exc:
        logger.warning(
            "Project document upload failed (%s): %s",
            type(exc).__name__,
            exc,
        )
        raise HttpError(
            502,
            "Could not upload document to storage.",
        ) from exc

    doc = ProjectDocument.objects.create(
        project=project,
        uploaded_by=request.auth,
        title=(title.strip() or orig_name)[:200],
        file_path=saved_path,
        original_filename=orig_name,
        content_type=canonical_content_type[:120],
        size_bytes=len(raw_bytes),
        is_client_visible=is_client_visible,
    )
    return 201, _serialize_document(doc)


@admin_projects_router.delete(
    "/documents/{document_id}",
    response={204: None},
    operation_id="adminDeleteProjectDocument",
)
def admin_delete_project_document(request, document_id: UUID):
    doc = get_object_or_404(ProjectDocument, id=document_id)
    if doc.file_path:
        doc_storage = _get_document_storage()
        try:
            doc_storage.delete(doc.file_path)
        except FileNotFoundError:
            pass
        except ClientError as exc:
            error_code = str(exc.response.get("Error", {}).get("Code", ""))
            if error_code not in {"NoSuchKey", "404", "NotFound"}:
                raise HttpError(
                    502,
                    "Could not delete document from storage. Please retry.",
                ) from exc
        except (BotoCoreError, OSError) as exc:
            raise HttpError(
                502,
                "Could not delete document from storage. Please retry.",
            ) from exc
    doc.delete()
    return 204, None


@portal_projects_router.get(
    "/documents/{document_id}/download",
    include_in_schema=False,
)
def portal_download_project_document(request, document_id: UUID):
    doc = get_object_or_404(
        ProjectDocument.objects.select_related("project"),
        id=document_id,
    )
    user = request.auth
    if user.role != UserRole.ADMIN and not user.is_superuser:
        has_access = (
            doc.is_client_visible
            and ClientMembership.objects.filter(
                user=user,
                organization_id=doc.project.organization_id,
            ).exists()
        )
        if not has_access:
            raise HttpError(404, "Document not found.")

    doc_storage = _get_document_storage()
    try:
        with doc_storage.open(doc.file_path, "rb") as fh:
            data = fh.read()
    except (FileNotFoundError, ClientError, BotoCoreError, OSError) as exc:
        raise HttpError(404, "Document file not found in storage.") from exc

    ext = os.path.splitext(doc.original_filename or "")[1].lower()
    safe_content_type = ALLOWED_DOCUMENT_CONTENT_TYPES.get(
        ext, "application/octet-stream"
    )
    safe_name = (
        os.path.basename(doc.original_filename)
        .replace('"', "'")
        .replace("\r", "")
        .replace("\n", "")
        .strip()
        or "document"
    )
    response = HttpResponse(data, content_type=safe_content_type)
    response["Content-Disposition"] = f'attachment; filename="{safe_name}"'
    response["X-Content-Type-Options"] = "nosniff"
    response["Content-Security-Policy"] = "default-src 'none'; sandbox"
    response["Cache-Control"] = "private, no-store"
    return response


@portal_projects_router.post(
    "/milestones/{milestone_id}/approve",
    response=MilestoneOut,
    operation_id="portalApproveMilestone",
)
def portal_approve_milestone(request, milestone_id: UUID):
    milestone = get_object_or_404(
        Milestone.objects.select_related("project__organization", "client_approved_by"),
        id=milestone_id,
    )
    user = request.auth
    if user.role != UserRole.ADMIN and not user.is_superuser:
        has_access = ClientMembership.objects.filter(
            user=user,
            organization_id=milestone.project.organization_id,
        ).exists()
        if not has_access:
            raise HttpError(404, "Milestone not found.")

    updated_rows = Milestone.objects.filter(
        id=milestone.id,
        client_approved_at__isnull=True,
    ).update(
        client_approved_at=timezone.now(),
        client_approved_by=user,
    )
    milestone = Milestone.objects.select_related(
        "project__organization", "client_approved_by"
    ).get(id=milestone.id)
    if updated_rows == 1:
        notify_admins(
            category=NotificationCategory.PROJECT_UPDATE,
            severity=NotificationSeverity.INFO,
            title=f"Milestone approved: {milestone.title}",
            body=(
                f"{user.full_name or user.email} signed off on milestone "
                f"'{milestone.title}' for {milestone.project.name}."
            ),
            action_url="/projects",
        )
    return _serialize_milestone(milestone)


@portal_projects_router.post(
    "/projects/{slug}/testimonial",
    response={201: TestimonialPublicOut},
    operation_id="portalSubmitTestimonial",
)
def portal_submit_testimonial(
    request, slug: str, payload: PortalTestimonialIn
):
    project = get_object_or_404(
        Project.objects.select_related("organization"),
        slug=slug,
    )
    user = request.auth
    if user.role != UserRole.ADMIN and not user.is_superuser:
        has_access = ClientMembership.objects.filter(
            user=user,
            organization_id=project.organization_id,
        ).exists()
        if not has_access:
            raise HttpError(404, "Project not found.")

    if project.status != ProjectStatus.COMPLETED:
        raise HttpError(
            400,
            "Testimonials can be submitted once the project is marked completed.",
        )

    quote = payload.quote.strip()
    if len(quote) < 10:
        raise HttpError(400, "Please share at least 10 characters in your testimonial.")

    item = Testimonial.objects.create(
        author_name=(user.full_name or user.email)[:120],
        author_role=payload.author_role.strip()[:120],
        company=project.organization.name[:160],
        quote=quote,
        project=project,
        status=ContentStatus.DRAFT,
    )
    notify_admins(
        category=NotificationCategory.PROJECT_UPDATE,
        severity=NotificationSeverity.INFO,
        title=f"New client testimonial for {project.name}",
        body=(
            f"{item.author_name} ({project.organization.name}) submitted a draft "
            f"testimonial for review."
        ),
        action_url="/content?tab=testimonials",
    )
    return 201, TestimonialPublicOut(
        id=item.id,
        author_name=item.author_name,
        author_role=item.author_role,
        company=item.company,
        quote=item.quote,
        project_name=project.name,
        featured_order=item.featured_order,
    )


@billing_webhook_router.post(
    "/bachs",
    include_in_schema=False,
)
def bachs_webhook(request):
    if not getattr(settings, "BACHS_WEBHOOK_SECRET", "").strip():
        raise HttpError(503, "Bachs webhook secret is not configured.")

    raw_body = request.body or b""
    sig_v2 = request.headers.get("X-Bachs-Signature-V2") or ""
    sig_v1 = (
        request.headers.get("X-Bachs-Signature")
        or request.headers.get("X-Webhook-Signature")
        or ""
    )
    timestamp_hdr = request.headers.get("X-Bachs-Timestamp") or ""
    if sig_v2:
        signature_ok = verify_bachs_signature(raw_body, sig_v2)
    else:
        signature_ok = verify_bachs_signature(
            raw_body, sig_v1, timestamp_header=timestamp_hdr
        )
    if not signature_ok:
        raise HttpError(401, "Invalid webhook signature.")

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise HttpError(400, "Invalid JSON payload.") from exc

    if not isinstance(payload, dict):
        return {"received": True, "updated": False}

    event = str(payload.get("event") or payload.get("type") or "").strip().lower()
    data_obj = payload.get("data") if isinstance(payload.get("data"), dict) else {}
    top_meta = payload.get("metadata") if isinstance(payload.get("metadata"), dict) else {}
    data_meta = (
        data_obj.get("metadata") if isinstance(data_obj.get("metadata"), dict) else {}
    )
    milestone_ref = (
        payload.get("reference")
        or top_meta.get("milestone_id")
        or data_meta.get("milestone_id")
        or data_obj.get("reference")
        or ""
    )

    paid_events = {
        "payment.succeeded",
        "checkout.completed",
        "collection.succeeded",
        "invoice.paid",
        "charge.succeeded",
    }
    if event not in paid_events or not milestone_ref:
        return {"received": True, "updated": False}

    try:
        milestone_uuid = UUID(str(milestone_ref))
    except ValueError:
        return {"received": True, "updated": False}

    milestone = (
        Milestone.objects.select_related("project__organization")
        .filter(id=milestone_uuid)
        .first()
    )
    if milestone is None or milestone.invoice_amount is None:
        return {"received": True, "updated": False}

    data_pricing = (
        data_obj.get("pricing") if isinstance(data_obj.get("pricing"), dict) else {}
    )
    top_pricing = (
        payload.get("pricing") if isinstance(payload.get("pricing"), dict) else {}
    )
    raw_amount = (
        data_obj.get("amount")
        or data_pricing.get("amount")
        or payload.get("amount")
        or top_pricing.get("amount")
    )
    raw_currency = (
        data_obj.get("currency")
        or data_pricing.get("currency")
        or payload.get("currency")
        or top_pricing.get("currency")
    )
    if raw_amount is None or not raw_currency:
        return {"received": True, "updated": False}

    try:
        paid_amount = Decimal(str(raw_amount)).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError):
        return {"received": True, "updated": False}

    expected_amount = milestone.invoice_amount.quantize(Decimal("0.01"))
    expected_currency = (milestone.project.organization.currency or "USD").strip().upper()
    if (
        paid_amount != expected_amount
        or str(raw_currency).strip().upper() != expected_currency
    ):
        return {"received": True, "updated": False}

    updated_rows = (
        Milestone.objects.filter(
            id=milestone.id,
            invoice_amount=milestone.invoice_amount,
        )
        .exclude(invoice_status=InvoiceStatus.PAID)
        .update(invoice_status=InvoiceStatus.PAID)
    )
    if updated_rows == 0:
        return {"received": True, "updated": False}

    notify_admins(
        category=NotificationCategory.BILLING,
        severity=NotificationSeverity.INFO,
        title=f"Invoice paid: {milestone.title}",
        body=(
            f"Bachs.io confirmed payment for milestone '{milestone.title}' on "
            f"{milestone.project.name} ({milestone.project.organization.name})."
        ),
        action_url="/projects",
    )
    return {"received": True, "updated": True}
