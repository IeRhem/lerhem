from datetime import timedelta
from uuid import UUID
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router
from ninja.errors import HttpError

from config.auth import admin_auth
from projects.models import Project
from .models import (
    AlertSeverity,
    AlertStatus,
    EndpointEnvironment,
    EndpointMonitor,
    SecurityAlert,
    TrackedRepository,
    UpdateType,
)
from .scanner import (
    check_endpoint_monitor,
    scan_repository,
    sync_project_uptime_monitors,
    sync_tracked_repositories,
)
from .schemas import (
    EndpointMonitorCreateIn,
    EndpointMonitorOut,
    PackageDependencyOut,
    RepoScanResultOut,
    RepoSyncOut,
    ScanAllReposOut,
    SecurityAlertOut,
    SecurityAlertUpdateIn,
    TrackedRepositoryDetailOut,
    TrackedRepositorySummaryOut,
    TrackedRepositoryUpdateIn,
)

admin_repos_router = Router(tags=["Admin Repos & Watchdog"], auth=admin_auth)


def _linked_projects_map() -> dict[str, list[str]]:
    mapping: dict[str, list[str]] = {}
    for proj in Project.objects.exclude(repo_full_name="").only("name", "repo_full_name"):
        key = proj.repo_full_name.strip().lower()
        mapping.setdefault(key, []).append(proj.name)
    return mapping


def _serialize_alert(alert: SecurityAlert) -> SecurityAlertOut:
    return SecurityAlertOut(
        id=alert.id,
        repository_id=alert.repository_id,
        repository_full_name=alert.repository.full_name,
        advisory_id=alert.advisory_id,
        source=alert.source,
        package_name=alert.package_name,
        ecosystem=alert.ecosystem,
        severity=alert.severity,
        title=alert.title,
        summary=alert.summary,
        affected_version=alert.affected_version,
        fixed_version=alert.fixed_version,
        reference_url=alert.reference_url,
        status=alert.status,
        snoozed_until=alert.snoozed_until,
        first_seen_at=alert.first_seen_at,
        resolved_at=alert.resolved_at,
    )


def _serialize_repo_summary(
    repo: TrackedRepository,
    project_map: dict[str, list[str]],
) -> TrackedRepositorySummaryOut:
    deps = list(repo.dependencies.all())
    open_alerts = [a for a in repo.alerts.all() if a.status == AlertStatus.OPEN]
    outdated = sum(
        1
        for d in deps
        if d.update_type in {UpdateType.PATCH, UpdateType.MINOR, UpdateType.MAJOR}
    )
    major = sum(1 for d in deps if d.update_type == UpdateType.MAJOR)
    vulnerable = sum(1 for d in deps if d.is_vulnerable)
    crit_high = sum(
        1
        for a in open_alerts
        if a.severity in {AlertSeverity.CRITICAL, AlertSeverity.HIGH}
    )
    return TrackedRepositorySummaryOut(
        id=repo.id,
        full_name=repo.full_name,
        name=repo.name,
        description=repo.description,
        html_url=repo.html_url,
        homepage=repo.homepage,
        default_branch=repo.default_branch,
        primary_language=repo.primary_language,
        is_private=repo.is_private,
        is_archived=repo.is_archived,
        stargazers_count=repo.stargazers_count,
        pushed_at=repo.pushed_at,
        is_monitored=repo.is_monitored,
        auto_scan_enabled=repo.auto_scan_enabled,
        last_scanned_at=repo.last_scanned_at,
        last_scan_status=repo.last_scan_status,
        last_scan_error=repo.last_scan_error,
        total_dependencies=len(deps),
        outdated_dependencies=outdated,
        major_upgrades_count=major,
        vulnerable_dependencies=vulnerable,
        open_alerts_count=len(open_alerts),
        critical_or_high_alerts_count=crit_high,
        linked_project_names=project_map.get(repo.full_name.lower(), []),
    )


