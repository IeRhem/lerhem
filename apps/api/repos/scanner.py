from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone as dt_timezone
import json
import logging
import re
import socket
import ssl
import time
import tomllib
from urllib.parse import urlparse
import httpx
from django.utils import timezone

from config.github import (
    GITHUB_API_BASE,
    _github_headers,
    _raise_for_github_status,
    list_github_repositories,
)
from notifications.dispatcher import notify_admins
from notifications.models import NotificationCategory, NotificationSeverity
from projects.models import Project
from .models import (
    AlertSeverity,
    AlertSource,
    AlertStatus,
    EndpointEnvironment,
    EndpointMonitor,
    PackageDependency,
    PackageEcosystem,
    RepoScanStatus,
    SecurityAlert,
    TrackedRepository,
    UpdateType,
)

logger = logging.getLogger(__name__)

SKIP_PATH_SEGMENTS = {
    "node_modules",
    ".venv",
    "venv",
    ".next",
    "dist",
    "build",
    "vendor",
    "__pycache__",
    ".turbo",
    ".git",
    "target",
}

SEVERITY_RANK = {
    AlertSeverity.NONE: 0,
    AlertSeverity.LOW: 1,
    AlertSeverity.MODERATE: 2,
    AlertSeverity.HIGH: 3,
    AlertSeverity.CRITICAL: 4,
}

_SEMVER_RE = re.compile(r"(\d+)(?:\.(\d+))?(?:\.(\d+))?")
_PEP508_RE = re.compile(
    r"^\s*([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]*\])?\s*(?:([><=!~]+)\s*([^;,\s]+))?"
)


@dataclass
class ParsedDependency:
    ecosystem: str
    manifest_path: str
    name: str
    current_version: str
    is_dev: bool


def normalize_version_string(raw: str) -> str:
    cleaned = (raw or "").strip()
    if not cleaned:
        return ""
    cleaned = cleaned.split(",")[0].strip()
    cleaned = re.sub(r"^[~^=<>!v\s]+", "", cleaned).strip()
    match = _SEMVER_RE.match(cleaned)
    if not match:
        return ""
    major = int(match.group(1))
    minor = int(match.group(2) or 0)
    patch = int(match.group(3) or 0)
    return f"{major}.{minor}.{patch}"


def parse_semver_tuple(version: str) -> tuple[int, int, int] | None:
    match = _SEMVER_RE.search(version or "")
    if not match:
        return None
    return (
        int(match.group(1)),
        int(match.group(2) or 0),
        int(match.group(3) or 0),
    )


def classify_update(current: str, latest: str) -> str:
    curr_t = parse_semver_tuple(current)
    lat_t = parse_semver_tuple(latest)
    if curr_t is None or lat_t is None:
        return UpdateType.UNKNOWN
    if lat_t <= curr_t:
        return UpdateType.NONE
    if lat_t[0] > curr_t[0]:
        return UpdateType.MAJOR
    if lat_t[1] > curr_t[1]:
        return UpdateType.MINOR
    return UpdateType.PATCH


def parse_package_json(content: str, manifest_path: str) -> list[ParsedDependency]:
    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        return []
    if not isinstance(data, dict):
        return []

    deps: list[ParsedDependency] = []
    for section, is_dev in (("dependencies", False), ("devDependencies", True)):
        block = data.get(section)
        if not isinstance(block, dict):
            continue
        for pkg_name, raw_spec in block.items():
            if not isinstance(pkg_name, str) or not isinstance(raw_spec, str):
                continue
            spec = raw_spec.strip()
            if spec.startswith(("workspace:", "file:", "link:", "git+", "http://", "https://")):
                continue
            deps.append(
                ParsedDependency(
                    ecosystem=PackageEcosystem.NPM,
                    manifest_path=manifest_path,
                    name=pkg_name.strip(),
                    current_version=normalize_version_string(spec) or spec[:60],
                    is_dev=is_dev,
                )
            )
    return deps


