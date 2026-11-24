from django.contrib import admin
from .models import MagicLinkInvite, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "full_name", "role", "is_active", "created_at")
    list_filter = ("role", "is_active")
    search_fields = ("email", "full_name")


@admin.register(MagicLinkInvite)
class MagicLinkInviteAdmin(admin.ModelAdmin):
    list_display = ("email", "organization", "expires_at", "accepted_at", "created_at")
    search_fields = ("email", "full_name")
