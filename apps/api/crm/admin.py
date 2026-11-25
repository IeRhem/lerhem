from django.contrib import admin
from .models import ClientMembership, ClientOrganization, Inquiry


@admin.register(ClientOrganization)
class ClientOrganizationAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "currency", "billing_email", "created_at")
    search_fields = ("name", "slug", "billing_email")


@admin.register(ClientMembership)
class ClientMembershipAdmin(admin.ModelAdmin):
    list_display = ("organization", "user", "role_title", "created_at")


@admin.register(Inquiry)
class InquiryAdmin(admin.ModelAdmin):
    list_display = ("name", "email", "phone", "company", "budget_range", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("name", "email", "phone", "company", "project_summary")
