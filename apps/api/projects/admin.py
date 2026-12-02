from django.contrib import admin
from .models import Milestone, Project, Task, TaskComment


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ("name", "organization", "status", "repo_full_name", "updated_at")
    list_filter = ("status",)
    search_fields = ("name", "slug", "repo_full_name")


@admin.register(Milestone)
class MilestoneAdmin(admin.ModelAdmin):
    list_display = ("title", "project", "order", "status", "due_date")
    list_filter = ("status",)


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ("title", "project", "status", "priority", "is_client_visible", "updated_at")
    list_filter = ("status", "priority", "is_client_visible")


@admin.register(TaskComment)
class TaskCommentAdmin(admin.ModelAdmin):
    list_display = ("task", "author", "created_at")
