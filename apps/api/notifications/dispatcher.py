import logging
import os
from typing import Literal
import httpx
from django.conf import settings
from django.core.mail import send_mail

from accounts.models import User, UserRole
from .models import Notification, NotificationSeverity

logger = logging.getLogger(__name__)

EmailDispatchOutcome = Literal["delivered", "queued", "failed"]


def _deliver_email_job(
    subject: str, body: str, recipient: str, fail_silently: bool = True
) -> bool:
    send_mail(
        subject=subject,
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient],
        fail_silently=fail_silently,
    )
    return True


def send_email_notification(
    *, to_email: str, subject: str, body: str
) -> EmailDispatchOutcome:
    if not to_email:
        return "failed"
    if getattr(settings, "ASYNC_BACKGROUND_JOBS", False):
        try:
            from django_q.tasks import async_task

            async_task(
                "notifications.dispatcher._deliver_email_job",
                subject,
                body,
                to_email,
                True,
            )
            return "queued"
        except Exception as exc:  # pragma: no cover
            logger.debug("Falling back to sync email send: %s", exc)
    try:
        _deliver_email_job(subject, body, to_email, fail_silently=True)
        return "delivered"
    except Exception as exc:  # pragma: no cover
        logger.warning("Email delivery failed: %s", exc)
        return "failed"


def send_telegram_alert(*, title: str, body: str) -> bool:
    bot_token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if not bot_token or not chat_id:
        return False
    try:
        response = httpx.post(
            f"https://api.telegram.org/bot{bot_token}/sendMessage",
            json={"chat_id": chat_id, "text": f"{title}\n\n{body}"},
            timeout=5.0,
        )
        response.raise_for_status()
        return True
    except Exception as exc:  # pragma: no cover
        logger.warning("Telegram alert delivery failed: %s", exc)
        return False


def send_webhook_alert(*, title: str, body: str, severity: str) -> bool:
    webhook_url = os.environ.get("DISCORD_OR_SLACK_WEBHOOK_URL", "").strip()
    if not webhook_url:
        return False
    payload_text = f"[{severity}] *{title}*\n{body}"
    try:
        response = httpx.post(
            webhook_url,
            json={"text": payload_text, "content": payload_text},
            timeout=5.0,
        )
        response.raise_for_status()
        return True
    except Exception as exc:  # pragma: no cover
        logger.warning("Webhook alert delivery failed: %s", exc)
        return False


def dispatch_notification(
    *,
    recipient: User,
    category: str,
    severity: str,
    title: str,
    body: str,
    action_url: str = "",
) -> Notification:
    delivered: list[str] = ["in_app"]

    if severity in {NotificationSeverity.CRITICAL, NotificationSeverity.WARNING}:
        email_outcome = send_email_notification(
            to_email=recipient.email,
            subject=f"[leRhem {severity}] {title}",
            body=body,
        )
        if email_outcome == "delivered":
            delivered.append("email")

    if recipient.role == UserRole.ADMIN:
        if send_telegram_alert(title=title, body=body):
            delivered.append("telegram")
        if send_webhook_alert(title=title, body=body, severity=severity):
            delivered.append("webhook")
        if os.environ.get("VAPID_PRIVATE_KEY", "").strip():
            delivered.append("webpush_queued")

    return Notification.objects.create(
        recipient=recipient,
        category=category,
        severity=severity,
        title=title,
        body=body,
        action_url=action_url,
        channels_delivered=delivered,
    )


def notify_admins(
    *,
    category: str,
    severity: str,
    title: str,
    body: str,
    action_url: str = "",
) -> list[Notification]:
    admins = User.objects.filter(role=UserRole.ADMIN, is_active=True)
    return [
        dispatch_notification(
            recipient=admin_user,
            category=category,
            severity=severity,
            title=title,
            body=body,
            action_url=action_url,
        )
        for admin_user in admins
    ]
