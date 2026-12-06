from datetime import datetime
from uuid import UUID
from ninja import Schema
from pydantic import Field


class PackageDependencyOut(Schema):
    id: UUID
    ecosystem: str
    manifest_path: str
    name: str
    current_version: str
    latest_version: str
    update_type: str
    is_dev: bool
    is_vulnerable: bool
    highest_severity: str
    last_checked_at: datetime | None


class SecurityAlertOut(Schema):
    id: UUID
    repository_id: UUID
    repository_full_name: str
    advisory_id: str
    source: str
    package_name: str
    ecosystem: str
    severity: str
    title: str
    summary: str
    affected_version: str
    fixed_version: str
    reference_url: str
    status: str
    snoozed_until: datetime | None
    first_seen_at: datetime
    resolved_at: datetime | None


class SecurityAlertUpdateIn(Schema):
    status: str
    snooze_days: int | None = Field(default=None, ge=1, le=90)


class TrackedRepositorySummaryOut(Schema):
    id: UUID
    full_name: str
    name: str
    description: str
    html_url: str
    homepage: str
    default_branch: str
    primary_language: str
    is_private: bool
    is_archived: bool
    stargazers_count: int
    pushed_at: datetime | None
    is_monitored: bool
    auto_scan_enabled: bool
    last_scanned_at: datetime | None
    last_scan_status: str
    last_scan_error: str
    total_dependencies: int
    outdated_dependencies: int
    major_upgrades_count: int
    vulnerable_dependencies: int
    open_alerts_count: int
    critical_or_high_alerts_count: int
    linked_project_names: list[str]


class TrackedRepositoryDetailOut(TrackedRepositorySummaryOut):
    dependencies: list[PackageDependencyOut]
    alerts: list[SecurityAlertOut]


class TrackedRepositoryUpdateIn(Schema):
    is_monitored: bool | None = None
    auto_scan_enabled: bool | None = None


class RepoSyncOut(Schema):
    synced_count: int
    repos: list[TrackedRepositorySummaryOut]


class RepoScanResultOut(Schema):
    repository_id: UUID
    full_name: str
    dependencies_found: int
    new_alerts: int
    major_upgrades: int
    incomplete: bool = False


class ScanAllReposOut(Schema):
    scanned_count: int
    incomplete_count: int = 0
    failed_count: int
    total_new_alerts: int
    queued: bool = False


class EndpointMonitorCreateIn(Schema):
    label: str = Field(..., min_length=2, max_length=180)
    url: str = Field(..., min_length=8, max_length=500)
    environment: str = "CUSTOM"
    project_id: UUID | None = None


class EndpointMonitorOut(Schema):
    id: UUID
    project_id: UUID | None
    project_name: str
    label: str
    url: str
    environment: str
    is_active: bool
    last_status_code: int | None
    last_latency_ms: int | None
    is_up: bool | None
    ssl_days_remaining: int | None
    last_error: str
    consecutive_failures: int
    last_checked_at: datetime | None
