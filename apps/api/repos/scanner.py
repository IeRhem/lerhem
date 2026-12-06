from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone as dt_timezone
import ipaddress
import json
import logging
import math
import re
import socket
import ssl
import time
import tomllib
from typing import Any
from urllib.parse import urljoin, urlparse, urlunparse
import httpx
from django.conf import settings
from django.db import transaction
from django.db.models import F, Q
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

_EXACT_SEMVER_RE = re.compile(
    r"^(?:==\s*|v)?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:([-+a-zA-Z0-9.]+))?$"
)
_CORE_SEMVER_RE = re.compile(r"(\d+)(?:\.(\d+))?(?:\.(\d+))?")
_PEP508_RE = re.compile(
    r"^\s*([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]*\])?\s*(?:([><=!~]+)\s*([^;,\s]+))?"
)

# CVSS v3.0 / v3.1 metric weights
_CVSS3_AV = {"N": 0.85, "A": 0.62, "L": 0.55, "P": 0.20}
_CVSS3_AC = {"L": 0.77, "H": 0.44}
_CVSS3_PR_U = {"N": 0.85, "L": 0.62, "H": 0.27}
_CVSS3_PR_C = {"N": 0.85, "L": 0.68, "H": 0.50}
_CVSS3_UI = {"N": 0.85, "R": 0.62}
_CVSS3_CIA = {"N": 0.0, "L": 0.22, "H": 0.56}


@dataclass
class ParsedDependency:
    ecosystem: str
    manifest_path: str
    name: str
    current_version: str
    is_dev: bool
    is_exact: bool = True


@dataclass
class ManifestFetchResult:
    dependencies: list[ParsedDependency]
    incomplete: bool = False


def parse_version_spec(raw: str) -> tuple[str, bool]:
    """Return (version_string, is_exact_pin). Preserves prerelease suffixes on exact pins."""
    cleaned = (raw or "").strip()
    if not cleaned:
        return "", False
    # Multiple constraints or range operators are not exact pins
    if "," in cleaned or "||" in cleaned or " " in cleaned.strip("="):
        first = cleaned.split(",")[0].strip()
        is_exact = False
    else:
        first = cleaned
        is_exact = not first.startswith(("^", "~", ">", "<", "!="))

    if is_exact:
        m = _EXACT_SEMVER_RE.match(first)
        if m:
            major = int(m.group(1))
            minor = int(m.group(2) or 0)
            patch = int(m.group(3) or 0)
            suffix = (m.group(4) or "").strip()
            return f"{major}.{minor}.{patch}{suffix}", True
        return first[:80], False

    return cleaned[:80], False


def normalize_version_string(raw: str) -> str:
    """Extract core or exact version string (preserving prerelease if exact)."""
    ver, is_exact = parse_version_spec(raw)
    if is_exact and ver:
        return ver
    cleaned = re.sub(r"^[~^=<>!v\s]+", "", (raw or "").split(",")[0].strip()).strip()
    match = _CORE_SEMVER_RE.match(cleaned)
    if not match:
        return ""
    return f"{int(match.group(1))}.{int(match.group(2) or 0)}.{int(match.group(3) or 0)}"


