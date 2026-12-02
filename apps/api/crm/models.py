import uuid
from django.conf import settings
from django.db import models


class CurrencyChoice(models.TextChoices):
    USD = "USD", "US Dollar"
    NGN = "NGN", "Nigerian Naira"
    EUR = "EUR", "Euro"
    GBP = "GBP", "British Pound"
    USDC = "USDC", "USDC Stablecoin"


class ClientOrganization(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=160, unique=True)
    website = models.URLField(blank=True, default="")
    billing_email = models.EmailField(blank=True, default="")
    currency = models.CharField(
        max_length=8,
        choices=CurrencyChoice.choices,
        default=CurrencyChoice.USD,
    )
    internal_notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class ClientMembership(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        ClientOrganization,
        on_delete=models.CASCADE,
        related_name="memberships",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="client_memberships",
    )
    role_title = models.CharField(max_length=100, default="Stakeholder")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("organization", "user")]

    def __str__(self) -> str:
        return f"{self.user} @ {self.organization}"


class InquiryStatus(models.TextChoices):
    NEW = "NEW", "New"
    IN_REVIEW = "IN_REVIEW", "In Review"
    PROPOSAL_SENT = "PROPOSAL_SENT", "Proposal Sent"
    CONVERTED = "CONVERTED", "Converted"
    ARCHIVED = "ARCHIVED", "Archived"


class Inquiry(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=160)
    email = models.EmailField()
    phone = models.CharField(max_length=40, blank=True, default="")
    company = models.CharField(max_length=160, blank=True, default="")
    budget_range = models.CharField(max_length=80, blank=True, default="")
    timeline = models.CharField(max_length=80, blank=True, default="")
    project_summary = models.TextField()
    status = models.CharField(
        max_length=24,
        choices=InquiryStatus.choices,
        default=InquiryStatus.NEW,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.name} ({self.email}) — {self.status}"