def _parse_pep508_item(raw: str) -> tuple[str, str] | None:
    line = raw.split("#", 1)[0].strip()
    if not line or line.startswith(("-", "git+", "http://", "https://")):
        return None
    match = _PEP508_RE.match(line)
    if not match:
        return None
    name = match.group(1).strip().lower()
    raw_ver = (match.group(3) or "").strip()
    return name, normalize_version_string(raw_ver) or raw_ver[:60]


def parse_pyproject_toml(content: str, manifest_path: str) -> list[ParsedDependency]:
    try:
        data = tomllib.loads(content)
    except Exception:
        return []
    deps: list[ParsedDependency] = []
    project_block = data.get("project") if isinstance(data.get("project"), dict) else {}
    for item in project_block.get("dependencies") or []:
        if isinstance(item, str):
            parsed = _parse_pep508_item(item)
            if parsed:
                deps.append(
                    ParsedDependency(
                        ecosystem=PackageEcosystem.PYPI,
                        manifest_path=manifest_path,
                        name=parsed[0],
                        current_version=parsed[1],
                        is_dev=False,
                    )
                )
    opt_deps = project_block.get("optional-dependencies")
    if isinstance(opt_deps, dict):
        for group_items in opt_deps.values():
            if not isinstance(group_items, list):
                continue
            for item in group_items:
                if isinstance(item, str):
                    parsed = _parse_pep508_item(item)
                    if parsed:
                        deps.append(
                            ParsedDependency(
                                ecosystem=PackageEcosystem.PYPI,
                                manifest_path=manifest_path,
                                name=parsed[0],
                                current_version=parsed[1],
                                is_dev=True,
                            )
                        )
    return deps


def parse_requirements_txt(content: str, manifest_path: str) -> list[ParsedDependency]:
    deps: list[ParsedDependency] = []
    is_dev = "dev" in manifest_path.lower() or "test" in manifest_path.lower()
    for raw_line in content.splitlines():
        parsed = _parse_pep508_item(raw_line)
        if parsed:
            deps.append(
                ParsedDependency(
                    ecosystem=PackageEcosystem.PYPI,
                    manifest_path=manifest_path,
                    name=parsed[0],
                    current_version=parsed[1],
                    is_dev=is_dev,
                )
            )
    return deps


def _is_manifest_path(path: str) -> bool:
    parts = [p for p in path.split("/") if p]
    if any(seg in SKIP_PATH_SEGMENTS for seg in parts[:-1]):
        return False
    filename = parts[-1].lower() if parts else ""
    if filename in {"package.json", "pyproject.toml"}:
        return True
    if filename.startswith("requirements") and filename.endswith(".txt"):
        return True
    return False


def fetch_repo_manifests(full_name: str, default_branch: str) -> list[ParsedDependency]:
    branch = (default_branch or "main").strip()
    tree_resp = httpx.get(
        f"{GITHUB_API_BASE}/repos/{full_name}/git/trees/{branch}",
        params={"recursive": "1"},
        headers=_github_headers(),
        timeout=12.0,
    )
    _raise_for_github_status(tree_resp, f"repository tree for {full_name}")
    tree_payload = tree_resp.json()
    entries = tree_payload.get("tree") if isinstance(tree_payload, dict) else []
    manifest_paths = [
        item["path"]
        for item in entries
        if isinstance(item, dict)
        and item.get("type") == "blob"
        and isinstance(item.get("path"), str)
        and _is_manifest_path(item["path"])
    ][:25]

    all_deps: list[ParsedDependency] = []
    for mpath in manifest_paths:
        raw_resp = httpx.get(
            f"{GITHUB_API_BASE}/repos/{full_name}/contents/{mpath}",
            params={"ref": branch},
            headers=_github_headers(accept="application/vnd.github.raw+json"),
            timeout=10.0,
        )
        if raw_resp.status_code != 200:
            continue
        text = raw_resp.text
        lower_name = mpath.rsplit("/", 1)[-1].lower()
        if lower_name == "package.json":
            all_deps.extend(parse_package_json(text, mpath))
        elif lower_name == "pyproject.toml":
            all_deps.extend(parse_pyproject_toml(text, mpath))
        else:
            all_deps.extend(parse_requirements_txt(text, mpath))
    return all_deps


