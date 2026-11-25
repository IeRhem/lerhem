from django.contrib import admin
from .models import CaseStudy, JournalEntry, SiteSettings


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    list_display = (
        "contact_email",
        "whatsapp_number",
        "location",
        "prefer_whatsapp_on_contact",
        "updated_at",
    )


@admin.register(CaseStudy)
class CaseStudyAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "category", "status", "featured_order", "published_at")
    list_filter = ("status", "category")
    search_fields = ("title", "slug", "summary")


@admin.register(JournalEntry)
class JournalEntryAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "status", "reading_time_minutes", "published_at")
    list_filter = ("status",)
    search_fields = ("title", "slug", "excerpt")
