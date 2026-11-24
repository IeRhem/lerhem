import logging
import httpx
from django.conf import settings

logger = logging.getLogger(__name__)


def trigger_web_revalidation(tags: list[str]) -> None:
    url = getattr(settings, "WEB_REVALIDATE_URL", "").strip()
    secret = getattr(settings, "REVALIDATE_SECRET", "").strip()
    if not url or not tags:
        return
    try:
        httpx.post(
            url,
            json={"tags": tags},
            headers={"X-Revalidate-Secret": secret},
            timeout=2.0,
        )
    except Exception as exc:
        logger.debug("Web cache revalidation skipped/unreachable: %s", exc)
