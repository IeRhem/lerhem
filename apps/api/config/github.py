from datetime import datetime
import re
import httpx
from django.conf import settings
from django.utils.dateparse import parse_datetime
from ninja.errors import HttpError

GITHUB_API_BASE = "https://api.github.com"
REPO_NAME_PATTERN = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")


def _github_headers(*, accept: str = "application/vnd.github+json") -> dict[str, str]:
    headers = {
        "Accept": accept,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "lerhem-api",
    }
    token = getattr(settings, "GITHUB_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _raise_for_github_status(response: httpx.Response, context: str) -> None:
    if response.status_code < 400:
        return
    if response.status_code == 401:
        raise HttpError(
            502,
            "GitHub authentication failed. Verify GITHUB_TOKEN in your environment.",
        )
    if response.status_code == 403:
        raise HttpError(
            502,
            "GitHub API rate limit or permission error. Configure GITHUB_TOKEN for authenticated access.",
        )
    if response.status_code == 404:
        raise HttpError(404, f"{context} not found or inaccessible on GitHub.")
    raise HttpError(
        502,
        f"GitHub API returned status {response.status_code} while fetching {context}.",
    )


def _normalize_repo(raw: dict) -> dict:
    pushed_raw = raw.get("pushed_at")
    pushed_at: datetime | None = (
        parse_datetime(pushed_raw) if isinstance(pushed_raw, str) else None
    )
    topics = raw.get("topics") or []
    return {
        "id": int(raw["id"]),
        "name": str(raw.get("name") or ""),
        "full_name": str(raw.get("full_name") or ""),
        "description": (raw.get("description") or "").strip(),
        "html_url": str(raw.get("html_url") or ""),
        "homepage": (raw.get("homepage") or "").strip(),
        "language": (raw.get("language") or "").strip(),
        "topics": [str(t) for t in topics if isinstance(t, str)],
        "private": bool(raw.get("private", False)),
        "fork": bool(raw.get("fork", False)),
        "archived": bool(raw.get("archived", False)),
        "stargazers_count": int(raw.get("stargazers_count") or 0),
        "default_branch": str(raw.get("default_branch") or "main"),
        "pushed_at": pushed_at,
    }


def list_github_repositories(
    *,
    include_forks: bool = False,
) -> tuple[bool, str, list[dict]]:
    token = getattr(settings, "GITHUB_TOKEN", "").strip()
    username = getattr(settings, "GITHUB_USERNAME", "IeRhem").strip() or "IeRhem"
    authenticated = bool(token)

    if authenticated:
        url = f"{GITHUB_API_BASE}/user/repos"
        params = {
            "affiliation": "owner,organization_member",
            "sort": "updated",
            "per_page": "100",
        }
    else:
        url = f"{GITHUB_API_BASE}/users/{username}/repos"
        params = {
            "type": "owner",
            "sort": "updated",
            "per_page": "100",
        }

    try:
        response = httpx.get(
            url,
            params=params,
            headers=_github_headers(),
            timeout=10.0,
        )
    except httpx.HTTPError as exc:
        raise HttpError(502, "Unable to reach GitHub API right now.") from exc

    _raise_for_github_status(response, f"GitHub repositories for {username}")

    payload = response.json()
    if not isinstance(payload, list):
        raise HttpError(502, "Unexpected response payload from GitHub API.")

    repos = [_normalize_repo(item) for item in payload if isinstance(item, dict)]
    if not include_forks:
        repos = [repo for repo in repos if not repo["fork"]]

    return authenticated, username, repos


def fetch_github_repo(full_name: str) -> dict:
    cleaned = full_name.strip()
    if not REPO_NAME_PATTERN.fullmatch(cleaned):
        raise HttpError(
            400,
            "Invalid GitHub repository format. Expected 'owner/repo'.",
        )

    try:
        response = httpx.get(
            f"{GITHUB_API_BASE}/repos/{cleaned}",
            headers=_github_headers(),
            timeout=10.0,
        )
    except httpx.HTTPError as exc:
        raise HttpError(502, "Unable to reach GitHub API right now.") from exc

    _raise_for_github_status(response, f"GitHub repository '{cleaned}'")
    payload = response.json()
    if not isinstance(payload, dict) or "id" not in payload:
        raise HttpError(502, "Unexpected repository payload from GitHub API.")
    return _normalize_repo(payload)


def fetch_github_readme(full_name: str) -> str:
    cleaned = full_name.strip()
    if not REPO_NAME_PATTERN.fullmatch(cleaned):
        return ""
    try:
        response = httpx.get(
            f"{GITHUB_API_BASE}/repos/{cleaned}/readme",
            headers=_github_headers(accept="application/vnd.github.raw+json"),
            timeout=10.0,
        )
    except httpx.HTTPError:
        return ""
    if response.status_code != 200:
        return ""
    return response.text.strip()[:50000]


def format_repo_title(name: str) -> str:
    spaced = re.sub(r"[-_]+", " ", name).strip()
    if not spaced:
        return name
    has_mixed_case = any(c.isupper() for c in spaced) and any(
        c.islower() for c in spaced
    )
    return spaced if has_mixed_case else spaced.title()