def _extract_osv_severity(vuln: dict) -> str:
    db_specific = vuln.get("database_specific")
    if isinstance(db_specific, dict):
        sev = str(db_specific.get("severity") or "").upper()
        if sev in {"CRITICAL", "HIGH", "MODERATE", "LOW"}:
            return sev
        if sev == "MEDIUM":
            return AlertSeverity.MODERATE
    for sev_item in vuln.get("severity") or []:
        if not isinstance(sev_item, dict):
            continue
        score_str = str(sev_item.get("score") or "")
        try:
            score = float(score_str)
            if score >= 9.0:
                return AlertSeverity.CRITICAL
            if score >= 7.0:
                return AlertSeverity.HIGH
            if score >= 4.0:
                return AlertSeverity.MODERATE
            return AlertSeverity.LOW
        except ValueError:
            pass
    return AlertSeverity.MODERATE


def _extract_fixed_version(vuln: dict) -> str:
    for affected in vuln.get("affected") or []:
        if not isinstance(affected, dict):
            continue
        for rng in affected.get("ranges") or []:
            if not isinstance(rng, dict):
                continue
            for evt in rng.get("events") or []:
                if isinstance(evt, dict) and evt.get("fixed"):
                    return str(evt["fixed"])[:80]
    return ""


def _extract_reference_url(vuln: dict, advisory_id: str) -> str:
    for ref in vuln.get("references") or []:
        if isinstance(ref, dict) and isinstance(ref.get("url"), str):
            url = ref["url"].strip()
            if url.startswith(("https://", "http://")):
                return url[:200]
    return f"https://osv.dev/vulnerability/{advisory_id}"


def query_osv_vulnerabilities(
    deps: list[ParsedDependency],
) -> dict[tuple[str, str], list[dict]]:
    """Query OSV.dev batch API for unique (ecosystem, name, version) tuples."""
    unique_queries: list[tuple[str, str, str]] = []
    seen: set[tuple[str, str, str]] = set()
    for dep in deps:
        ver = normalize_version_string(dep.current_version)
        if not ver:
            continue
        key = (dep.ecosystem, dep.name, ver)
        if key not in seen:
            seen.add(key)
            unique_queries.append(key)

    findings: dict[tuple[str, str], list[dict]] = {}
    if not unique_queries:
        return findings

    for start in range(0, len(unique_queries), 100):
        chunk = unique_queries[start : start + 100]
        payload = {
            "queries": [
                {
                    "package": {"name": name, "ecosystem": eco},
                    "version": ver,
                }
                for eco, name, ver in chunk
            ]
        }
        try:
            resp = httpx.post(
                "https://api.osv.dev/v1/querybatch",
                json=payload,
                timeout=12.0,
            )
            if resp.status_code != 200:
                continue
            results = resp.json().get("results") or []
        except Exception as exc:
            logger.warning("OSV.dev querybatch failed: %s", exc)
            continue

        for (eco, name, ver), res_item in zip(chunk, results):
            vulns = res_item.get("vulns") if isinstance(res_item, dict) else None
            if not vulns:
                continue
            pkg_findings = findings.setdefault((eco, name), [])
            for stub in vulns[:5]:
                advisory_id = str(stub.get("id") or "").strip()
                if not advisory_id:
                    continue
                detail = stub
                if not detail.get("summary") and not detail.get("affected"):
                    try:
                        d_resp = httpx.get(
                            f"https://api.osv.dev/v1/vulns/{advisory_id}",
                            timeout=6.0,
                        )
                        if d_resp.status_code == 200:
                            detail = d_resp.json()
                    except Exception:
                        pass
                pkg_findings.append(
                    {
                        "advisory_id": advisory_id,
                        "severity": _extract_osv_severity(detail),
                        "title": (
                            str(detail.get("summary") or "").strip()
                            or f"Vulnerability {advisory_id} in {name}"
                        )[:280],
                        "summary": str(detail.get("details") or detail.get("summary") or "")[:1500],
                        "affected_version": ver,
                        "fixed_version": _extract_fixed_version(detail),
                        "reference_url": _extract_reference_url(detail, advisory_id),
                    }
                )
    return findings


