import math
from uuid import UUID
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router
from ninja.errors import HttpError

from config.auth import admin_auth
from projects.models import Project
from .models import CaseStudy, ContentStatus, JournalEntry, SiteSettings
from .schemas import (
    CaseStudyAdminOut,
    CaseStudyPatchIn,
    CaseStudyPublicOut,
    CaseStudyWriteIn,
    JournalEntryAdminOut,
    JournalEntryPatchIn,
    JournalEntryPublicOut,
    JournalEntryWriteIn,
    SiteSettingsOut,
    SiteSettingsUpdateIn,
)
from .services import trigger_web_revalidation

public_content_router = Router(tags=["Public Content"])
admin_content_router = Router(tags=["Admin Content"], auth=admin_auth)


def _estimate_reading_minutes(markdown_text: str) -> int:
    words = len(markdown_text.split())
    return max(1, math.ceil(words / 220))


@public_content_router.get(
    "/site-settings",
    response=SiteSettingsOut,
    operation_id="getPublicSiteSettings",
)
def get_public_site_settings(request):
    return SiteSettings.load()


@admin_content_router.get(
    "/site-settings",
    response=SiteSettingsOut,
    operation_id="adminGetSiteSettings",
)
def admin_get_site_settings(request):
    return SiteSettings.load()


@admin_content_router.put(
    "/site-settings",
    response=SiteSettingsOut,
    operation_id="adminUpdateSiteSettings",
)
def admin_update_site_settings(request, payload: SiteSettingsUpdateIn):
    settings_obj = SiteSettings.load()
    email = payload.contact_email.strip().lower()
    if email and "@" not in email:
        raise HttpError(400, "Please provide a valid contact email address.")
    settings_obj.contact_email = email
    settings_obj.whatsapp_number = payload.whatsapp_number.strip()
    settings_obj.location = payload.location.strip()
    settings_obj.prefer_whatsapp_on_contact = payload.prefer_whatsapp_on_contact
    settings_obj.save()
    trigger_web_revalidation(["site-settings"])
    return settings_obj


@public_content_router.get(
    "/case-studies",
    response=list[CaseStudyPublicOut],
    operation_id="listPublishedCaseStudies",
)
def list_published_case_studies(request):
    return list(CaseStudy.objects.filter(status=ContentStatus.PUBLISHED))


@public_content_router.get(
    "/case-studies/{slug}",
    response=CaseStudyPublicOut,
    operation_id="getPublishedCaseStudy",
)
def get_published_case_study(request, slug: str):
    return get_object_or_404(
        CaseStudy,
        slug=slug,
        status=ContentStatus.PUBLISHED,
    )


@public_content_router.get(
    "/journal",
    response=list[JournalEntryPublicOut],
    operation_id="listPublishedJournalEntries",
)
def list_published_journal_entries(request):
    return list(JournalEntry.objects.filter(status=ContentStatus.PUBLISHED))


@public_content_router.get(
    "/journal/{slug}",
    response=JournalEntryPublicOut,
    operation_id="getPublishedJournalEntry",
)
def get_published_journal_entry(request, slug: str):
    return get_object_or_404(
        JournalEntry,
        slug=slug,
        status=ContentStatus.PUBLISHED,
    )


@admin_content_router.get(
    "/case-studies",
    response=list[CaseStudyAdminOut],
    operation_id="adminListCaseStudies",
)
def admin_list_case_studies(request):
    return list(CaseStudy.objects.all())


@admin_content_router.post(
    "/case-studies",
    response={201: CaseStudyAdminOut},
    operation_id="adminCreateCaseStudy",
)
def admin_create_case_study(request, payload: CaseStudyWriteIn):
    if CaseStudy.objects.filter(slug=payload.slug).exists():
        raise HttpError(400, "A case study with this slug already exists.")
    if payload.status not in ContentStatus.values:
        raise HttpError(400, f"Invalid status '{payload.status}'.")
    linked_project = (
        get_object_or_404(Project, id=payload.linked_project_id)
        if payload.linked_project_id
        else None
    )
    case_study = CaseStudy.objects.create(
        slug=payload.slug.strip(),
        title=payload.title.strip(),
        category=payload.category.strip(),
        summary=payload.summary.strip(),
        body_markdown=payload.body_markdown,
        cover_image_url=payload.cover_image_url.strip(),
        cover_image_alt=payload.cover_image_alt.strip(),
        live_url=payload.live_url.strip(),
        repo_url=payload.repo_url.strip(),
        tech_stack=payload.tech_stack,
        featured_order=payload.featured_order,
        status=payload.status,
        published_at=timezone.now() if payload.status == ContentStatus.PUBLISHED else None,
        linked_project=linked_project,
    )
    trigger_web_revalidation(["case-studies", f"case-study:{case_study.slug}"])
    return 201, case_study


