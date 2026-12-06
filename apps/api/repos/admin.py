from django import forms
from django.contrib import admin
from django.core.exceptions import ValidationError
from .models import (
    EndpointMonitor,
    PackageDependency,
    SecurityAlert,
    TrackedRepository,
)


class SecurityAlertAdminForm(forms.ModelForm):
    class Meta:
        model = SecurityAlert
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        repo_id = (
            self.data.get("repository")
            or self.initial.get("repository")
            or getattr(self.instance, "repository_id", None)
        )
        if repo_id:
            try:
                self.fields["dependency"].queryset = PackageDependency.objects.filter(
                    repository_id=repo_id
                )
            except (ValidationError, ValueError):
                self.fields["dependency"].queryset = PackageDependency.objects.none()
        else:
            self.fields["dependency"].queryset = (
                PackageDependency.objects.select_related("repository").all()
            )

    def clean(self):
        cleaned = super().clean()
        repo = cleaned.get("repository")
        dep = cleaned.get("dependency")
        if dep is not None and repo is not None and dep.repository_id != repo.id:
            self.add_error(
                "dependency",
                "Selected dependency must belong to the same repository as the alert.",
            )
        return cleaned


@admin.register(SecurityAlert)
class SecurityAlertAdmin(admin.ModelAdmin):
    form = SecurityAlertAdminForm
    list_display = ("advisory_id", "repository", "package_name", "severity", "status")
    list_filter = ("severity", "status", "ecosystem")


admin.site.register(TrackedRepository)
admin.site.register(PackageDependency)
admin.site.register(EndpointMonitor)
