from datetime import timedelta
from django.db.models import Q
from django.utils import timezone

from .models import MagicLinkInvite, PasswordResetToken, UserSession


def purge_expired_sessions_and_invites() -> dict[str, int]:
    """Delete sessions, invites, and password-reset tokens expired/used > 30 days ago."""
    now = timezone.now()
    cutoff = now - timedelta(days=30)

    deleted_sessions, _ = UserSession.objects.filter(
        Q(expires_at__lt=cutoff) | Q(revoked_at__isnull=False, revoked_at__lt=cutoff)
    ).delete()

    deleted_invites, _ = MagicLinkInvite.objects.filter(
        Q(expires_at__lt=cutoff) | Q(accepted_at__isnull=False, accepted_at__lt=cutoff)
    ).delete()

    deleted_password_resets, _ = PasswordResetToken.objects.filter(
        Q(expires_at__lt=cutoff) | Q(used_at__isnull=False, used_at__lt=cutoff)
    ).delete()

    return {
        "deleted_sessions": deleted_sessions,
        "deleted_invites": deleted_invites,
        "deleted_password_resets": deleted_password_resets,
    }
