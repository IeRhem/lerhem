import io
import logging
import math
import re
from uuid import UUID, uuid4
from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from ninja import File, Router, UploadedFile
from ninja.errors import HttpError
from PIL import Image, UnidentifiedImageError

from config.auth import admin_auth
from config.github import (
    extract_github_repo_full_name,
    fetch_github_readme,
    fetch_github_repo,
    format_repo_title,
    rewrite_github_readme_urls,
)
from projects.models import Project

logger = logging.getLogger(__name__)
from .models import (
    AvailabilityStatus,
    CaseStudy,
    ContentStatus,
    JournalEntry,
    SiteSettings,
    Testimonial,
)
from .schemas import (
    CaseStudyAdminOut,
    CaseStudyGitHubImportIn,
    CaseStudyPatchIn,
    CaseStudyPublicOut,
    CaseStudyWriteIn,
    JournalEntryAdminOut,
    JournalEntryPatchIn,
    JournalEntryPublicOut,
    JournalEntryWriteIn,
    MediaUploadOut,
    SiteSettingsOut,
    SiteSettingsUpdateIn,
    TestimonialAdminOut,
    TestimonialPatchIn,
    TestimonialPublicOut,
    TestimonialWriteIn,
)
from .services import trigger_web_revalidation

public_content_router = Router(tags=["Public Content"])
admin_content_router = Router(tags=["Admin Content"], auth=admin_auth)

MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024
ALLOWED_IMAGE_FORMATS = {
    "PNG": (".png", "image/png"),
    "JPEG": (".jpg", "image/jpeg"),
    "WEBP": (".webp", "image/webp"),
    "GIF": (".gif", "image/gif"),
}
EXT_CONTENT_TYPES = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
}
MEDIA_OBJECT_PATH_RE = re.compile(
    r"^content/banners/[a-f0-9]+\.(png|jpg|webp|gif)$"
)
CANONICAL_MEDIA_URL_RE = re.compile(
    r"(/api/v1/content/media/content/banners/[a-f0-9]+\.(?:png|jpg|webp|gif))(?:\?.*)?$"
)


def _canonicalize_media_url(raw_url: str) -> str:
    cleaned = raw_url.strip()
    if not cleaned:
        return ""
    match = CANONICAL_MEDIA_URL_RE.search(cleaned)
    if match:
        return match.group(1)
    return cleaned


def _resolve_media_url(request, stored_url: str) -> str:
    cleaned = stored_url.strip()
    if not cleaned.startswith("/api/v1/content/media/"):
        return cleaned
    r2_enabled = bool(getattr(settings, "R2_ENABLED", False))
    r2_custom_domain = getattr(settings, "R2_PUBLIC_CUSTOM_DOMAIN", "")
    if r2_enabled and r2_custom_domain:
        object_path = cleaned.removeprefix("/api/v1/content/media/")
        return f"https://{r2_custom_domain}/{object_path}"
    return request.build_absolute_uri(cleaned)


def _serialize_case_study_public(request, cs: CaseStudy) -> CaseStudyPublicOut:
    return CaseStudyPublicOut(
        id=cs.id,
        slug=cs.slug,
        title=cs.title,
        category=cs.category,
        summary=cs.summary,
        body_markdown=cs.body_markdown,
        cover_image_url=_resolve_media_url(request, cs.cover_image_url),
        cover_image_alt=cs.cover_image_alt,
        live_url=cs.live_url,
        repo_url=cs.repo_url,
        tech_stack=cs.tech_stack,
        featured_order=cs.featured_order,
        published_at=cs.published_at,
    )


