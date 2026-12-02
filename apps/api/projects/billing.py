import hashlib
import hmac
import httpx
from django.conf import settings

from .models import Milestone


def create_bachs_checkout_link(milestone: Milestone) -> str:
    """Create a Bachs.io hosted checkout session for a billable milestone."""
    secret_key = getattr(settings, "BACHS_SECRET_KEY", "").strip()
    if not secret_key:
        raise ValueError("Bachs.io API key (BACHS_SECRET_KEY) is not configured.")
    if milestone.invoice_amount is None or milestone.invoice_amount <= 0:
        raise ValueError("Set a positive invoice amount before generating a payment link.")

    base_url = getattr(
        settings, "BACHS_API_BASE_URL", "https://sandbox-api.bachs.io"
    ).rstrip("/")
    org = milestone.project.organization
    payload = {
        "amount": float(milestone.invoice_amount),
        "currency": org.currency or "USD",
        "reference": str(milestone.id),
        "description": f"{milestone.project.name} — {milestone.title}",
        "customer_email": org.billing_email or "",
        "metadata": {
            "milestone_id": str(milestone.id),
            "project_id": str(milestone.project_id),
        },
    }
    response = httpx.post(
        f"{base_url}/v1/checkout/sessions",
        json=payload,
        headers={"Authorization": f"Bearer {secret_key}"},
        timeout=10.0,
    )
    if response.status_code >= 400:
        detail = response.text.strip()[:240]
        raise ValueError(
            f"Bachs.io returned status {response.status_code}: {detail or 'request rejected'}"
        )

    data = response.json()
    nested = data.get("data") if isinstance(data.get("data"), dict) else {}
    checkout_url = (
        data.get("checkout_url")
        or data.get("url")
        or nested.get("checkout_url")
        or nested.get("url")
        or ""
    ).strip()
    if not checkout_url:
        raise ValueError("Bachs.io response did not include a checkout URL.")
    return checkout_url


def verify_bachs_signature(raw_body: bytes, signature_header: str) -> bool:
    """Verify HMAC-SHA256 webhook signature from Bachs.io."""
    secret = getattr(settings, "BACHS_WEBHOOK_SECRET", "").strip()
    sig = signature_header.strip()
    if not secret or not sig:
        return False
    if sig.lower().startswith("sha256="):
        sig = sig.split("=", 1)[1].strip()
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, sig)
