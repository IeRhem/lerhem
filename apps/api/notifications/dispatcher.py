import logging
import os
from typing import Literal
import httpx
from django.conf import settings
from django.core.mail import send_mail

from accounts.models import User, UserRole
from .email_templates import build_email_content, render_branded_email_html
from .models import Notification, NotificationSeverity

logger = logging.getLogger(__name__)

EmailDispatchOutcome = Literal["delivered", "queued", "failed"]


def _deliver_email_job(
    subject: str,
    body: str,
    recipient: str,
    fail_silently: bool = True,
    html_message: str | None = None,
) -> bool:
    send_mail(
        subject=subject,
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient],
        fail_silently=fail_silently,
        html_message=html_message,
    )
    return True


def send_email_notification(
    *,
    to_email: str,
    subject: str,
    body: str,
    html_body: str | None = None,
) -> EmailDispatchOutcome:
    if not to_email:
        return "failed"
    rendered_html = (
        html_body
        if html_body is not None
        else render_branded_email_html(
            subject=subject,
            heading=subject,
            body=body,
        )
    )
    if getattr(settings, "ASYNC_BACKGROUND_JOBS", False):
        try:
            from django_q.tasks import async_task

            async_task(
                "notifications.dispatcher._deliver_email_job",
                subject,
                body,
                to_email,
                True,
                rendered_html,
            )
            return "queued"
        except Exception as exc:  # pragma: no cover
            logger.debug("Falling back to sync email send: %s", exc)
    try:
        _deliver_email_job(
            subject,
            body,
            to_email,
            fail_silently=False,
            html_message=rendered_html,
        )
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
        title=title[:200],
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
    created: list[Notification] = []
    for admin_user in admins:
        try:
            created.append(
                dispatch_notification(
                    recipient=admin_user,
                    category=category,
                    severity=severity,
                    title=title,
                    body=body,
                    action_url=action_url,
                )
            )
        except Exception as exc:  # pragma: no cover
            logger.warning(
                "Failed to notify admin %s (%s): %s",
                admin_user.id,
                title[:80],
                exc,
            )
    return created


def notify_organization_clients(
    *,
    organization,
    category: str,
    severity: str,
    title: str,
    body: str,
    action_url: str = "/portal",
    cta_label: str = "Open Client Portal",
    cta_url: str = "",
    email_subject: str | None = None,
    html_body: str | None = None,
) -> list[Notification]:
    from crm.models import ClientMembership

    memberships = ClientMembership.objects.select_related("user").filter(
        organization=organization,
        user__is_active=True,
        user__role=UserRole.CLIENT,
    )

    subject = email_subject or title
    plain_text, generated_html = build_email_content(
        subject=subject,
        heading=title,
        body=body,
        cta_label=cta_label,
        cta_url=cta_url,
    )
    rendered_html = html_body if html_body is not None else generated_html

    created: list[Notification] = []
    seen_user_ids = set()
    notified_emails: set[str] = set()

    for membership in memberships:
        client_user = membership.user
        if client_user.id in seen_user_ids:
            continue
        seen_user_ids.add(client_user.id)

        delivered = ["in_app"]
        email_addr = (client_user.email or "").strip()
        if email_addr:
            outcome = send_email_notification(
                to_email=email_addr,
                subject=subject,
                body=plain_text,
                html_body=rendered_html,
            )
            notified_emails.add(email_addr.lower())
            if outcome == "delivered":
                delivered.append("email")

        created.append(
            Notification.objects.create(
                recipient=client_user,
                category=category,
                severity=severity,
                title=title,
                body=body,
                action_url=action_url,
                channels_delivered=delivered,
            )
        )

    billing_email = (getattr(organization, "billing_email", "") or "").strip()
    if billing_email and billing_email.lower() not in notified_emails:
        send_email_notification(
            to_email=billing_email,
            subject=subject,
            body=plain_text,
            html_body=rendered_html,
        )

    return created