def fetch_latest_registry_version(ecosystem: str, package_name: str) -> str:
    try:
        if ecosystem == PackageEcosystem.NPM:
            resp = httpx.get(
                f"https://registry.npmjs.org/{package_name}/latest",
                timeout=5.0,
            )
            if resp.status_code == 200:
                return str(resp.json().get("version") or "").strip()[:80]
        elif ecosystem == PackageEcosystem.PYPI:
            resp = httpx.get(
                f"https://pypi.org/pypi/{package_name}/json",
                timeout=5.0,
            )
            if resp.status_code == 200:
                info = resp.json().get("info") or {}
                return str(info.get("version") or "").strip()[:80]
    except Exception:
        return ""
    return ""


def sync_tracked_repositories(*, include_forks: bool = False) -> list[TrackedRepository]:
    _authenticated, _username, raw_repos = list_github_repositories(
        include_forks=include_forks
    )
    synced: list[TrackedRepository] = []
    for item in raw_repos:
        repo, _created = TrackedRepository.objects.update_or_create(
            full_name=item["full_name"],
            defaults={
                "github_id": item["id"],
                "name": item["name"],
                "description": item["description"],
                "html_url": item["html_url"],
                "homepage": item["homepage"],
                "default_branch": item["default_branch"] or "main",
                "primary_language": item["language"],
                "is_private": item["private"],
                "is_archived": item["archived"],
                "stargazers_count": item["stargazers_count"],
                "pushed_at": item["pushed_at"],
            },
        )
        synced.append(repo)
    return synced


