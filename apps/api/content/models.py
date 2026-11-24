import uuid
from django.db import models


class ContentStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    PUBLISHED = "PUBLISHED", "Published"


class CaseStudy(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=180, unique=True)
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=80)
    summary = models.TextField()
    body_markdown = models.TextField()
    cover_image_url = models.CharField(max_length=500, blank=True, default="")
    cover_image_alt = models.CharField(max_length=240, blank=True, default="")
    live_url = models.URLField(blank=True, default="")
    repo_url = models.URLField(blank=True, default="")
    tech_stack = models.JSONField(default=list, blank=True)
    featured_order = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=16,
        choices=ContentStatus.choices,
        default=ContentStatus.DRAFT,
    )
    published_at = models.DateTimeField(null=True, blank=True)
    linked_project = models.ForeignKey(
        "projects.Project",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="case_studies",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["featured_order", "-published_at", "-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.status})"


class JournalEntry(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=180, unique=True)
    title = models.CharField(max_length=220)
    excerpt = models.TextField()
    body_markdown = models.TextField()
    cover_image_url = models.CharField(max_length=500, blank=True, default="")
    cover_image_alt = models.CharField(max_length=240, blank=True, default="")
    reading_time_minutes = models.PositiveIntegerField(default=4)
    tags = models.JSONField(default=list, blank=True)
    status = models.CharField(
        max_length=16,
        choices=ContentStatus.choices,
        default=ContentStatus.DRAFT,
    )
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-published_at", "-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.status})"
