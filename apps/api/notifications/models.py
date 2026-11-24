import uuid
from django.conf import settings
from django.db import models


class NotificationCategory(models.TextChoices):
    INQUIRY = "INQUIRY", "New Inquiry"
    PROJECT_UPDATE = "PROJECT_UPDATE", "Project Update"
    SECURITY_ALERT = "SECURITY_ALERT", "Security Alert"
    DEPENDENCY_UPGRADE = "DEPENDENCY_UPGRADE", "Dependency Upgrade"
    BILLING = "BILLING", "Billing & Invoices"


class NotificationSeverity(models.TextChoices):
    INFO = "INFO", "Info"
    WARNING = "WARNING", "Warning"
    CRITICAL = "CRITICAL", "Critical"


class Notification(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    category = models.CharField(
        max_length=32,
        choices=NotificationCategory.choices,
        default=NotificationCategory.PROJECT_UPDATE,
    )
    severity = models.CharField(
        max_length=16,
        choices=NotificationSeverity.choices,
        default=NotificationSeverity.INFO,
    )
    title = models.CharField(max_length=200)
    body = models.TextField()
    action_url = models.CharField(max_length=255, blank=True, default="")
    is_read = models.BooleanField(default=False)
    channels_delivered = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"[{self.severity}] {self.title}"
