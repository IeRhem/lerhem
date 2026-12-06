import logging
from .models import EndpointMonitor, TrackedRepository
from .scanner import (
    check_endpoint_monitor,
    scan_repository,
    sync_project_uptime_monitors,
)

logger = logging.getLogger(__name__)


def _run_bulk_repo_scan(monitored_qs) -> dict[str, int]:
    scanned = 0
    incomplete = 0
    failed = 0
    for repo in monitored_qs:
        try:
            res = scan_repository(repo)
            if res.get("incomplete"):
                incomplete += 1
            else:
                scanned += 1
        except Exception as exc:
            logger.warning("Scheduled scan failed for %s: %s", repo.full_name, exc)
            failed += 1
    return {"scanned": scanned, "incomplete": incomplete, "failed": failed}


def scan_all_monitored_repositories() -> dict[str, int]:
    monitored = TrackedRepository.objects.filter(
        is_monitored=True, auto_scan_enabled=True, is_archived=False
    )
    return _run_bulk_repo_scan(monitored)


def scan_all_manual_monitored_repositories() -> dict[str, int]:
    monitored = TrackedRepository.objects.filter(
        is_monitored=True, is_archived=False
    )
    return _run_bulk_repo_scan(monitored)


def check_all_uptime_monitors() -> dict[str, int]:
    sync_failed = 0
    try:
        sync_project_uptime_monitors()
    except Exception as exc:
        logger.warning("Project uptime monitor sync failed: %s", exc)
        sync_failed = 1

    monitors = EndpointMonitor.objects.filter(is_active=True)
    checked = 0
    down = 0
    errors = 0
    for monitor in monitors:
        try:
            updated = check_endpoint_monitor(monitor)
            checked += 1
            if updated.is_up is False:
                down += 1
        except Exception as exc:
            logger.warning("Uptime check failed for %s: %s", monitor.url, exc)
            errors += 1
    return {
        "checked": checked,
        "down": down,
        "errors": errors,
        "sync_failed": sync_failed,
    }