def scan_repository(
    repo: TrackedRepository,
    *,
    check_versions: bool = True,
    check_vulns: bool = True,
) -> dict[str, int]:
    now = timezone.now()
    try:
        parsed_deps = fetch_repo_manifests(repo.full_name, repo.default_branch)
    except Exception as exc:
        repo.last_scanned_at = now
        repo.last_scan_status = RepoScanStatus.ERROR
        repo.last_scan_error = str(exc)[:500]
        repo.save(update_fields=["last_scanned_at", "last_scan_status", "last_scan_error", "updated_at"])
        raise

    osv_map = query_osv_vulnerabilities(parsed_deps) if check_vulns else {}

    latest_cache: dict[tuple[str, str], str] = {}
    if check_versions:
        unique_pkgs = list({(d.ecosystem, d.name) for d in parsed_deps})[:60]
        for eco, name in unique_pkgs:
            latest_cache[(eco, name)] = fetch_latest_registry_version(eco, name)

    seen_dep_keys: set[tuple[str, str, str]] = set()
    active_alert_keys: set[tuple[str, str]] = set()
    new_critical_or_high: list[SecurityAlert] = []
    major_upgrades: list[str] = []

    for dep in parsed_deps:
        key = (dep.ecosystem, dep.manifest_path, dep.name)
        seen_dep_keys.add(key)

        latest = latest_cache.get((dep.ecosystem, dep.name), "")
        update_type = classify_update(dep.current_version, latest) if latest else UpdateType.UNKNOWN
        pkg_vulns = osv_map.get((dep.ecosystem, dep.name), [])
        highest_sev = AlertSeverity.NONE
        for v in pkg_vulns:
            sev = v["severity"]
            if SEVERITY_RANK.get(sev, 0) > SEVERITY_RANK.get(highest_sev, 0):
                highest_sev = sev

        dep_obj, _ = PackageDependency.objects.update_or_create(
            repository=repo,
            ecosystem=dep.ecosystem,
            manifest_path=dep.manifest_path,
            name=dep.name,
            defaults={
                "current_version": dep.current_version,
                "latest_version": latest,
                "update_type": update_type,
                "is_dev": dep.is_dev,
                "is_vulnerable": bool(pkg_vulns),
                "highest_severity": highest_sev,
                "last_checked_at": now,
            },
        )
        if update_type == UpdateType.MAJOR and not dep.is_dev:
            major_upgrades.append(f"{dep.name} ({dep.current_version} → {latest})")

        for v in pkg_vulns:
            alert_key = (v["advisory_id"], dep.name)
            active_alert_keys.add(alert_key)
            alert_obj, created = SecurityAlert.objects.get_or_create(
                repository=repo,
                advisory_id=v["advisory_id"],
                package_name=dep.name,
                defaults={
                    "dependency": dep_obj,
                    "source": AlertSource.OSV,
                    "ecosystem": dep.ecosystem,
                    "severity": v["severity"],
                    "title": v["title"],
                    "summary": v["summary"],
                    "affected_version": v["affected_version"],
                    "fixed_version": v["fixed_version"],
                    "reference_url": v["reference_url"],
                    "status": AlertStatus.OPEN,
                },
            )
            if not created:
                changed_fields = []
                if alert_obj.dependency_id != dep_obj.id:
                    alert_obj.dependency = dep_obj
                    changed_fields.append("dependency")
                if alert_obj.status == AlertStatus.RESOLVED:
                    alert_obj.status = AlertStatus.OPEN
                    alert_obj.resolved_at = None
                    changed_fields.extend(["status", "resolved_at"])
                elif (
                    alert_obj.status == AlertStatus.SNOOZED
                    and alert_obj.snoozed_until
                    and alert_obj.snoozed_until <= now
                ):
                    alert_obj.status = AlertStatus.OPEN
                    alert_obj.snoozed_until = None
                    changed_fields.extend(["status", "snoozed_until"])
                if changed_fields:
                    alert_obj.save(update_fields=[*changed_fields, "updated_at"])

            if alert_obj.status == AlertStatus.OPEN and alert_obj.notified_at is None:
                if alert_obj.severity in {AlertSeverity.CRITICAL, AlertSeverity.HIGH}:
                    new_critical_or_high.append(alert_obj)

    # Prune dependencies removed from repo manifests
    for existing in repo.dependencies.all():
        if (existing.ecosystem, existing.manifest_path, existing.name) not in seen_dep_keys:
            existing.delete()

    # Auto-resolve alerts no longer present
    for existing_alert in repo.alerts.filter(status=AlertStatus.OPEN):
        if (existing_alert.advisory_id, existing_alert.package_name) not in active_alert_keys:
            existing_alert.status = AlertStatus.RESOLVED
            existing_alert.resolved_at = now
            existing_alert.save(update_fields=["status", "resolved_at", "updated_at"])

    # Deduplicated security notifications
    if new_critical_or_high:
        has_critical = any(a.severity == AlertSeverity.CRITICAL for a in new_critical_or_high)
        lines = [
            f"• [{a.severity}] {a.package_name} ({a.advisory_id})"
            + (f" — fix: {a.fixed_version}" if a.fixed_version else "")
            for a in new_critical_or_high[:8]
        ]
        notify_admins(
            category=NotificationCategory.SECURITY_ALERT,
            severity=(
                NotificationSeverity.CRITICAL
                if has_critical
                else NotificationSeverity.WARNING
            ),
            title=f"{len(new_critical_or_high)} vulnerable package(s) in {repo.full_name}",
            body="\n".join(lines),
            action_url="/repos?tab=alerts",
        )
        SecurityAlert.objects.filter(
            id__in=[a.id for a in new_critical_or_high]
        ).update(notified_at=now)

    if major_upgrades and repo.last_scanned_at is None:
        notify_admins(
            category=NotificationCategory.DEPENDENCY_UPGRADE,
            severity=NotificationSeverity.INFO,
            title=f"{len(major_upgrades)} major package upgrade(s) available in {repo.full_name}",
            body=", ".join(major_upgrades[:6]),
            action_url="/repos",
        )

    repo.last_scanned_at = now
    repo.last_scan_status = RepoScanStatus.OK
    repo.last_scan_error = ""
    repo.save(update_fields=["last_scanned_at", "last_scan_status", "last_scan_error", "updated_at"])

    return {
        "dependencies_found": len(parsed_deps),
        "new_alerts": len(new_critical_or_high),
        "major_upgrades": len(major_upgrades),
    }


