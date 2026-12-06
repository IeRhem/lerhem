import secrets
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


class ProposalStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    SENT = "SENT", "Sent"
    ACCEPTED = "ACCEPTED", "Accepted"
    DECLINED = "DECLINED", "Declined"
    EXPIRED = "EXPIRED", "Expired"


def _default_proposal_token() -> str:
    return secrets.token_urlsafe(24)


class Proposal(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=180, unique=True)
    public_token = models.CharField(
        max_length=64, unique=True, default=_default_proposal_token
    )
    organization = models.ForeignKey(
        ClientOrganization,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="proposals",
    )
    inquiry = models.ForeignKey(
        Inquiry,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="proposals",
    )
    converted_project = models.OneToOneField(
        "projects.Project",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="source_proposal",
    )
    title = models.CharField(max_length=200)
    client_name = models.CharField(max_length=160)
    client_email = models.EmailField()
    summary = models.TextField(blank=True, default="")
    scope_markdown = models.TextField(blank=True, default="")
    currency = models.CharField(
        max_length=8,
        choices=CurrencyChoice.choices,
        default=CurrencyChoice.USD,
    )
    valid_until = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=16,
        choices=ProposalStatus.choices,
        default=ProposalStatus.DRAFT,
    )
    sent_at = models.DateTimeField(null=True, blank=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    declined_at = models.DateTimeField(null=True, blank=True)
    accepted_by_name = models.CharField(max_length=160, blank=True, default="")
    accepted_ip = models.CharField(max_length=64, blank=True, default="")
    client_feedback = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.status})"


class ProposalLineItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    proposal = models.ForeignKey(
        Proposal,
        on_delete=models.CASCADE,
        related_name="items",
    )
    order = models.PositiveIntegerField(default=0)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    due_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self) -> str:
        return f"{self.proposal.title} — {self.title}"


class StandaloneInvoiceStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    SENT = "SENT", "Sent"
    PAID = "PAID", "Paid"
    VOID = "VOID", "Void"


class StandaloneInvoice(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        ClientOrganization,
        on_delete=models.CASCADE,
        related_name="standalone_invoices",
    )
    project = models.ForeignKey(
        "projects.Project",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="standalone_invoices",
    )
    invoice_number = models.CharField(max_length=40, unique=True)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(
        max_length=8,
        choices=CurrencyChoice.choices,
        default=CurrencyChoice.USD,
    )
    status = models.CharField(
        max_length=16,
        choices=StandaloneInvoiceStatus.choices,
        default=StandaloneInvoiceStatus.DRAFT,
    )
    due_date = models.DateField(null=True, blank=True)
    payment_url = models.URLField(blank=True, default="")
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.invoice_number} — {self.title}"
