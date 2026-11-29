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
        response = httpx.post(
            url,
            json={"tags": tags},
            headers={"X-Revalidate-Secret": secret},
            timeout=2.0,
        )
        if response.status_code >= 400:
            logger.warning(
                "Web cache revalidation failed with status %s for tags %s",
                response.status_code,
                tags,
            )
    except Exception as exc:
        logger.debug("Web cache revalidation skipped/unreachable: %s", exc)
