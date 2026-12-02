from decimal import Decimal
import hashlib
import hmac
import time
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
    amount_str = f"{Decimal(milestone.invoice_amount).quantize(Decimal('0.01'))}"
    currency = (org.currency or "USD").strip().upper()
    payload: dict[str, object] = {
        "pricing": {
            "amount": amount_str,
            "currency": currency,
        },
        "reference": str(milestone.id),
        "description": f"{milestone.project.name} — {milestone.title}",
        "metadata": {
            "milestone_id": str(milestone.id),
            "project_id": str(milestone.project_id),
        },
    }
    billing_email = (org.billing_email or "").strip()
    if billing_email:
        payload["customer"] = {"email": billing_email}

    response = httpx.post(
        f"{base_url}/v1/checkout-sessions",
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


def verify_bachs_signature(
    raw_body: bytes,
    signature_header: str,
    *,
    timestamp_header: str = "",
    tolerance_seconds: int = 300,
) -> bool:
    """Verify Bachs.io webhook signature and timestamp tolerance."""
    secret = getattr(settings, "BACHS_WEBHOOK_SECRET", "").strip()
    header_val = signature_header.strip()
    if not secret or not header_val:
        return False

    timestamp: int | None = None
    signatures: list[str] = []

    if "t=" in header_val and "v1=" in header_val:
        for segment in header_val.split(","):
            if "=" not in segment:
                continue
            key, value = segment.split("=", 1)
            key = key.strip().lower()
            value = value.strip()
            if key == "t":
                try:
                    timestamp = int(value)
                except ValueError:
                    return False
            elif key == "v1" and value:
                signatures.append(value)
    elif timestamp_header.strip():
        try:
            timestamp = int(timestamp_header.strip())
        except ValueError:
            return False
        sig = header_val
        if sig.lower().startswith("sha256="):
            sig = sig.split("=", 1)[1].strip()
        if sig:
            signatures.append(sig)
    else:
        return False

    if timestamp is None or not signatures:
        return False
    if abs(time.time() - timestamp) > tolerance_seconds:
        return False

    signed_payload = f"{timestamp}.".encode("utf-8") + raw_body
    expected = hmac.new(
        secret.encode("utf-8"), signed_payload, hashlib.sha256
    ).hexdigest()
    return any(hmac.compare_digest(expected, sig) for sig in signatures)