def _serialize_monitor(monitor: EndpointMonitor) -> EndpointMonitorOut:
    return EndpointMonitorOut(
        id=monitor.id,
        project_id=monitor.project_id,
        project_name=monitor.project.name if monitor.project_id and monitor.project else "",
        label=monitor.label,
        url=monitor.url,
        environment=monitor.environment,
        is_active=monitor.is_active,
        last_status_code=monitor.last_status_code,
        last_latency_ms=monitor.last_latency_ms,
        is_up=monitor.is_up,
        ssl_days_remaining=monitor.ssl_days_remaining,
        last_error=monitor.last_error,
        consecutive_failures=monitor.consecutive_failures,
        last_checked_at=monitor.last_checked_at,
    )


@admin_repos_router.get(
    "/repos",
    response=list[TrackedRepositorySummaryOut],
    operation_id="adminListTrackedRepos",
)
def list_tracked_repos(request):
    repos = TrackedRepository.objects.prefetch_related("dependencies", "alerts").all()
    project_map = _linked_projects_map()
    return [_serialize_repo_summary(repo, project_map) for repo in repos]


@admin_repos_router.post(
    "/repos/sync",
    response=RepoSyncOut,
    operation_id="adminSyncTrackedRepos",
)
def sync_repos_endpoint(request, include_forks: bool = False):
    synced = sync_tracked_repositories(include_forks=include_forks)
    repos = TrackedRepository.objects.prefetch_related("dependencies", "alerts").all()
    project_map = _linked_projects_map()
    return RepoSyncOut(
        synced_count=len(synced),
        repos=[_serialize_repo_summary(repo, project_map) for repo in repos],
    )


@admin_repos_router.post(
    "/repos/scan-all",
    response=ScanAllReposOut,
    operation_id="adminScanAllTrackedRepos",
)
def scan_all_repos_endpoint(request):
    monitored = TrackedRepository.objects.filter(is_monitored=True, is_archived=False)
    scanned = 0
    failed = 0
    total_new_alerts = 0
    for repo in monitored:
        try:
            res = scan_repository(repo)
            scanned += 1
            total_new_alerts += res["new_alerts"]
        except Exception:
            failed += 1
    return ScanAllReposOut(
        scanned_count=scanned,
        failed_count=failed,
        total_new_alerts=total_new_alerts,
    )


@admin_repos_router.get(
    "/repos/alerts",
    response=list[SecurityAlertOut],
    operation_id="adminListSecurityAlerts",
)
def list_security_alerts(request, status: str = ""):
    qs = SecurityAlert.objects.select_related("repository").all()
    if status and status in AlertStatus.values:
        qs = qs.filter(status=status)
    return [_serialize_alert(a) for a in qs]


@admin_repos_router.patch(
    "/repos/alerts/{alert_id}",
    response=SecurityAlertOut,
    operation_id="adminUpdateSecurityAlert",
)
def update_security_alert(request, alert_id: UUID, payload: SecurityAlertUpdateIn):
    if payload.status not in AlertStatus.values:
        raise HttpError(400, f"Invalid alert status '{payload.status}'.")
    alert = get_object_or_404(
        SecurityAlert.objects.select_related("repository"), id=alert_id
    )
    alert.status = payload.status
    if payload.status == AlertStatus.SNOOZED:
        days = payload.snooze_days or 7
        alert.snoozed_until = timezone.now() + timedelta(days=days)
    else:
        alert.snoozed_until = None
    if payload.status == AlertStatus.RESOLVED:
        alert.resolved_at = timezone.now()
    else:
        alert.resolved_at = None
    alert.save(update_fields=["status", "snoozed_until", "resolved_at", "updated_at"])
    return _serialize_alert(alert)


@admin_repos_router.get(
    "/repos/{repo_id}",
    response=TrackedRepositoryDetailOut,
    operation_id="adminGetTrackedRepo",
)
def get_tracked_repo(request, repo_id: UUID):
    repo = get_object_or_404(
        TrackedRepository.objects.prefetch_related("dependencies", "alerts"),
        id=repo_id,
    )
    project_map = _linked_projects_map()
    summary = _serialize_repo_summary(repo, project_map)
    return TrackedRepositoryDetailOut(
        **summary.dict(),
        dependencies=[
            PackageDependencyOut.from_orm(dep) for dep in repo.dependencies.all()
        ],
        alerts=[_serialize_alert(a) for a in repo.alerts.all()],
    )