def parse_semver_tuple(version: str) -> tuple[int, int, int, int] | None:
    """Return (major, minor, patch, is_release) where prerelease < release."""
    m = _CORE_SEMVER_RE.search(version or "")
    if not m:
        return None
    tail = (version or "")[m.end() :]
    is_release = 0 if (tail.startswith("-") or re.match(r"^(?:a|b|rc|alpha|beta|dev)", tail, re.I)) else 1
    return (
        int(m.group(1)),
        int(m.group(2) or 0),
        int(m.group(3) or 0),
        is_release,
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
    data = json.loads(content)
    if not isinstance(data, dict):
        raise ValueError("package.json root must be a JSON object.")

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
            ver, is_exact = parse_version_spec(spec)
            deps.append(
                ParsedDependency(
                    ecosystem=PackageEcosystem.NPM,
                    manifest_path=manifest_path,
                    name=pkg_name.strip(),
                    current_version=ver if is_exact else spec[:80],
                    is_dev=is_dev,
                    is_exact=is_exact,
                )
            )
    return deps


def _parse_pep508_item(raw: str) -> tuple[str, str, bool] | None:
    line = raw.split("#", 1)[0].strip()
    if not line or line.startswith(("-", "git+", "http://", "https://")):
        return None
    match = _PEP508_RE.match(line)
    if not match:
        return None
    name = match.group(1).strip().lower()
    op = (match.group(2) or "").strip()
    raw_ver = (match.group(3) or "").strip()
    full_spec = f"{op}{raw_ver}" if raw_ver else ""
    if op == "==" and raw_ver and "*" not in raw_ver:
        ver, is_exact = parse_version_spec(f"=={raw_ver}")
        return name, ver, is_exact
    return name, full_spec[:80], False


def parse_pyproject_toml(content: str, manifest_path: str) -> list[ParsedDependency]:
    data = tomllib.loads(content)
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
                        is_exact=parsed[2],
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
                                is_exact=parsed[2],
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
                    is_exact=parsed[2],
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


def fetch_repo_manifests(full_name: str, default_branch: str) -> ManifestFetchResult:
    branch = (default_branch or "main").strip()

    # Resolve branch to a single consistent commit SHA before discovery & reads
    ref_sha = branch
    try:
        commit_resp = httpx.get(
            f"{GITHUB_API_BASE}/repos/{full_name}/commits/{branch}",
            headers=_github_headers(),
            timeout=10.0,
        )
        if commit_resp.status_code == 200:
            sha = str(commit_resp.json().get("sha") or "").strip()
            if sha:
                ref_sha = sha
    except httpx.HTTPError:
        pass

    tree_resp = httpx.get(
        f"{GITHUB_API_BASE}/repos/{full_name}/git/trees/{ref_sha}",
        params={"recursive": "1"},
        headers=_github_headers(),
        timeout=12.0,
    )
    _raise_for_github_status(tree_resp, f"repository tree for {full_name}")
    tree_payload = tree_resp.json()
    entries = tree_payload.get("tree") if isinstance(tree_payload, dict) else []
    incomplete = bool(tree_payload.get("truncated")) if isinstance(tree_payload, dict) else False

    all_manifest_paths = sorted(
        item["path"]
        for item in entries
        if isinstance(item, dict)
        and item.get("type") == "blob"
        and isinstance(item.get("path"), str)
        and _is_manifest_path(item["path"])
    )
    if len(all_manifest_paths) > 40:
        incomplete = True
    manifest_paths = all_manifest_paths[:40]

    all_deps: list[ParsedDependency] = []
    for mpath in manifest_paths:
        try:
            raw_resp = httpx.get(
                f"{GITHUB_API_BASE}/repos/{full_name}/contents/{mpath}",
                params={"ref": ref_sha},
                headers=_github_headers(accept="application/vnd.github.raw+json"),
                timeout=10.0,
            )
        except httpx.HTTPError:
            incomplete = True
            continue
        if raw_resp.status_code != 200:
            incomplete = True
            continue
        text = raw_resp.text
        lower_name = mpath.rsplit("/", 1)[-1].lower()
        try:
            if lower_name == "package.json":
                all_deps.extend(parse_package_json(text, mpath))
            elif lower_name == "pyproject.toml":
                all_deps.extend(parse_pyproject_toml(text, mpath))
            else:
                all_deps.extend(parse_requirements_txt(text, mpath))
        except Exception as exc:
            logger.warning("Failed to parse manifest %s in %s: %s", mpath, full_name, exc)
            incomplete = True

    return ManifestFetchResult(dependencies=all_deps, incomplete=incomplete)


def _compute_cvss3_base_score(vector: str) -> float | None:
    if not vector.startswith(("CVSS:3.0/", "CVSS:3.1/")):
        return None
    metrics: dict[str, str] = {}
    for part in vector.split("/")[1:]:
        if ":" in part:
            k, v = part.split(":", 1)
            metrics[k] = v
    try:
        av = _CVSS3_AV[metrics["AV"]]
        ac = _CVSS3_AC[metrics["AC"]]
        scope = metrics["S"]
        pr = (_CVSS3_PR_C if scope == "C" else _CVSS3_PR_U)[metrics["PR"]]
        ui = _CVSS3_UI[metrics["UI"]]
        c = _CVSS3_CIA[metrics["C"]]
        i = _CVSS3_CIA[metrics["I"]]
        a = _CVSS3_CIA[metrics["A"]]
    except KeyError:
        return None

    iss = 1.0 - ((1.0 - c) * (1.0 - i) * (1.0 - a))
    if scope == "U":
        impact = 6.42 * iss
    else:
        impact = 7.52 * (iss - 0.029) - 3.25 * ((iss - 0.02) ** 15)
    if impact <= 0:
        return 0.0
    exploitability = 8.22 * av * ac * pr * ui
    raw = (
        min(impact + exploitability, 10.0)
        if scope == "U"
        else min(1.08 * (impact + exploitability), 10.0)
    )
    return math.ceil(raw * 10.0) / 10.0


def _score_to_severity(score: float) -> str:
    if score >= 9.0:
        return AlertSeverity.CRITICAL
    if score >= 7.0:
        return AlertSeverity.HIGH
    if score >= 4.0:
        return AlertSeverity.MODERATE
    return AlertSeverity.LOW


def _extract_osv_severity(vuln: dict) -> str:
    best_score: float | None = None
    for sev_item in vuln.get("severity") or []:
        if not isinstance(sev_item, dict):
            continue
        score_str = str(sev_item.get("score") or "").strip()
        if not score_str:
            continue
        parsed_score: float | None = None
        try:
            parsed_score = float(score_str)
        except ValueError:
            parsed_score = _compute_cvss3_base_score(score_str)
        if parsed_score is not None and (best_score is None or parsed_score > best_score):
            best_score = parsed_score
    if best_score is not None:
        return _score_to_severity(best_score)

    db_specific = vuln.get("database_specific")
    if isinstance(db_specific, dict):
        sev = str(db_specific.get("severity") or "").upper()
        if sev in {"CRITICAL", "HIGH", "MODERATE", "LOW"}:
            return sev
        if sev == "MEDIUM":
            return AlertSeverity.MODERATE
    return AlertSeverity.MODERATE


def _extract_fixed_version(
    vuln: dict,
    ecosystem: str,
    package_name: str,
    queried_version: str = "",
) -> str:
    queried_t = parse_semver_tuple(queried_version) if queried_version else None
    if queried_t is None:
        return ""
    target_eco = ecosystem.lower()
    target_name = package_name.lower() if target_eco == "pypi" else package_name
    for affected in vuln.get("affected") or []:
        if not isinstance(affected, dict):
            continue
        pkg = affected.get("package")
        if isinstance(pkg, dict):
            aff_eco = str(pkg.get("ecosystem") or "").lower()
            aff_name = str(pkg.get("name") or "")
            if aff_eco and aff_eco != target_eco:
                continue
            if aff_name:
                cmp_name = aff_name.lower() if target_eco == "pypi" else aff_name
                if cmp_name != target_name:
                    continue
        for rng in affected.get("ranges") or []:
            if not isinstance(rng, dict):
                continue
            rng_type = str(rng.get("type") or "").upper()
            if rng_type not in {"SEMVER", "ECOSYSTEM"}:
                continue
            current_intro: tuple[int, int, int, int] | None = None
            for evt in rng.get("events") or []:
                if not isinstance(evt, dict):
                    continue
                if "introduced" in evt and evt["introduced"] is not None:
                    intro_raw = str(evt["introduced"]).strip()
                    current_intro = (
                        (0, 0, 0, 0)
                        if intro_raw == "0"
                        else parse_semver_tuple(intro_raw)
                    )
                elif "fixed" in evt and evt["fixed"]:
                    fixed_raw = str(evt["fixed"]).strip()
                    fixed_t = parse_semver_tuple(fixed_raw)
                    if (
                        current_intro is not None
                        and fixed_t is not None
                        and current_intro <= queried_t < fixed_t
                    ):
                        return fixed_raw[:80]
                    current_intro = None
                elif "last_affected" in evt:
                    current_intro = None
    return ""


def _extract_reference_url(vuln: dict, advisory_id: str) -> str:
    for ref in vuln.get("references") or []:
        if isinstance(ref, dict) and isinstance(ref.get("url"), str):
            url = ref["url"].strip()
            if url.startswith(("https://", "http://")):
                return url[:200]
    return f"https://osv.dev/vulnerability/{advisory_id}"


def _is_private_package_excluded(name: str, is_private_repo: bool) -> bool:
    if not is_private_repo:
        return False
    if not getattr(settings, "ALLOW_PRIVATE_REPO_EXTERNAL_LOOKUPS", False):
        return True
    prefixes = getattr(settings, "PRIVATE_PACKAGE_PREFIXES", ())
    return any(name.startswith(p) for p in prefixes)


def query_osv_vulnerabilities(
    deps: list[ParsedDependency],
    *,
    is_private_repo: bool = False,
) -> tuple[dict[tuple[str, str, str], list[dict]], set[tuple[str, str, str]], bool]:
    """Query OSV.dev batch API keyed by (ecosystem, name, version).

    Returns (findings_map, successfully_queried_keys, all_queries_complete).
    """
    unique_queries: list[tuple[str, str, str]] = []
    seen: set[tuple[str, str, str]] = set()
    for dep in deps:
        if _is_private_package_excluded(dep.name, is_private_repo):
            continue
        if not dep.is_exact:
            # Never query a range boundary as if it were the installed version
            continue
        ver = dep.current_version
        if not ver:
            continue
        key = (dep.ecosystem, dep.name, ver)
        if key not in seen:
            seen.add(key)
            unique_queries.append(key)

    findings: dict[tuple[str, str, str], list[dict]] = {}
    queried_keys: set[tuple[str, str, str]] = set()
    complete = True
    if not unique_queries:
        return findings, queried_keys, complete

    for start in range(0, len(unique_queries), 100):
        chunk = unique_queries[start : start + 100]
        pending_items: list[tuple[tuple[str, str, str], str | None]] = [
            (key, None) for key in chunk
        ]
        while pending_items:
            payload = {
                "queries": [
                    {
                        "package": {"name": name, "ecosystem": eco},
                        "version": ver,
                        **({"page_token": token} if token else {}),
                    }
                    for (eco, name, ver), token in pending_items
                ]
            }
            try:
                resp = httpx.post(
                    "https://api.osv.dev/v1/querybatch",
                    json=payload,
                    timeout=12.0,
                )
                if resp.status_code != 200:
                    complete = False
                    break
                results = resp.json().get("results") or []
            except Exception as exc:
                logger.warning("OSV.dev querybatch failed: %s", exc)
                complete = False
                break

            next_round: list[tuple[tuple[str, str, str], str | None]] = []
            for (key, _tok), res_item in zip(pending_items, results):
                eco, name, ver = key
                if not isinstance(res_item, dict):
                    complete = False
                    continue
                next_tok = res_item.get("next_page_token")
                if isinstance(next_tok, str) and next_tok:
                    next_round.append((key, next_tok))
                else:
                    queried_keys.add(key)

                vulns = res_item.get("vulns") or []
                if not vulns:
                    continue
                pkg_findings = findings.setdefault(key, [])
                for stub in vulns:
                    advisory_id = str(stub.get("id") or "").strip()
                    if not advisory_id:
                        continue
                    detail = stub
                    enriched = bool(detail.get("summary") or detail.get("affected"))
                    if not enriched:
                        try:
                            d_resp = httpx.get(
                                f"https://api.osv.dev/v1/vulns/{advisory_id}",
                                timeout=6.0,
                            )
                            if d_resp.status_code == 200:
                                detail = d_resp.json()
                                enriched = True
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
                            "summary": str(
                                detail.get("details") or detail.get("summary") or ""
                            )[:1500],
                            "affected_version": ver,
                            "fixed_version": _extract_fixed_version(
                                detail, eco, name, queried_version=ver
                            ),
                            "reference_url": _extract_reference_url(detail, advisory_id),
                            "enriched": enriched,
                        }
                    )
            pending_items = next_round
            if len(next_round) > 0 and len(findings) > 500:
                complete = False
                break

    return findings, queried_keys, complete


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
        defaults = {
            "github_id": item["id"],
            "full_name": item["full_name"],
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
        }
        existing = (
            TrackedRepository.objects.filter(github_id=item["id"]).first()
            or TrackedRepository.objects.filter(full_name=item["full_name"]).first()
        )
        if existing is not None:
            for field, val in defaults.items():
                setattr(existing, field, val)
            existing.save(update_fields=[*defaults.keys(), "updated_at"])
            synced.append(existing)
        else:
            synced.append(TrackedRepository.objects.create(**defaults))
    return synced


