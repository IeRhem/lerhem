from django.contrib import admin
from .models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("title", "recipient", "category", "severity", "is_read", "created_at")
    list_filter = ("category", "severity", "is_read")