@admin_repos_router.patch(
    "/repos/{repo_id}",
    response=TrackedRepositorySummaryOut,
    operation_id="adminUpdateTrackedRepo",
)
def update_tracked_repo(request, repo_id: UUID, payload: TrackedRepositoryUpdateIn):
    repo = get_object_or_404(
        TrackedRepository.objects.prefetch_related("dependencies", "alerts"),
        id=repo_id,
    )
    updates = payload.dict(exclude_unset=True)
    for field, value in updates.items():
        if value is not None:
            setattr(repo, field, value)
    if updates:
        repo.save(update_fields=[*updates.keys(), "updated_at"])
    return _serialize_repo_summary(repo, _linked_projects_map())


@admin_repos_router.post(
    "/repos/{repo_id}/scan",
    response=RepoScanResultOut,
    operation_id="adminScanTrackedRepo",
)
def scan_single_repo_endpoint(request, repo_id: UUID):
    repo = get_object_or_404(TrackedRepository, id=repo_id)
    try:
        res = scan_repository(repo)
    except HttpError:
        raise
    except Exception as exc:
        raise HttpError(502, f"Repository scan failed: {exc}") from exc
    return RepoScanResultOut(
        repository_id=repo.id,
        full_name=repo.full_name,
        dependencies_found=res["dependencies_found"],
        new_alerts=res["new_alerts"],
        major_upgrades=res["major_upgrades"],
    )


@admin_repos_router.get(
    "/uptime",
    response=list[EndpointMonitorOut],
    operation_id="adminListUptimeMonitors",
)
def list_uptime_monitors(request):
    monitors = EndpointMonitor.objects.select_related("project").all()
    return [_serialize_monitor(m) for m in monitors]


@admin_repos_router.post(
    "/uptime",
    response={201: EndpointMonitorOut},
    operation_id="adminCreateUptimeMonitor",
)
def create_uptime_monitor(request, payload: EndpointMonitorCreateIn):
    url = payload.url.strip()
    if not url.startswith(("https://", "http://")):
        raise HttpError(400, "URL must start with https:// or http://.")
    if EndpointMonitor.objects.filter(url=url).exists():
        raise HttpError(400, "An uptime monitor for this URL already exists.")
    env = (
        payload.environment
        if payload.environment in EndpointEnvironment.values
        else EndpointEnvironment.CUSTOM
    )
    project = None
    if payload.project_id:
        project = get_object_or_404(Project, id=payload.project_id)
    monitor = EndpointMonitor.objects.create(
        project=project,
        label=payload.label.strip(),
        url=url,
        environment=env,
    )
    return 201, _serialize_monitor(monitor)


@admin_repos_router.post(
    "/uptime/sync",
    response=list[EndpointMonitorOut],
    operation_id="adminSyncUptimeMonitors",
)
def sync_and_check_uptime_monitors(request):
    sync_project_uptime_monitors()
    monitors = list(
        EndpointMonitor.objects.select_related("project").filter(is_active=True)
    )
    for monitor in monitors:
        check_endpoint_monitor(monitor)
    all_monitors = EndpointMonitor.objects.select_related("project").all()
    return [_serialize_monitor(m) for m in all_monitors]


@admin_repos_router.post(
    "/uptime/{monitor_id}/check",
    response=EndpointMonitorOut,
    operation_id="adminCheckUptimeMonitor",
)
def check_single_uptime_monitor(request, monitor_id: UUID):
    monitor = get_object_or_404(
        EndpointMonitor.objects.select_related("project"), id=monitor_id
    )
    check_endpoint_monitor(monitor)
    return _serialize_monitor(monitor)


@admin_repos_router.delete(
    "/uptime/{monitor_id}",
    response={204: None},
    operation_id="adminDeleteUptimeMonitor",
)
def delete_uptime_monitor(request, monitor_id: UUID):
    monitor = get_object_or_404(EndpointMonitor, id=monitor_id)
    monitor.delete()
    return 204, None