def _serialize_case_study_admin(request, cs: CaseStudy) -> CaseStudyAdminOut:
    return CaseStudyAdminOut(
        id=cs.id,
        slug=cs.slug,
        title=cs.title,
        category=cs.category,
        summary=cs.summary,
        body_markdown=cs.body_markdown,
        cover_image_url=_resolve_media_url(request, cs.cover_image_url),
        cover_image_alt=cs.cover_image_alt,
        live_url=cs.live_url,
        repo_url=cs.repo_url,
        tech_stack=cs.tech_stack,
        featured_order=cs.featured_order,
        published_at=cs.published_at,
        status=cs.status,
        linked_project_id=cs.linked_project_id,
        created_at=cs.created_at,
        updated_at=cs.updated_at,
    )


def _serialize_journal_public(
    request, entry: JournalEntry
) -> JournalEntryPublicOut:
    return JournalEntryPublicOut(
        id=entry.id,
        slug=entry.slug,
        title=entry.title,
        excerpt=entry.excerpt,
        body_markdown=entry.body_markdown,
        cover_image_url=_resolve_media_url(request, entry.cover_image_url),
        cover_image_alt=entry.cover_image_alt,
        reading_time_minutes=entry.reading_time_minutes,
        tags=entry.tags,
        published_at=entry.published_at,
    )


def _serialize_journal_admin(request, entry: JournalEntry) -> JournalEntryAdminOut:
    return JournalEntryAdminOut(
        id=entry.id,
        slug=entry.slug,
        title=entry.title,
        excerpt=entry.excerpt,
        body_markdown=entry.body_markdown,
        cover_image_url=_resolve_media_url(request, entry.cover_image_url),
        cover_image_alt=entry.cover_image_alt,
        reading_time_minutes=entry.reading_time_minutes,
        tags=entry.tags,
        published_at=entry.published_at,
        status=entry.status,
        created_at=entry.created_at,
        updated_at=entry.updated_at,
    )


def _estimate_reading_minutes(markdown_text: str) -> int:
    words = len(markdown_text.split())
    return max(1, math.ceil(words / 220))


def _resolve_unique_slug(
    model_cls,
    raw_slug: str,
    title: str,
    duplicate_message: str,
    exclude_id: UUID | None = None,
) -> str:
    qs = model_cls.objects.all()
    if exclude_id is not None:
        qs = qs.exclude(id=exclude_id)

    cleaned = raw_slug.strip()
    if cleaned:
        normalized = slugify(cleaned)[:180]
        if not normalized:
            raise HttpError(400, "Slug must contain letters or numbers.")
        if qs.filter(slug=normalized).exists():
            raise HttpError(400, duplicate_message)
        return normalized

    base = slugify(title.strip())[:165] or "item"
    candidate = base
    suffix = 2
    while qs.filter(slug=candidate).exists():
        candidate = f"{base[:155]}-{suffix}"
        suffix += 1
    return candidate


@admin_content_router.post(
    "/media/upload",
    response={201: MediaUploadOut},
    operation_id="adminUploadContentMedia",
)
def admin_upload_content_media(request, file: UploadedFile = File(...)):
    if file.size is not None and file.size > MAX_IMAGE_UPLOAD_BYTES:
        raise HttpError(400, "Image must be 5 MB or smaller.")

    raw_bytes = file.read()
    if not raw_bytes:
        raise HttpError(400, "Uploaded file is empty.")
    if len(raw_bytes) > MAX_IMAGE_UPLOAD_BYTES:
        raise HttpError(400, "Image must be 5 MB or smaller.")

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HttpError(
            400, "Upload a valid PNG, JPG, WEBP, or GIF image."
        ) from exc

    if img_format not in ALLOWED_IMAGE_FORMATS:
        raise HttpError(400, "Upload a valid PNG, JPG, WEBP, or GIF image.")

    ext, content_type = ALLOWED_IMAGE_FORMATS[img_format]
    target_path = f"content/banners/{uuid4().hex}{ext}"
    r2_enabled = bool(getattr(settings, "R2_ENABLED", False))
    try:
        saved_path = default_storage.save(target_path, ContentFile(raw_bytes))
    except (BotoCoreError, ClientError, OSError) as exc:
        logger.warning(
            "Content media upload failed (%s): %s",
            type(exc).__name__,
            exc,
        )
        raise HttpError(
            502,
            "Could not upload image to Cloudflare R2. Verify R2 credentials and bucket access.",
        ) from exc

    r2_custom_domain = getattr(settings, "R2_PUBLIC_CUSTOM_DOMAIN", "")
    if r2_enabled and r2_custom_domain:
        public_url = f"https://{r2_custom_domain}/{saved_path}"
    elif r2_enabled:
        public_url = request.build_absolute_uri(
            f"/api/v1/content/media/{saved_path}"
        )
    else:
        stored_url = default_storage.url(saved_path)
        public_url = (
            stored_url
            if stored_url.startswith(("http://", "https://"))
            else request.build_absolute_uri(stored_url)
        )

    return 201, MediaUploadOut(
        url=public_url,
        path=saved_path,
        filename=file.name or f"banner{ext}",
        content_type=content_type,
        size=len(raw_bytes),
        storage="r2" if r2_enabled else "local",
    )


