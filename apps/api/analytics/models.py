import uuid
from django.db import models


class PageViewEvent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    path = models.CharField(max_length=255, db_index=True)
    referrer_host = models.CharField(max_length=160, blank=True, default="")
    visitor_hash = models.CharField(max_length=64, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.path} ({self.created_at:%Y-%m-%d})"