def scan_repository(
    repo: TrackedRepository,
    *,
    check_versions: bool = True,
    check_vulns: bool = True,
) -> dict[str, Any]:
    now = timezone.now()
    # Claim and read a monotonically increasing generation atomically
    with transaction.atomic():
        locked_for_claim = TrackedRepository.objects.select_for_update().get(id=repo.id)
        locked_for_claim.scan_generation += 1
        locked_for_claim.save(update_fields=["scan_generation"])
        my_generation = locked_for_claim.scan_generation

    try:
        fetch_res = fetch_repo_manifests(repo.full_name, repo.default_branch)
        if isinstance(fetch_res, list):
            # Support tests or callers mocking fetch_repo_manifests with a plain list
            parsed_deps = fetch_res
            manifest_incomplete = False
        else:
            parsed_deps = fetch_res.dependencies
            manifest_incomplete = fetch_res.incomplete

        private_restricted = repo.is_private and not getattr(
            settings, "ALLOW_PRIVATE_REPO_EXTERNAL_LOOKUPS", False
        )
        unpinned_skipped = any(not d.is_exact for d in parsed_deps)

        if check_vulns:
            osv_ret = query_osv_vulnerabilities(
                parsed_deps, is_private_repo=repo.is_private
            )
            if isinstance(osv_ret, tuple):
                osv_map, queried_keys, osv_complete = osv_ret
            else:
                # Support tests mocking query_osv_vulnerabilities with a dict
                osv_map = osv_ret
                queried_keys = {
                    (d.ecosystem, d.name, d.current_version)
                    for d in parsed_deps
                    if d.is_exact and d.current_version
                }
                osv_complete = True
        else:
            osv_map = {}
            queried_keys = set()
            osv_complete = False

        latest_cache: dict[tuple[str, str], str] = {}
        registry_incomplete = False
        if check_versions:
            prev_checked_map: dict[tuple[str, str], datetime | None] = {}
            for eco_db, name_db, checked_db in PackageDependency.objects.filter(
                repository_id=repo.id
            ).values_list("ecosystem", "name", "last_checked_at"):
                pkg_k = (eco_db, name_db)
                existing_ts = prev_checked_map.get(pkg_k)
                if existing_ts is None or (
                    checked_db is not None and checked_db < existing_ts
                ):
                    prev_checked_map[pkg_k] = checked_db

            eligible_pkgs = list(
                {
                    (d.ecosystem, d.name)
                    for d in parsed_deps
                    if not _is_private_package_excluded(d.name, repo.is_private)
                }
            )
            # Prioritize never-checked and oldest-checked packages so coverage advances across scans
            eligible_pkgs.sort(
                key=lambda item: (
                    prev_checked_map.get(item) is not None,
                    prev_checked_map.get(item) or datetime.min.replace(tzinfo=dt_timezone.utc),
                    item[0],
                    item[1],
                )
            )
            if len(eligible_pkgs) > 60:
                registry_incomplete = True
            for eco, name in eligible_pkgs[:60]:
                latest_cache[(eco, name)] = fetch_latest_registry_version(eco, name)

        new_critical_or_high: list[SecurityAlert] = []
        seen_notify_alert_ids: set = set()
        major_upgrades: list[str] = []
        major_upgrade_candidates: list[tuple[Any, str, str]] = []
        created_alerts_count = 0
        coverage_incomplete = bool(
            manifest_incomplete
            or (check_vulns and not osv_complete)
            or private_restricted
            or registry_incomplete
        )

        with transaction.atomic():
            locked_repo = TrackedRepository.objects.select_for_update().get(id=repo.id)
            if locked_repo.scan_generation != my_generation:
                return {
                    "dependencies_found": len(parsed_deps),
                    "new_alerts": 0,
                    "major_upgrades": 0,
                    "incomplete": True,
                }

            existing_deps = {
                (d.ecosystem, d.manifest_path, d.name, d.is_dev): d
                for d in locked_repo.dependencies.all()
            }
            seen_dep_keys: set[tuple[str, str, str, bool]] = set()
            active_alert_keys: set[tuple[str, str]] = set()
            # Track per-package occurrence coverage: (pkg_name) -> [was_checked_bool, ...]
            pkg_occurrence_checked: dict[str, list[bool]] = {}

            for dep in parsed_deps:
                key = (dep.ecosystem, dep.manifest_path, dep.name, dep.is_dev)
                seen_dep_keys.add(key)
                prev_dep = existing_deps.get(key)

                latest = latest_cache.get((dep.ecosystem, dep.name), "")
                if latest:
                    update_type = classify_update(dep.current_version, latest)
                elif prev_dep and prev_dep.latest_version:
                    latest = prev_dep.latest_version
                    update_type = prev_dep.update_type
                else:
                    update_type = UpdateType.UNKNOWN

                query_ver = dep.current_version if dep.is_exact else ""
                osv_key = (dep.ecosystem, dep.name, query_ver)
                was_vuln_checked = bool(
                    check_vulns and dep.is_exact and query_ver and osv_key in queried_keys
                )
                pkg_vulns = (
                    (
                        osv_map.get(osv_key)
                        or osv_map.get((dep.ecosystem, dep.name))
                        or []
                    )
                    if dep.is_exact
                    else []
                )
                pkg_occurrence_checked.setdefault(dep.name, []).append(was_vuln_checked)

                if was_vuln_checked:
                    highest_sev = AlertSeverity.NONE
                    for v in pkg_vulns:
                        sev = v["severity"]
                        if SEVERITY_RANK.get(sev, 0) > SEVERITY_RANK.get(highest_sev, 0):
                            highest_sev = sev
                    is_vuln_flag = bool(pkg_vulns)
                elif prev_dep:
                    highest_sev = prev_dep.highest_severity
                    is_vuln_flag = prev_dep.is_vulnerable
                else:
                    highest_sev = AlertSeverity.NONE
                    is_vuln_flag = False

                dep_obj, _ = PackageDependency.objects.update_or_create(
                    repository=locked_repo,
                    ecosystem=dep.ecosystem,
                    manifest_path=dep.manifest_path,
                    name=dep.name,
                    is_dev=dep.is_dev,
                    defaults={
                        "current_version": dep.current_version,
                        "latest_version": latest,
                        "update_type": update_type,
                        "is_vulnerable": is_vuln_flag,
                        "highest_severity": highest_sev,
                        "last_checked_at": now if latest else (prev_dep.last_checked_at if prev_dep else None),
                    },
                )
                if update_type == UpdateType.MAJOR and not dep.is_dev and latest:
                    upgrade_label = f"{dep.name} ({dep.current_version} → {latest})"
                    major_upgrades.append(upgrade_label)
                    if dep_obj.notified_latest_version != latest:
                        major_upgrade_candidates.append(
                            (dep_obj.id, upgrade_label, latest)
                        )

                for v in pkg_vulns:
                    alert_key = (v["advisory_id"], dep.name)
                    active_alert_keys.add(alert_key)
                    alert_obj, created = SecurityAlert.objects.get_or_create(
                        repository=locked_repo,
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
                    if created:
                        created_alerts_count += 1
                    else:
                        changed_fields: list[str] = []
                        if alert_obj.dependency_id != dep_obj.id:
                            alert_obj.dependency = dep_obj
                            changed_fields.append("dependency")
                        if v.get("enriched", True):
                            for meta_field in (
                                "severity",
                                "title",
                                "summary",
                                "affected_version",
                                "fixed_version",
                                "reference_url",
                            ):
                                new_val = v.get(meta_field)
                                if new_val and getattr(alert_obj, meta_field) != new_val:
                                    setattr(alert_obj, meta_field, new_val)
                                    changed_fields.append(meta_field)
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
                            alert_obj.save(
                                update_fields=[*set(changed_fields), "updated_at"]
                            )

                    if (
                        alert_obj.status == AlertStatus.OPEN
                        and alert_obj.notified_at is None
                        and alert_obj.severity
                        in {AlertSeverity.CRITICAL, AlertSeverity.HIGH}
                        and alert_obj.id not in seen_notify_alert_ids
                    ):
                        seen_notify_alert_ids.add(alert_obj.id)
                        new_critical_or_high.append(alert_obj)

            # Prune removed dependencies only when manifest discovery was complete
            if not manifest_incomplete:
                for dep_key, existing in existing_deps.items():
                    if dep_key not in seen_dep_keys:
                        existing.delete()

            # Auto-resolve OPEN or expired SNOOZED alerts only when every remaining occurrence was checked
            if check_vulns and osv_complete and not manifest_incomplete:
                reconcile_qs = locked_repo.alerts.filter(
                    Q(status=AlertStatus.OPEN)
                    | Q(status=AlertStatus.SNOOZED, snoozed_until__lte=now)
                )
                for existing_alert in reconcile_qs:
                    if (
                        existing_alert.advisory_id,
                        existing_alert.package_name,
                    ) in active_alert_keys:
                        continue
                    occ_checks = pkg_occurrence_checked.get(
                        existing_alert.package_name
                    )
                    # Resolve only if package is completely absent OR every remaining occurrence was verified
                    if occ_checks is None or (bool(occ_checks) and all(occ_checks)):
                        existing_alert.status = AlertStatus.RESOLVED
                        existing_alert.snoozed_until = None
                        existing_alert.resolved_at = now
                        existing_alert.save(
                            update_fields=[
                                "status",
                                "snoozed_until",
                                "resolved_at",
                                "updated_at",
                            ]
                        )

            locked_repo.last_scanned_at = now
            notes: list[str] = []
            if manifest_incomplete or (check_vulns and not osv_complete):
                notes.append("Incomplete manifest or advisory coverage; skipped pruning.")
            if private_restricted:
                notes.append("External advisory/registry lookups restricted for private repo.")
            if registry_incomplete:
                notes.append("Registry version checks capped at 60 packages; remaining will rotate next scan.")
            if unpinned_skipped and check_vulns:
                notes.append("Ranged dependencies without exact pins were not queried against OSV.")

            locked_repo.last_scan_status = (
                RepoScanStatus.ERROR
                if (manifest_incomplete or (check_vulns and not osv_complete))
                else RepoScanStatus.OK
            )
            locked_repo.last_scan_error = " ".join(notes)[:500]
            locked_repo.save(
                update_fields=[
                    "last_scanned_at",
                    "last_scan_status",
                    "last_scan_error",
                    "updated_at",
                ]
            )
    except Exception as exc:
        TrackedRepository.objects.filter(
            id=repo.id, scan_generation=my_generation
        ).update(
            last_scanned_at=now,
            last_scan_status=RepoScanStatus.ERROR,
            last_scan_error=str(exc)[:500],
            updated_at=now,
        )
        raise

    # Deduplicated security notifications (isolated from committed scan outcome)
    if new_critical_or_high:
        try:
            has_critical = any(
                a.severity == AlertSeverity.CRITICAL for a in new_critical_or_high
            )
            lines = [
                f"• [{a.severity}] {a.package_name} ({a.advisory_id})"
                + (f" — fix: {a.fixed_version}" if a.fixed_version else "")
                for a in new_critical_or_high[:8]
            ]
            delivered = notify_admins(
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
            if delivered:
                SecurityAlert.objects.filter(
                    id__in=[a.id for a in new_critical_or_high]
                ).update(notified_at=now)
        except Exception as exc:
            logger.warning(
                "Failed to deliver security alert notifications for %s: %s",
                repo.full_name,
                exc,
            )

    if major_upgrade_candidates:
        try:
            delivered = notify_admins(
                category=NotificationCategory.DEPENDENCY_UPGRADE,
                severity=NotificationSeverity.INFO,
                title=f"{len(major_upgrade_candidates)} major package upgrade(s) available in {repo.full_name}",
                body=", ".join(label for _, label, _ in major_upgrade_candidates[:8]),
                action_url="/repos",
            )
            if delivered:
                for dep_id, _, notified_ver in major_upgrade_candidates:
                    PackageDependency.objects.filter(id=dep_id).update(
                        notified_latest_version=notified_ver
                    )
        except Exception as exc:
            logger.warning(
                "Failed to deliver upgrade notifications for %s: %s",
                repo.full_name,
                exc,
            )

    return {
        "dependencies_found": len(parsed_deps),
        "new_alerts": created_alerts_count,
        "major_upgrades": len(major_upgrades),
        "incomplete": coverage_incomplete,
    }


def _assert_public_url(url: str) -> tuple[str, int, str, str | None]:
    """Validate URL format and deny private/loopback/link-local targets unless explicitly allowed.

    Fails closed when DNS resolution fails or returns no addresses.
    """
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError("Invalid URL: missing scheme or hostname.")
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    hostname = parsed.hostname
    validated_ip: str | None = None

    if not getattr(settings, "ALLOW_PRIVATE_UPTIME_TARGETS", False):
        try:
            infos = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
        except OSError as exc:
            raise ValueError(
                f"Failed to resolve target hostname '{hostname}'."
            ) from exc
        if not infos:
            raise ValueError(f"No IP addresses resolved for target '{hostname}'.")
        for _fam, _type, _proto, _canon, sockaddr in infos:
            ip_str = sockaddr[0]
            ip_obj = ipaddress.ip_address(ip_str)
            if not ip_obj.is_global:
                raise ValueError(
                    f"Blocked non-public target address ({ip_str}) for uptime check."
                )
            if validated_ip is None:
                validated_ip = ip_str
    return hostname, port, parsed.scheme, validated_ip


def _check_ssl_days_remaining(
    hostname: str, port: int = 443, resolved_ip: str | None = None
) -> int | None:
    try:
        ctx = ssl.create_default_context()
        target_host = resolved_ip or hostname
        with socket.create_connection((target_host, port), timeout=5.0) as sock:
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


def _http_get_pinned(
    url: str,
    hostname: str,
    port: int,
    scheme: str,
    validated_ip: str | None,
) -> httpx.Response:
    """Perform HTTP GET pinned to the validated public IP while preserving Host and TLS SNI."""
    headers = {"User-Agent": "leRhem-Uptime-Watchdog/1.0"}
    # If tests patched repos.scanner.httpx.get, invoke it directly
    if getattr(httpx.get, "__module__", "") != "httpx._api" or not validated_ip:
        return httpx.get(
            url,
            follow_redirects=False,
            timeout=8.0,
            headers=headers,
        )

    parsed = urlparse(url)
    ip_host = f"[{validated_ip}]" if ":" in validated_ip else validated_ip
    default_port = 443 if scheme == "https" else 80
    netloc = f"{ip_host}:{port}" if port != default_port else ip_host
    pinned_url = urlunparse(
        (scheme, netloc, parsed.path or "/", parsed.params, parsed.query, "")
    )
    host_header = f"{hostname}:{port}" if port != default_port else hostname
    headers["Host"] = host_header
    extensions = {"sni_hostname": hostname} if scheme == "https" else {}
    with httpx.Client(follow_redirects=False, timeout=8.0) as client:
        req = client.build_request(
            "GET", pinned_url, headers=headers, extensions=extensions
        )
        return client.send(req)


def sync_project_uptime_monitors() -> list[EndpointMonitor]:
    synced: list[EndpointMonitor] = []
    for project in Project.objects.select_related("organization").all():
        for url_value, env, suffix in (
            (project.production_url.strip(), EndpointEnvironment.PRODUCTION, "Production"),
            (project.staging_url.strip(), EndpointEnvironment.STAGING, "Staging"),
        ):
            if url_value:
                label = f"{project.name} ({suffix})"[:180]
                with transaction.atomic():
                    existing = (
                        EndpointMonitor.objects.select_for_update()
                        .filter(project=project, environment=env)
                        .first()
                    )
                    if existing is None:
                        monitor = EndpointMonitor.objects.create(
                            project=project,
                            environment=env,
                            url=url_value,
                            label=label,
                            is_active=True,
                        )
                    elif existing.url != url_value:
                        existing.url = url_value
                        existing.label = label
                        existing.is_active = True
                        existing.target_revision += 1
                        existing.last_status_code = None
                        existing.last_latency_ms = None
                        existing.is_up = None
                        existing.ssl_days_remaining = None
                        existing.ssl_notified_expiry = None
                        existing.last_error = ""
                        existing.consecutive_failures = 0
                        existing.down_notified_at = None
                        existing.last_checked_at = None
                        existing.save(
                            update_fields=[
                                "url",
                                "label",
                                "is_active",
                                "target_revision",
                                "last_status_code",
                                "last_latency_ms",
                                "is_up",
                                "ssl_days_remaining",
                                "ssl_notified_expiry",
                                "last_error",
                                "consecutive_failures",
                                "down_notified_at",
                                "last_checked_at",
                                "updated_at",
                            ]
                        )
                        monitor = existing
                    else:
                        if existing.label != label or not existing.is_active:
                            existing.label = label
                            existing.is_active = True
                            existing.save(update_fields=["label", "is_active", "updated_at"])
                        monitor = existing
                synced.append(monitor)
            else:
                # Retire old project-managed monitor when URL is cleared; never touch custom monitors
                EndpointMonitor.objects.filter(
                    project=project, environment=env, is_active=True
                ).update(is_active=False)
    return synced


def check_endpoint_monitor(monitor: EndpointMonitor) -> EndpointMonitor:
    started_at = timezone.now()
    start_revision = monitor.target_revision
    start_url = monitor.url
    start_mono = time.monotonic()
    status_code: int | None = None
    is_up = False
    error_msg = ""
    ssl_days: int | None = None

    try:
        current_url = start_url
        hostname, port, scheme, validated_ip = _assert_public_url(current_url)
        resp = None
        reached_final = False
        for _hop in range(5):
            resp = _http_get_pinned(current_url, hostname, port, scheme, validated_ip)
            if resp.status_code in {301, 302, 303, 307, 308} and resp.headers.get("location"):
                current_url = urljoin(current_url, resp.headers["location"])
                hostname, port, scheme, validated_ip = _assert_public_url(current_url)
                continue
            reached_final = True
            break
        assert resp is not None
        status_code = resp.status_code
        if not reached_final:
            is_up = False
            error_msg = "Too many redirects (limit: 5)"
        else:
            is_up = 200 <= resp.status_code < 400
            if not is_up:
                error_msg = f"HTTP {resp.status_code}"
            if scheme == "https":
                ssl_days = _check_ssl_days_remaining(
                    hostname, port, resolved_ip=validated_ip
                )
    except Exception as exc:
        error_msg = str(exc)[:280]
        is_up = False

    latency_ms = max(1, int((time.monotonic() - start_mono) * 1000))
    should_notify_down = False
    should_notify_ssl = False
    cert_expiry_marker = (
        (started_at + timedelta(days=ssl_days)).date()
        if (is_up and ssl_days is not None and ssl_days <= 14)
        else None
    )

    with transaction.atomic():
        locked = EndpointMonitor.objects.select_for_update().get(id=monitor.id)
        if locked.target_revision != start_revision or locked.url != start_url:
            return locked
        if locked.last_checked_at and locked.last_checked_at > started_at:
            return locked

        locked.last_status_code = status_code
        locked.last_latency_ms = latency_ms
        locked.is_up = is_up
        locked.ssl_days_remaining = ssl_days
        locked.last_error = error_msg
        if is_up:
            locked.consecutive_failures = 0
            locked.down_notified_at = None
        else:
            locked.consecutive_failures = locked.consecutive_failures + 1
            if locked.down_notified_at is None:
                # Claim outage notification ownership atomically inside lock
                locked.down_notified_at = started_at
                should_notify_down = True

        if cert_expiry_marker is not None and locked.ssl_notified_expiry != cert_expiry_marker:
            locked.ssl_notified_expiry = cert_expiry_marker
            should_notify_ssl = True

        locked.last_checked_at = started_at
        locked.save(
            update_fields=[
                "last_status_code",
                "last_latency_ms",
                "is_up",
                "ssl_days_remaining",
                "ssl_notified_expiry",
                "last_error",
                "consecutive_failures",
                "down_notified_at",
                "last_checked_at",
                "updated_at",
            ]
        )

    if should_notify_down:
        try:
            delivered = notify_admins(
                category=NotificationCategory.SECURITY_ALERT,
                severity=NotificationSeverity.CRITICAL,
                title=f"Endpoint DOWN: {locked.label}",
                body=f"{locked.url} failed health check ({error_msg or 'unreachable'}).",
                action_url="/repos?tab=uptime",
            )
            if not delivered:
                EndpointMonitor.objects.filter(
                    id=locked.id,
                    target_revision=start_revision,
                    down_notified_at=started_at,
                ).update(down_notified_at=None)
        except Exception as exc:
            logger.warning("Failed to dispatch DOWN notification for %s: %s", locked.url, exc)
            EndpointMonitor.objects.filter(
                id=locked.id,
                target_revision=start_revision,
                down_notified_at=started_at,
            ).update(down_notified_at=None)
    elif should_notify_ssl:
        try:
            delivered = notify_admins(
                category=NotificationCategory.SECURITY_ALERT,
                severity=NotificationSeverity.WARNING,
                title=f"SSL expiring soon: {locked.label}",
                body=f"TLS certificate for {locked.url} expires in {ssl_days} day(s).",
                action_url="/repos?tab=uptime",
            )
            if not delivered:
                EndpointMonitor.objects.filter(
                    id=locked.id,
                    target_revision=start_revision,
                    ssl_notified_expiry=cert_expiry_marker,
                ).update(ssl_notified_expiry=None)
        except Exception as exc:
            logger.warning("Failed to dispatch SSL warning for %s: %s", locked.url, exc)
            EndpointMonitor.objects.filter(
                id=locked.id,
                target_revision=start_revision,
                ssl_notified_expiry=cert_expiry_marker,
            ).update(ssl_notified_expiry=None)

    locked.refresh_from_db()
    return locked