@public_content_router.get(
    "/media/{path:object_path}",
    include_in_schema=False,
)
def get_public_content_media(request, object_path: str):
    if not MEDIA_OBJECT_PATH_RE.match(object_path):
        raise HttpError(404, "Media file not found.")

    ext = f".{object_path.rsplit('.', 1)[-1]}"
    content_type = EXT_CONTENT_TYPES.get(ext, "application/octet-stream")

    try:
        with default_storage.open(object_path, "rb") as fh:
            data = fh.read()
    except (FileNotFoundError, ClientError, BotoCoreError, OSError) as exc:
        raise HttpError(404, "Media file not found.") from exc

    response = HttpResponse(data, content_type=content_type)
    response["Cache-Control"] = "public, max-age=31536000, immutable"
    return response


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
    if payload.availability_status not in AvailabilityStatus.values:
        raise HttpError(
            400,
            f"Invalid availability status '{payload.availability_status}'.",
        )
    settings_obj.contact_email = email
    settings_obj.whatsapp_number = payload.whatsapp_number.strip()
    settings_obj.location = payload.location.strip()
    settings_obj.prefer_whatsapp_on_contact = payload.prefer_whatsapp_on_contact
    settings_obj.availability_status = payload.availability_status
    settings_obj.availability_note = payload.availability_note.strip()
    settings_obj.save()
    trigger_web_revalidation(["site-settings"])
    return settings_obj


@public_content_router.get(
    "/case-studies",
    response=list[CaseStudyPublicOut],
    operation_id="listPublishedCaseStudies",
)
def list_published_case_studies(request):
    return [
        _serialize_case_study_public(request, cs)
        for cs in CaseStudy.objects.filter(status=ContentStatus.PUBLISHED)
    ]


@public_content_router.get(
    "/case-studies/{slug}",
    response=CaseStudyPublicOut,
    operation_id="getPublishedCaseStudy",
)
def get_published_case_study(request, slug: str):
    cs = get_object_or_404(
        CaseStudy,
        slug=slug,
        status=ContentStatus.PUBLISHED,
    )
    return _serialize_case_study_public(request, cs)


@public_content_router.get(
    "/journal",
    response=list[JournalEntryPublicOut],
    operation_id="listPublishedJournalEntries",
)
def list_published_journal_entries(request):
    return [
        _serialize_journal_public(request, entry)
        for entry in JournalEntry.objects.filter(status=ContentStatus.PUBLISHED)
    ]


@public_content_router.get(
    "/journal/{slug}",
    response=JournalEntryPublicOut,
    operation_id="getPublishedJournalEntry",
)
def get_published_journal_entry(request, slug: str):
    entry = get_object_or_404(
        JournalEntry,
        slug=slug,
        status=ContentStatus.PUBLISHED,
    )
    return _serialize_journal_public(request, entry)


