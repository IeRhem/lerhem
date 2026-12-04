import logging
from .models import EndpointMonitor, TrackedRepository
from .scanner import (
    check_endpoint_monitor,
    scan_repository,
    sync_project_uptime_monitors,
)

logger = logging.getLogger(__name__)


def scan_all_monitored_repositories() -> dict[str, int]:
    monitored = TrackedRepository.objects.filter(
        is_monitored=True, auto_scan_enabled=True, is_archived=False
    )
    scanned = 0
    failed = 0
    for repo in monitored:
        try:
            scan_repository(repo)
            scanned += 1
        except Exception as exc:
            logger.warning("Scheduled scan failed for %s: %s", repo.full_name, exc)
            failed += 1
    return {"scanned": scanned, "failed": failed}


def check_all_uptime_monitors() -> dict[str, int]:
    sync_project_uptime_monitors()
    monitors = EndpointMonitor.objects.filter(is_active=True)
    checked = 0
    down = 0
    for monitor in monitors:
        try:
            updated = check_endpoint_monitor(monitor)
            checked += 1
            if updated.is_up is False:
                down += 1
        except Exception as exc:
            logger.warning("Uptime check failed for %s: %s", monitor.url, exc)
            down += 1
    return {"checked": checked, "down": down}
