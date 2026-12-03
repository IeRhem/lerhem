import uuid
from django.db import models


class ContentStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    PUBLISHED = "PUBLISHED", "Published"


class AvailabilityStatus(models.TextChoices):
    AVAILABLE = "AVAILABLE", "Available for projects"
    LIMITED = "LIMITED", "Limited availability"
    BOOKED = "BOOKED", "Booked"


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


class SiteSettings(models.Model):
    singleton_id = models.PositiveSmallIntegerField(
        primary_key=True, default=1, editable=False
    )
    contact_email = models.EmailField(blank=True, default="rhema.lemua@gmail.com")
    whatsapp_number = models.CharField(max_length=40, blank=True, default="")
    location = models.CharField(
        max_length=120, blank=True, default="Taraba, Nigeria"
    )
    prefer_whatsapp_on_contact = models.BooleanField(default=True)
    availability_status = models.CharField(
        max_length=16,
        choices=AvailabilityStatus.choices,
        default=AvailabilityStatus.AVAILABLE,
    )
    availability_note = models.CharField(max_length=160, blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Site Settings"
        verbose_name_plural = "Site Settings"

    @classmethod
    def load(cls) -> "SiteSettings":
        obj, _ = cls.objects.get_or_create(singleton_id=1)
        return obj

    @property
    def whatsapp_url(self) -> str:
        digits = "".join(ch for ch in self.whatsapp_number if ch.isdigit())
        return f"https://wa.me/{digits}" if digits else ""

    def __str__(self) -> str:
        return "Public Contact & Site Settings"


class Testimonial(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    author_name = models.CharField(max_length=120)
    author_role = models.CharField(max_length=120, blank=True, default="")
    company = models.CharField(max_length=160, blank=True, default="")
    quote = models.TextField()
    project = models.ForeignKey(
        "projects.Project",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="testimonials",
    )
    status = models.CharField(
        max_length=16,
        choices=ContentStatus.choices,
        default=ContentStatus.DRAFT,
    )
    featured_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["featured_order", "-created_at"]

    def __str__(self) -> str:
        return f"{self.author_name} ({self.status})"