@admin_content_router.get(
    "/case-studies",
    response=list[CaseStudyAdminOut],
    operation_id="adminListCaseStudies",
)
def admin_list_case_studies(request):
    return [_serialize_case_study_admin(request, cs) for cs in CaseStudy.objects.all()]


@admin_content_router.post(
    "/case-studies",
    response={201: CaseStudyAdminOut},
    operation_id="adminCreateCaseStudy",
)
def admin_create_case_study(request, payload: CaseStudyWriteIn):
    if payload.status not in ContentStatus.values:
        raise HttpError(400, f"Invalid status '{payload.status}'.")
    slug = _resolve_unique_slug(
        CaseStudy,
        payload.slug,
        payload.title,
        "A case study with this slug already exists.",
    )
    linked_project = (
        get_object_or_404(Project, id=payload.linked_project_id)
        if payload.linked_project_id
        else None
    )
    case_study = CaseStudy.objects.create(
        slug=slug,
        title=payload.title.strip(),
        category=payload.category.strip(),
        summary=payload.summary.strip(),
        body_markdown=payload.body_markdown,
        cover_image_url=_canonicalize_media_url(payload.cover_image_url),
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
    return 201, _serialize_case_study_admin(request, case_study)


@admin_content_router.post(
    "/case-studies/import-github",
    response={201: CaseStudyAdminOut},
    operation_id="adminImportCaseStudyFromGithub",
)
def admin_import_case_study_from_github(
    request, payload: CaseStudyGitHubImportIn
):
    if payload.status not in ContentStatus.values:
        raise HttpError(400, f"Invalid status '{payload.status}'.")

    repo = fetch_github_repo(payload.repo_full_name)
    readme = fetch_github_readme(repo["full_name"])

    base_slug = slugify(repo["name"])[:165] or "github-project"
    slug = base_slug
    suffix = 2
    while CaseStudy.objects.filter(slug=slug).exists():
        slug = f"{base_slug[:155]}-{suffix}"
        suffix += 1

    title = format_repo_title(repo["name"])
    language = repo["language"]
    topics = repo["topics"]
    tech_stack = list(dict.fromkeys([item for item in ([language] + topics) if item]))[:8]
    category = (
        (topics[0].replace("-", " ").title() if topics else language)
        or "Engineering"
    )

    raw_desc = repo["description"]
    summary = (
        raw_desc
        if len(raw_desc) >= 10
        else f"{title} — built with {language or 'production software systems'}."
    )

    if len(readme) >= 10:
        body_markdown = rewrite_github_readme_urls(
            readme,
            repo["full_name"],
            repo["default_branch"],
            is_private=repo["private"],
        )
    else:
        stack_line = ", ".join(tech_stack) if tech_stack else "Full-stack system"
        body_markdown = (
            f"## Overview\n\n{summary}\n\n"
            f"## Technical Stack\n\n- {stack_line}\n"
        )

    raw_homepage = repo["homepage"]
    if raw_homepage and not raw_homepage.startswith(("http://", "https://")):
        live_url = f"https://{raw_homepage}"
    else:
        live_url = raw_homepage

    repo_url = "" if repo["private"] else repo["html_url"]

    case_study = CaseStudy.objects.create(
        slug=slug,
        title=title[:200],
        category=category[:80],
        summary=summary,
        body_markdown=body_markdown,
        cover_image_url="",
        cover_image_alt=title[:240],
        live_url=live_url,
        repo_url=repo_url,
        tech_stack=tech_stack,
        featured_order=0,
        status=payload.status,
        published_at=(
            timezone.now() if payload.status == ContentStatus.PUBLISHED else None
        ),
        linked_project=None,
    )
    if payload.status == ContentStatus.PUBLISHED:
        trigger_web_revalidation(["case-studies", f"case-study:{case_study.slug}"])
    return 201, _serialize_case_study_admin(request, case_study)


@admin_content_router.patch(
    "/case-studies/{case_study_id}",
    response=CaseStudyAdminOut,
    operation_id="adminUpdateCaseStudy",
)
def admin_update_case_study(request, case_study_id: UUID, payload: CaseStudyPatchIn):
    case_study = get_object_or_404(CaseStudy, id=case_study_id)
    old_slug = case_study.slug
    updates = payload.dict(exclude_unset=True)
    for str_field in (
        "slug",
        "title",
        "category",
        "summary",
        "cover_image_url",
        "cover_image_alt",
        "live_url",
        "repo_url",
    ):
        if str_field in updates and isinstance(updates[str_field], str):
            updates[str_field] = (
                _canonicalize_media_url(updates[str_field])
                if str_field == "cover_image_url"
                else updates[str_field].strip()
            )

    if "slug" in updates:
        updates["slug"] = _resolve_unique_slug(
            CaseStudy,
            updates["slug"],
            updates.get("title") or case_study.title,
            "A case study with this slug already exists.",
            exclude_id=case_study.id,
        )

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
    tags = list(
        dict.fromkeys(
            ["case-studies", f"case-study:{old_slug}", f"case-study:{case_study.slug}"]
        )
    )
    trigger_web_revalidation(tags)
    return _serialize_case_study_admin(request, case_study)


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


@admin_content_router.post(
    "/case-studies/{case_study_id}/sync-github",
    response=CaseStudyAdminOut,
    operation_id="adminSyncCaseStudyGithubReadme",
)
def admin_sync_case_study_github_readme(request, case_study_id: UUID):
    case_study = get_object_or_404(CaseStudy, id=case_study_id)
    repo_full_name = extract_github_repo_full_name(case_study.repo_url)
    if not repo_full_name:
        raise HttpError(
            400,
            "Set a valid GitHub repository URL before syncing the README.",
        )

    repo = fetch_github_repo(repo_full_name)
    readme = fetch_github_readme(repo["full_name"])
    if len(readme) < 10:
        raise HttpError(
            404,
            f"No README content found in '{repo['full_name']}'.",
        )

    case_study.body_markdown = rewrite_github_readme_urls(
        readme,
        repo["full_name"],
        repo["default_branch"],
        is_private=repo["private"],
    )
    if not case_study.tech_stack:
        stack = [item for item in ([repo["language"]] + repo["topics"]) if item]
        case_study.tech_stack = list(dict.fromkeys(stack))[:8]
    case_study.save()
    trigger_web_revalidation(["case-studies", f"case-study:{case_study.slug}"])
    return _serialize_case_study_admin(request, case_study)


@admin_content_router.post(
    "/projects/{project_id}/draft-case-study",
    response={201: CaseStudyAdminOut},
    operation_id="adminDraftCaseStudyFromProject",
)
def admin_draft_case_study_from_project(request, project_id: UUID):
    project = get_object_or_404(
        Project.objects.select_related("organization").prefetch_related("milestones"),
        id=project_id,
    )
    slug = _resolve_unique_slug(
        CaseStudy,
        "",
        project.name,
        "A case study with this slug already exists.",
    )
    summary = (project.summary or "").strip()
    if len(summary) < 10:
        summary = f"{project.name} built for {project.organization.name}."

    milestones = list(project.milestones.all())
    milestone_bullets = (
        "\n".join(f"- {ms.title}" for ms in milestones)
        if milestones
        else "- System architecture and production deployment"
    )
    body_markdown = (
        f"## Overview\n\n{summary}\n\n"
        f"## Key Deliverables\n\n{milestone_bullets}\n"
    )
    repo_url = (
        f"https://github.com/{project.repo_full_name}"
        if project.repo_full_name and not project.repo_full_name.startswith("http")
        else project.repo_full_name
    )

    case_study = CaseStudy.objects.create(
        slug=slug,
        title=project.name[:200],
        category="Client Build",
        summary=summary,
        body_markdown=body_markdown,
        cover_image_url="",
        cover_image_alt=project.name[:240],
        live_url=project.production_url.strip(),
        repo_url=repo_url.strip(),
        tech_stack=[],
        featured_order=0,
        status=ContentStatus.DRAFT,
        published_at=None,
        linked_project=project,
    )
    return 201, _serialize_case_study_admin(request, case_study)


@admin_content_router.get(
    "/journal",
    response=list[JournalEntryAdminOut],
    operation_id="adminListJournalEntries",
)
def admin_list_journal_entries(request):
    return [
        _serialize_journal_admin(request, entry)
        for entry in JournalEntry.objects.all()
    ]


@admin_content_router.post(
    "/journal",
    response={201: JournalEntryAdminOut},
    operation_id="adminCreateJournalEntry",
)
def admin_create_journal_entry(request, payload: JournalEntryWriteIn):
    if payload.status not in ContentStatus.values:
        raise HttpError(400, f"Invalid status '{payload.status}'.")
    slug = _resolve_unique_slug(
        JournalEntry,
        payload.slug,
        payload.title,
        "A journal entry with this slug already exists.",
    )
    entry = JournalEntry.objects.create(
        slug=slug,
        title=payload.title.strip(),
        excerpt=payload.excerpt.strip(),
        body_markdown=payload.body_markdown,
        cover_image_url=_canonicalize_media_url(payload.cover_image_url),
        cover_image_alt=payload.cover_image_alt.strip(),
        reading_time_minutes=payload.reading_time_minutes
        or _estimate_reading_minutes(payload.body_markdown),
        tags=payload.tags,
        status=payload.status,
        published_at=timezone.now() if payload.status == ContentStatus.PUBLISHED else None,
    )
    trigger_web_revalidation(["journal", f"journal:{entry.slug}"])
    return 201, _serialize_journal_admin(request, entry)


@admin_content_router.patch(
    "/journal/{entry_id}",
    response=JournalEntryAdminOut,
    operation_id="adminUpdateJournalEntry",
)
def admin_update_journal_entry(request, entry_id: UUID, payload: JournalEntryPatchIn):
    entry = get_object_or_404(JournalEntry, id=entry_id)
    old_slug = entry.slug
    updates = payload.dict(exclude_unset=True)
    for str_field in ("slug", "title", "excerpt", "cover_image_url", "cover_image_alt"):
        if str_field in updates and isinstance(updates[str_field], str):
            updates[str_field] = (
                _canonicalize_media_url(updates[str_field])
                if str_field == "cover_image_url"
                else updates[str_field].strip()
            )

    if "slug" in updates:
        updates["slug"] = _resolve_unique_slug(
            JournalEntry,
            updates["slug"],
            updates.get("title") or entry.title,
            "A journal entry with this slug already exists.",
            exclude_id=entry.id,
        )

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
    tags = list(
        dict.fromkeys(["journal", f"journal:{old_slug}", f"journal:{entry.slug}"])
    )
    trigger_web_revalidation(tags)
    return _serialize_journal_admin(request, entry)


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


def _serialize_testimonial_public(item: Testimonial) -> TestimonialPublicOut:
    return TestimonialPublicOut(
        id=item.id,
        author_name=item.author_name,
        author_role=item.author_role,
        company=item.company,
        quote=item.quote,
        project_name=item.project.name if item.project_id and item.project else None,
        featured_order=item.featured_order,
    )


def _serialize_testimonial_admin(item: Testimonial) -> TestimonialAdminOut:
    return TestimonialAdminOut(
        id=item.id,
        author_name=item.author_name,
        author_role=item.author_role,
        company=item.company,
        quote=item.quote,
        project_name=item.project.name if item.project_id and item.project else None,
        project_id=item.project_id,
        featured_order=item.featured_order,
        status=item.status,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


@public_content_router.get(
    "/testimonials",
    response=list[TestimonialPublicOut],
    operation_id="listPublishedTestimonials",
)
def list_published_testimonials(request):
    qs = Testimonial.objects.select_related("project").filter(
        status=ContentStatus.PUBLISHED
    )
    return [_serialize_testimonial_public(item) for item in qs]


@admin_content_router.get(
    "/testimonials",
    response=list[TestimonialAdminOut],
    operation_id="adminListTestimonials",
)
def admin_list_testimonials(request):
    qs = Testimonial.objects.select_related("project").all()
    return [_serialize_testimonial_admin(item) for item in qs]


@admin_content_router.post(
    "/testimonials",
    response={201: TestimonialAdminOut},
    operation_id="adminCreateTestimonial",
)
def admin_create_testimonial(request, payload: TestimonialWriteIn):
    if payload.status not in ContentStatus.values:
        raise HttpError(400, f"Invalid status '{payload.status}'.")
    author_name = payload.author_name.strip()
    quote = payload.quote.strip()
    if len(author_name) < 2:
        raise HttpError(400, "Author name must be at least 2 characters.")
    if len(quote) < 10:
        raise HttpError(400, "Testimonial quote must be at least 10 characters.")

    project = None
    if payload.project_id:
        project = get_object_or_404(Project, id=payload.project_id)

    item = Testimonial.objects.create(
        author_name=author_name,
        author_role=payload.author_role.strip(),
        company=payload.company.strip(),
        quote=quote,
        project=project,
        status=payload.status,
        featured_order=max(0, payload.featured_order),
    )
    trigger_web_revalidation(["testimonials"])
    return 201, _serialize_testimonial_admin(item)


@admin_content_router.patch(
    "/testimonials/{testimonial_id}",
    response=TestimonialAdminOut,
    operation_id="adminUpdateTestimonial",
)
def admin_update_testimonial(
    request, testimonial_id: UUID, payload: TestimonialPatchIn
):
    item = get_object_or_404(
        Testimonial.objects.select_related("project"),
        id=testimonial_id,
    )
    updates = payload.dict(exclude_unset=True)
    for non_null_field in (
        "author_name",
        "author_role",
        "company",
        "quote",
        "status",
        "featured_order",
    ):
        if non_null_field in updates and updates[non_null_field] is None:
            raise HttpError(400, f"Field '{non_null_field}' cannot be null.")

    if "status" in updates:
        if updates["status"] not in ContentStatus.values:
            raise HttpError(400, f"Invalid status '{updates['status']}'.")
    for str_field in ("author_name", "author_role", "company", "quote"):
        if str_field in updates:
            updates[str_field] = updates[str_field].strip()
    if "author_name" in updates and len(updates["author_name"]) < 2:
        raise HttpError(400, "Author name must be at least 2 characters.")
    if "quote" in updates and len(updates["quote"]) < 10:
        raise HttpError(400, "Testimonial quote must be at least 10 characters.")
    if "featured_order" in updates:
        updates["featured_order"] = max(0, updates["featured_order"])

    update_fields: list[str] = []
    if "project_id" in updates:
        pid = updates.pop("project_id")
        item.project = get_object_or_404(Project, id=pid) if pid else None
        update_fields.append("project")

    for field, value in updates.items():
        setattr(item, field, value)
        update_fields.append(field)

    if update_fields:
        update_fields.append("updated_at")
        item.save(update_fields=update_fields)
        trigger_web_revalidation(["testimonials"])
    return _serialize_testimonial_admin(item)


@admin_content_router.delete(
    "/testimonials/{testimonial_id}",
    response={204: None},
    operation_id="adminDeleteTestimonial",
)
def admin_delete_testimonial(request, testimonial_id: UUID):
    item = get_object_or_404(Testimonial, id=testimonial_id)
    item.delete()
    trigger_web_revalidation(["testimonials"])
    return 204, None
