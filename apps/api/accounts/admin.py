from django.contrib import admin
from .models import MagicLinkInvite, User, UserSession


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "full_name", "role", "is_active", "created_at")
    list_filter = ("role", "is_active")
    search_fields = ("email", "full_name")


@admin.register(UserSession)
class UserSessionAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "device_label",
        "auth_method",
        "ip_address",
        "last_active_at",
        "expires_at",
        "revoked_at",
    )
    list_filter = ("auth_method", "device_type", "remember_me")
    search_fields = ("user__email", "device_label", "ip_address")


@admin.register(MagicLinkInvite)
class MagicLinkInviteAdmin(admin.ModelAdmin):
    list_display = (
        "email",
        "organization",
        "expires_at",
        "accepted_at",
        "created_at",
    )
    search_fields = ("email", "full_name")