@admin_content_router.patch(
    "/case-studies/{case_study_id}",
    response=CaseStudyAdminOut,
    operation_id="adminUpdateCaseStudy",
)
def admin_update_case_study(request, case_study_id: UUID, payload: CaseStudyPatchIn):
    case_study = get_object_or_404(CaseStudy, id=case_study_id)
    updates = payload.dict(exclude_unset=True)
    if "status" in updates:
        if updates["status"] not in ContentStatus.values:
            raise HttpError(400, f"Invalid status '{updates['status']}'.")
        if updates["status"] == ContentStatus.PUBLISHED and not case_study.published_at:
            case_study.published_at = timezone.now()
    if "linked_project_id" in updates:
        pid = updates.pop("linked_project_id")
        case_study.linked_project = get_object_or_404(Project, id=pid) if pid else None
    for field, value in updates.items():
        setattr(case_study, field, value)
    case_study.save()
    trigger_web_revalidation(["case-studies", f"case-study:{case_study.slug}"])
    return case_study


@admin_content_router.delete(
    "/case-studies/{case_study_id}",
    response={204: None},
    operation_id="adminDeleteCaseStudy",
)
def admin_delete_case_study(request, case_study_id: UUID):
    case_study = get_object_or_404(CaseStudy, id=case_study_id)
    slug = case_study.slug
    case_study.delete()
    trigger_web_revalidation(["case-studies", f"case-study:{slug}"])
    return 204, None


@admin_content_router.get(
    "/journal",
    response=list[JournalEntryAdminOut],
    operation_id="adminListJournalEntries",
)
def admin_list_journal_entries(request):
    return list(JournalEntry.objects.all())


@admin_content_router.post(
    "/journal",
    response={201: JournalEntryAdminOut},
    operation_id="adminCreateJournalEntry",
)
def admin_create_journal_entry(request, payload: JournalEntryWriteIn):
    if JournalEntry.objects.filter(slug=payload.slug).exists():
        raise HttpError(400, "A journal entry with this slug already exists.")
    if payload.status not in ContentStatus.values:
        raise HttpError(400, f"Invalid status '{payload.status}'.")
    entry = JournalEntry.objects.create(
        slug=payload.slug.strip(),
        title=payload.title.strip(),
        excerpt=payload.excerpt.strip(),
        body_markdown=payload.body_markdown,
        cover_image_url=payload.cover_image_url.strip(),
        cover_image_alt=payload.cover_image_alt.strip(),
        reading_time_minutes=payload.reading_time_minutes
        or _estimate_reading_minutes(payload.body_markdown),
        tags=payload.tags,
        status=payload.status,
        published_at=timezone.now() if payload.status == ContentStatus.PUBLISHED else None,
    )
    trigger_web_revalidation(["journal", f"journal:{entry.slug}"])
    return 201, entry


@admin_content_router.patch(
    "/journal/{entry_id}",
    response=JournalEntryAdminOut,
    operation_id="adminUpdateJournalEntry",
)
def admin_update_journal_entry(request, entry_id: UUID, payload: JournalEntryPatchIn):
    entry = get_object_or_404(JournalEntry, id=entry_id)
    updates = payload.dict(exclude_unset=True)
    if "status" in updates:
        if updates["status"] not in ContentStatus.values:
            raise HttpError(400, f"Invalid status '{updates['status']}'.")
        if updates["status"] == ContentStatus.PUBLISHED and not entry.published_at:
            entry.published_at = timezone.now()
    if "body_markdown" in updates and "reading_time_minutes" not in updates:
        entry.reading_time_minutes = _estimate_reading_minutes(updates["body_markdown"])
    for field, value in updates.items():
        setattr(entry, field, value)
    entry.save()
    trigger_web_revalidation(["journal", f"journal:{entry.slug}"])
    return entry


@admin_content_router.delete(
    "/journal/{entry_id}",
    response={204: None},
    operation_id="adminDeleteJournalEntry",
)
def admin_delete_journal_entry(request, entry_id: UUID):
    entry = get_object_or_404(JournalEntry, id=entry_id)
    slug = entry.slug
    entry.delete()
    trigger_web_revalidation(["journal", f"journal:{slug}"])
    return 204, None