def _check_ssl_days_remaining(hostname: str, port: int = 443) -> int | None:
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((hostname, port), timeout=5.0) as sock:
            with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
        not_after = cert.get("notAfter") if isinstance(cert, dict) else None
        if not not_after:
            return None
        expiry = datetime.strptime(not_after, "%b %d %H:%M:%S %Y %Z").replace(
            tzinfo=dt_timezone.utc
        )
        delta = expiry - datetime.now(dt_timezone.utc)
        return delta.days
    except Exception:
        return None


def sync_project_uptime_monitors() -> list[EndpointMonitor]:
    synced: list[EndpointMonitor] = []
    for project in Project.objects.select_related("organization").all():
        for url_value, env, suffix in (
            (project.production_url.strip(), EndpointEnvironment.PRODUCTION, "Production"),
            (project.staging_url.strip(), EndpointEnvironment.STAGING, "Staging"),
        ):
            if not url_value:
                continue
            monitor, _ = EndpointMonitor.objects.update_or_create(
                url=url_value,
                defaults={
                    "project": project,
                    "label": f"{project.name} ({suffix})"[:180],
                    "environment": env,
                },
            )
            synced.append(monitor)
    return synced


def check_endpoint_monitor(monitor: EndpointMonitor) -> EndpointMonitor:
    now = timezone.now()
    was_up = monitor.is_up
    start = time.monotonic()
    status_code: int | None = None
    is_up = False
    error_msg = ""
    ssl_days: int | None = None

    try:
        resp = httpx.get(
            monitor.url,
            follow_redirects=True,
            timeout=8.0,
            headers={"User-Agent": "leRhem-Uptime-Watchdog/1.0"},
        )
        status_code = resp.status_code
        is_up = 200 <= resp.status_code < 400
        if not is_up:
            error_msg = f"HTTP {resp.status_code}"
    except Exception as exc:
        error_msg = str(exc)[:280]
        is_up = False

    latency_ms = max(1, int((time.monotonic() - start) * 1000))

    parsed_url = urlparse(monitor.url)
    if parsed_url.scheme == "https" and parsed_url.hostname:
        ssl_days = _check_ssl_days_remaining(
            parsed_url.hostname, parsed_url.port or 443
        )

    monitor.last_status_code = status_code
    monitor.last_latency_ms = latency_ms
    monitor.is_up = is_up
    monitor.ssl_days_remaining = ssl_days
    monitor.last_error = error_msg
    monitor.consecutive_failures = 0 if is_up else monitor.consecutive_failures + 1
    monitor.last_checked_at = now
    monitor.save(
        update_fields=[
            "last_status_code",
            "last_latency_ms",
            "is_up",
            "ssl_days_remaining",
            "last_error",
            "consecutive_failures",
            "last_checked_at",
            "updated_at",
        ]
    )

    if not is_up and (was_up is True or monitor.consecutive_failures == 1):
        notify_admins(
            category=NotificationCategory.SECURITY_ALERT,
            severity=NotificationSeverity.CRITICAL,
            title=f"Endpoint DOWN: {monitor.label}",
            body=f"{monitor.url} failed health check ({error_msg or 'unreachable'}).",
            action_url="/repos?tab=uptime",
        )
    elif ssl_days is not None and ssl_days <= 14:
        notify_admins(
            category=NotificationCategory.SECURITY_ALERT,
            severity=NotificationSeverity.WARNING,
            title=f"SSL expiring soon: {monitor.label}",
            body=f"TLS certificate for {monitor.url} expires in {ssl_days} day(s).",
            action_url="/repos?tab=uptime",
        )

    return monitor
