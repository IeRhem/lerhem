import uuid
from django.db import models
from django.db.models import Q


class RepoScanStatus(models.TextChoices):
    IDLE = "IDLE", "Never Scanned"
    OK = "OK", "Healthy"
    ERROR = "ERROR", "Scan Error"


class PackageEcosystem(models.TextChoices):
    NPM = "npm", "npm"
    PYPI = "PyPI", "PyPI"


class UpdateType(models.TextChoices):
    NONE = "NONE", "Up to Date"
    PATCH = "PATCH", "Patch"
    MINOR = "MINOR", "Minor"
    MAJOR = "MAJOR", "Major"
    UNKNOWN = "UNKNOWN", "Unknown"


class AlertSeverity(models.TextChoices):
    NONE = "NONE", "None"
    LOW = "LOW", "Low"
    MODERATE = "MODERATE", "Moderate"
    HIGH = "HIGH", "High"
    CRITICAL = "CRITICAL", "Critical"


class AlertSource(models.TextChoices):
    OSV = "OSV", "OSV.dev"
    DEPENDABOT = "DEPENDABOT", "GitHub Dependabot"


class AlertStatus(models.TextChoices):
    OPEN = "OPEN", "Open"
    SNOOZED = "SNOOZED", "Snoozed"
    IGNORED = "IGNORED", "Ignored"
    RESOLVED = "RESOLVED", "Resolved"


class EndpointEnvironment(models.TextChoices):
    PRODUCTION = "PRODUCTION", "Production"
    STAGING = "STAGING", "Staging"
    CUSTOM = "CUSTOM", "Custom"


class TrackedRepository(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    github_id = models.BigIntegerField(null=True, blank=True, unique=True)
    full_name = models.CharField(max_length=200, unique=True)
    name = models.CharField(max_length=160)
    description = models.TextField(blank=True, default="")
    html_url = models.URLField(blank=True, default="")
    homepage = models.URLField(blank=True, default="")
    default_branch = models.CharField(max_length=120, default="main")
    primary_language = models.CharField(max_length=80, blank=True, default="")
    is_private = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False)
    stargazers_count = models.PositiveIntegerField(default=0)
    pushed_at = models.DateTimeField(null=True, blank=True)
    is_monitored = models.BooleanField(default=True)
    auto_scan_enabled = models.BooleanField(default=True)
    last_scanned_at = models.DateTimeField(null=True, blank=True)
    last_scan_status = models.CharField(
        max_length=16,
        choices=RepoScanStatus.choices,
        default=RepoScanStatus.IDLE,
    )
    last_scan_error = models.TextField(blank=True, default="")
    scan_generation = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-pushed_at", "full_name"]

    def __str__(self) -> str:
        return self.full_name


class PackageDependency(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    repository = models.ForeignKey(
        TrackedRepository,
        on_delete=models.CASCADE,
        related_name="dependencies",
    )
    ecosystem = models.CharField(
        max_length=16,
        choices=PackageEcosystem.choices,
        default=PackageEcosystem.NPM,
    )
    manifest_path = models.CharField(max_length=300)
    name = models.CharField(max_length=200)
    current_version = models.CharField(max_length=80, blank=True, default="")
    latest_version = models.CharField(max_length=80, blank=True, default="")
    notified_latest_version = models.CharField(max_length=80, blank=True, default="")
    update_type = models.CharField(
        max_length=16,
        choices=UpdateType.choices,
        default=UpdateType.UNKNOWN,
    )
    is_dev = models.BooleanField(default=False)
    is_vulnerable = models.BooleanField(default=False)
    highest_severity = models.CharField(
        max_length=16,
        choices=AlertSeverity.choices,
        default=AlertSeverity.NONE,
    )
    last_checked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-is_vulnerable", "ecosystem", "name", "manifest_path", "is_dev"]
        unique_together = [("repository", "ecosystem", "manifest_path", "name", "is_dev")]

    def __str__(self) -> str:
        return f"{self.repository.full_name}: {self.name}@{self.current_version}"


class SecurityAlert(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    repository = models.ForeignKey(
        TrackedRepository,
        on_delete=models.CASCADE,
        related_name="alerts",
    )
    dependency = models.ForeignKey(
        PackageDependency,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="alerts",
    )
    advisory_id = models.CharField(max_length=120)
    source = models.CharField(
        max_length=20,
        choices=AlertSource.choices,
        default=AlertSource.OSV,
    )
    package_name = models.CharField(max_length=200)
    ecosystem = models.CharField(
        max_length=16,
        choices=PackageEcosystem.choices,
        default=PackageEcosystem.NPM,
    )
    severity = models.CharField(
        max_length=16,
        choices=AlertSeverity.choices,
        default=AlertSeverity.MODERATE,
    )
    title = models.CharField(max_length=280)
    summary = models.TextField(blank=True, default="")
    affected_version = models.CharField(max_length=80, blank=True, default="")
    fixed_version = models.CharField(max_length=80, blank=True, default="")
    reference_url = models.URLField(blank=True, default="")
    status = models.CharField(
        max_length=16,
        choices=AlertStatus.choices,
        default=AlertStatus.OPEN,
    )
    snoozed_until = models.DateTimeField(null=True, blank=True)
    notified_at = models.DateTimeField(null=True, blank=True)
    first_seen_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-first_seen_at"]
        unique_together = [("repository", "advisory_id", "package_name")]

    def __str__(self) -> str:
        return f"[{self.severity}] {self.repository.full_name} — {self.package_name} ({self.advisory_id})"


class EndpointMonitor(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        "projects.Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="endpoint_monitors",
    )
    label = models.CharField(max_length=180)
    url = models.URLField()
    target_revision = models.PositiveIntegerField(default=0)
    environment = models.CharField(
        max_length=20,
        choices=EndpointEnvironment.choices,
        default=EndpointEnvironment.PRODUCTION,
    )
    is_active = models.BooleanField(default=True)
    last_status_code = models.PositiveSmallIntegerField(null=True, blank=True)
    last_latency_ms = models.PositiveIntegerField(null=True, blank=True)
    is_up = models.BooleanField(null=True, blank=True)
    ssl_days_remaining = models.IntegerField(null=True, blank=True)
    ssl_notified_expiry = models.DateField(null=True, blank=True)
    last_error = models.CharField(max_length=280, blank=True, default="")
    consecutive_failures = models.PositiveIntegerField(default=0)
    down_notified_at = models.DateTimeField(null=True, blank=True)
    last_checked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["label"]
        constraints = [
            models.UniqueConstraint(
                fields=["project", "environment"],
                condition=Q(project__isnull=False),
                name="unique_project_environment_monitor",
            ),
            models.UniqueConstraint(
                fields=["url"],
                condition=Q(project__isnull=True),
                name="unique_custom_monitor_url",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.label} ({self.url})"
