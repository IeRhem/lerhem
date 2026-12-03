from datetime import timedelta
import secrets
from uuid import UUID
from django.conf import settings
from django.contrib.auth import authenticate
from django.core.exceptions import ValidationError
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router
from ninja.errors import HttpError
from ninja_jwt.exceptions import TokenError
from ninja_jwt.tokens import AccessToken, RefreshToken

from config.auth import admin_auth, enforce_rate_limit, jwt_auth
from crm.models import ClientMembership, ClientOrganization
from notifications.dispatcher import send_email_notification
from notifications.email_templates import build_email_content
from .models import (
    AuthMethod,
    MagicLinkInvite,
    PasswordResetToken,
    User,
    UserRole,
    UserSession,
    extract_client_ip,
    parse_user_agent,
)
from .schemas import (
    AccountUpdateIn,
    ActionDetailOut,
    InviteCreateIn,
    InviteListOut,
    InviteOut,
    LoginIn,
    LogoutIn,
    MagicLinkVerifyIn,
    PasswordChangeIn,
    PasswordResetConfirmIn,
    PasswordResetRequestIn,
    RefreshIn,
    RevokeOtherSessionsOut,
    RevokeSessionOut,
    SessionOut,
    TokenPairOut,
    UserOut,
)

router = Router(tags=["Auth"])


def _create_session_and_tokens(
    request,
    user: User,
    *,
    auth_method: str,
    remember_me: bool = True,
) -> TokenPairOut:
    now = timezone.now()
    lifetime = timedelta(days=14) if remember_me else timedelta(hours=24)

    refresh = RefreshToken.for_user(user)
    if not remember_me:
        refresh.set_exp(from_time=now, lifetime=lifetime)

    raw_ua = request.META.get("HTTP_USER_AGENT", "")
    device_label, device_type = parse_user_agent(raw_ua)
    ip_address = extract_client_ip(request)
    expires_at = now + lifetime

    session = UserSession.objects.create(
        user=user,
        refresh_jti=str(refresh["jti"]),
        auth_method=auth_method,
        remember_me=remember_me,
        ip_address=ip_address,
        user_agent=raw_ua[:512],
        device_label=device_label,
        device_type=device_type,
        last_active_at=now,
        expires_at=expires_at,
    )
    refresh["sid"] = str(session.id)

    return TokenPairOut(
        access=str(refresh.access_token),
        refresh=str(refresh),
        session_id=session.id,
        expires_at=expires_at,
        remember_me=remember_me,
        user=UserOut.from_orm(user),
    )


@router.post("/login", response=TokenPairOut, operation_id="authLogin")
def login(request, payload: LoginIn):
    enforce_rate_limit(request, scope="auth_login", limit=10, window_seconds=60)
    user = authenticate(
        request,
        username=payload.email.strip().lower(),
        password=payload.password,
    )
    if not user or not user.is_active:
        raise HttpError(401, "Invalid email or password.")
    return _create_session_and_tokens(
        request,
        user,
        auth_method=AuthMethod.PASSWORD,
        remember_me=payload.remember_me,
    )


@router.post("/refresh", response=TokenPairOut, operation_id="authRefresh")
def refresh_token(request, payload: RefreshIn):
    try:
        incoming = RefreshToken(payload.refresh)
    except TokenError as exc:
        raise HttpError(401, "Invalid or expired refresh token.") from exc

    sid = incoming.get("sid")
    incoming_jti = str(incoming.get("jti", ""))
    user_id = incoming.get("user_id")
    if not sid or not user_id:
        raise HttpError(401, "Session identifier missing from token.")

    try:
        session = (
            UserSession.objects.select_related("user")
            .filter(id=sid, user_id=user_id)
            .first()
        )
    except (ValueError, ValidationError) as exc:
        raise HttpError(401, "Invalid session identifier.") from exc

    if not session or not session.user.is_active or not session.is_valid:
        raise HttpError(401, "Session has expired or been revoked.")

    now = timezone.now()
    if session.refresh_jti != incoming_jti:
        session.revoked_at = now
        session.save(update_fields=["revoked_at"])
        raise HttpError(401, "Refresh token reuse detected; session revoked.")

    lifetime = timedelta(days=14) if session.remember_me else timedelta(hours=24)
    new_refresh = RefreshToken.for_user(session.user)
    if not session.remember_me:
        new_refresh.set_exp(from_time=now, lifetime=lifetime)
    new_refresh["sid"] = str(session.id)

    expires_at = now + lifetime
    session.refresh_jti = str(new_refresh["jti"])
    session.last_active_at = now
    session.expires_at = expires_at
    ip_address = extract_client_ip(request)
    update_fields = ["refresh_jti", "last_active_at", "expires_at"]
    if ip_address:
        session.ip_address = ip_address
        update_fields.append("ip_address")
    session.save(update_fields=update_fields)

    return TokenPairOut(
        access=str(new_refresh.access_token),
        refresh=str(new_refresh),
        session_id=session.id,
        expires_at=expires_at,
        remember_me=session.remember_me,
        user=UserOut.from_orm(session.user),
    )


@router.post("/logout", operation_id="authLogout")
def logout(request, payload: LogoutIn | None = None):
    session_ids: set[str] = set()

    auth_header = request.META.get("HTTP_AUTHORIZATION", "").strip()
    if auth_header.lower().startswith("bearer "):
        raw_access = auth_header[7:].strip()
        if raw_access:
            try:
                access = AccessToken(raw_access)
                sid = access.get("sid")
                if sid:
                    session_ids.add(str(sid))
            except TokenError:
                pass

    if payload and payload.refresh:
        try:
            refresh = RefreshToken(payload.refresh)
            sid = refresh.get("sid")
            if sid:
                session_ids.add(str(sid))
        except TokenError:
            pass

    if session_ids:
        now = timezone.now()
        for sid in session_ids:
            try:
                UserSession.objects.filter(
                    id=sid,
                    revoked_at__isnull=True,
                ).update(revoked_at=now)
            except (ValueError, ValidationError):
                continue

    return {"ok": True}


@router.get(
    "/sessions",
    response=list[SessionOut],
    auth=jwt_auth,
    operation_id="authListSessions",
)
def list_sessions(request):
    now = timezone.now()
    current_session_id = request.auth_session.id
    sessions = list(
        UserSession.objects.filter(
            user=request.auth,
            revoked_at__isnull=True,
            expires_at__gt=now,
        )
    )
    items = [
        SessionOut(
            id=s.id,
            device_label=s.device_label,
            device_type=s.device_type,
            auth_method=s.auth_method,
            ip_address=s.ip_address,
            is_current=(s.id == current_session_id),
            remember_me=s.remember_me,
            created_at=s.created_at,
            last_active_at=s.last_active_at,
            expires_at=s.expires_at,
        )
        for s in sessions
    ]
    items.sort(key=lambda item: (not item.is_current, -item.last_active_at.timestamp()))
    return items


@router.post(
    "/sessions/revoke-others",
    response=RevokeOtherSessionsOut,
    auth=jwt_auth,
    operation_id="authRevokeOtherSessions",
)
def revoke_other_sessions(request):
    now = timezone.now()
    revoked_count = (
        UserSession.objects.filter(
            user=request.auth,
            revoked_at__isnull=True,
            expires_at__gt=now,
        )
        .exclude(id=request.auth_session.id)
        .update(revoked_at=now)
    )
    return RevokeOtherSessionsOut(revoked_count=revoked_count)


@router.delete(
    "/sessions/{session_id}",
    response=RevokeSessionOut,
    auth=jwt_auth,
    operation_id="authRevokeSession",
)
def revoke_session(request, session_id: UUID):
    session = get_object_or_404(UserSession, id=session_id, user=request.auth)
    if session.revoked_at is None:
        session.revoked_at = timezone.now()
        session.save(update_fields=["revoked_at"])
    return RevokeSessionOut(
        ok=True,
        revoked_current=(session.id == request.auth_session.id),
    )


@router.post(
    "/magic-link/verify",
    response=TokenPairOut,
    operation_id="authVerifyMagicLink",
)
def verify_magic_link(request, payload: MagicLinkVerifyIn):
    enforce_rate_limit(request, scope="auth_magic_link", limit=10, window_seconds=60)
    token_hash = MagicLinkInvite.hash_token(payload.token.strip())
    with transaction.atomic():
        now = timezone.now()
        invite = (
            MagicLinkInvite.objects.select_related("organization")
            .filter(token_hash=token_hash)
            .first()
        )
        if not invite or not invite.is_valid:
            raise HttpError(400, "This invitation link is invalid or has expired.")

        claimed = MagicLinkInvite.objects.filter(
            id=invite.id,
            accepted_at__isnull=True,
            expires_at__gt=now,
        ).update(accepted_at=now)
        if claimed != 1:
            raise HttpError(400, "This invitation link is invalid or has expired.")

        user, created = User.objects.get_or_create(
            email=invite.email,
            defaults={
                "full_name": invite.full_name,
                "role": UserRole.CLIENT,
                "is_active": True,
            },
        )
        if invite.full_name and not user.full_name:
            user.full_name = invite.full_name
        if payload.password:
            user.set_password(payload.password)
        if created or payload.password or invite.full_name:
            user.save()

        if invite.organization:
            ClientMembership.objects.get_or_create(
                organization=invite.organization,
                user=user,
                defaults={"role_title": "Client Member"},
            )

    return _create_session_and_tokens(
        request,
        user,
        auth_method=AuthMethod.MAGIC_LINK,
        remember_me=True,
    )


@router.get("/me", response=UserOut, auth=jwt_auth, operation_id="authMe")
def get_me(request):
    return request.auth


@router.patch("/me", response=UserOut, auth=jwt_auth, operation_id="authUpdateMe")
def update_me(request, payload: AccountUpdateIn):
    user: User = request.auth
    normalized_email = payload.email.strip().lower()
    if User.objects.exclude(id=user.id).filter(email=normalized_email).exists():
        raise HttpError(400, "Another account already uses this email address.")
    user.full_name = payload.full_name.strip()
    user.email = normalized_email
    user.avatar_url = payload.avatar_url.strip()
    user.save(update_fields=["full_name", "email", "avatar_url", "updated_at"])
    return user


@router.post(
    "/change-password",
    auth=jwt_auth,
    operation_id="authChangePassword",
)
def change_password(request, payload: PasswordChangeIn):
    user: User = request.auth
    if user.has_usable_password():
        if not payload.current_password or not user.check_password(
            payload.current_password
        ):
            raise HttpError(400, "Your current password is incorrect.")
    user.set_password(payload.new_password)
    user.save(update_fields=["password", "updated_at"])
    now = timezone.now()
    UserSession.objects.filter(
        user=user,
        revoked_at__isnull=True,
        expires_at__gt=now,
    ).exclude(id=request.auth_session.id).update(revoked_at=now)
    return {"ok": True}


@router.post(
    "/invites",
    response=InviteOut,
    auth=admin_auth,
    operation_id="authCreateInvite",
)
def create_invite(request, payload: InviteCreateIn):
    organization = None
    if payload.organization_id:
        organization = get_object_or_404(
            ClientOrganization,
            id=payload.organization_id,
        )

    invite, raw_token = MagicLinkInvite.issue_invite(
        email=payload.email,
        full_name=payload.full_name,
        organization=organization,
        created_by=request.auth,
        ttl_hours=payload.ttl_hours,
    )
    magic_link_url = f"{settings.DASHBOARD_PUBLIC_URL}/login?magic={raw_token}"
    plain_body, html_body = build_email_content(
        subject="Your leRhem Client Portal Invitation",
        heading="You're invited to the leRhem Client Portal",
        body=(
            f"Hi {invite.full_name or invite.email},\n\n"
            f"You've been invited to track your project milestones, deliverables, and invoices on the leRhem Client Portal.\n\n"
            f"This sign-in link stays valid for {payload.ttl_hours} hours."
        ),
        cta_label="Open Client Portal",
        cta_url=magic_link_url,
    )
    send_email_notification(
        to_email=invite.email,
        subject="Your leRhem Client Portal Invitation",
        body=plain_body,
        html_body=html_body,
    )
    return InviteOut(
        id=invite.id,
        email=invite.email,
        full_name=invite.full_name,
        organization_id=invite.organization_id,
        expires_at=invite.expires_at,
        accepted_at=invite.accepted_at,
        magic_link_url=magic_link_url,
    )


@router.get(
    "/invites",
    response=InviteListOut,
    auth=admin_auth,
    operation_id="adminListInvites",
)
def list_invites(request, limit: int = 50, offset: int = 0):
    limit = max(1, min(limit, 200))
    offset = max(0, offset)
    qs = MagicLinkInvite.objects.select_related("organization").order_by("-created_at")
    total = qs.count()
    invites = qs[offset : offset + limit]
    return InviteListOut(
        items=[
            InviteOut(
                id=inv.id,
                email=inv.email,
                full_name=inv.full_name,
                organization_id=inv.organization_id,
                expires_at=inv.expires_at,
                accepted_at=inv.accepted_at,
                magic_link_url=None,
            )
            for inv in invites
        ],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.delete(
    "/invites/{invite_id}",
    response={204: None},
    auth=admin_auth,
    operation_id="adminRevokeInvite",
)
def revoke_invite(request, invite_id: UUID):
    invite = get_object_or_404(MagicLinkInvite, id=invite_id)
    invite.delete()
    return 204, None


@router.post(
    "/invites/{invite_id}/resend",
    response=InviteOut,
    auth=admin_auth,
    operation_id="adminResendInvite",
)
def resend_invite(request, invite_id: UUID):
    invite = get_object_or_404(
        MagicLinkInvite.objects.select_related("organization"),
        id=invite_id,
    )
    if invite.accepted_at is not None:
        raise HttpError(400, "This invitation has already been accepted.")

    raw_token = secrets.token_urlsafe(32)
    invite.token_hash = MagicLinkInvite.hash_token(raw_token)
    invite.expires_at = timezone.now() + timedelta(hours=72)
    invite.save(update_fields=["token_hash", "expires_at"])

    magic_link_url = f"{settings.DASHBOARD_PUBLIC_URL}/login?magic={raw_token}"
    plain_body, html_body = build_email_content(
        subject="Your leRhem Client Portal Invitation",
        heading="Your refreshed Client Portal link",
        body=(
            f"Hi {invite.full_name or invite.email},\n\n"
            f"Here is a refreshed link to sign in to the leRhem Client Portal (valid for 72 hours)."
        ),
        cta_label="Open Client Portal",
        cta_url=magic_link_url,
    )
    send_email_notification(
        to_email=invite.email,
        subject="Your leRhem Client Portal Invitation",
        body=plain_body,
        html_body=html_body,
    )
    return InviteOut(
        id=invite.id,
        email=invite.email,
        full_name=invite.full_name,
        organization_id=invite.organization_id,
        expires_at=invite.expires_at,
        accepted_at=invite.accepted_at,
        magic_link_url=magic_link_url,
    )


@router.post(
    "/password-reset/request",
    response=ActionDetailOut,
    operation_id="authRequestPasswordReset",
)
def request_password_reset(request, payload: PasswordResetRequestIn):
    enforce_rate_limit(
        request, scope="auth_password_reset_request", limit=5, window_seconds=60
    )
    email = payload.email.strip().lower()
    user = User.objects.filter(email=email, is_active=True).first()
    if user is not None:
        _, raw_token = PasswordResetToken.issue_token(user=user, ttl_minutes=60)
        reset_url = f"{settings.DASHBOARD_PUBLIC_URL}/login?reset={raw_token}"
        plain_body, html_body = build_email_content(
            subject="Reset your leRhem Portal password",
            heading="Reset your password",
            body=(
                f"Hi {user.full_name or user.email},\n\n"
                f"Use the button below within 60 minutes to choose a new password for your leRhem Portal account.\n\n"
                f"If you did not request a password reset, you can safely ignore this message."
            ),
            cta_label="Reset Password",
            cta_url=reset_url,
        )
        send_email_notification(
            to_email=user.email,
            subject="Reset your leRhem Portal password",
            body=plain_body,
            html_body=html_body,
        )
    return ActionDetailOut(
        ok=True,
        detail="If an account exists for that email, a password reset link has been sent.",
    )


@router.post(
    "/password-reset/confirm",
    response=ActionDetailOut,
    operation_id="authConfirmPasswordReset",
)
def confirm_password_reset(request, payload: PasswordResetConfirmIn):
    enforce_rate_limit(
        request, scope="auth_password_reset_confirm", limit=10, window_seconds=60
    )
    token_hash = PasswordResetToken.hash_token(payload.token.strip())
    with transaction.atomic():
        now = timezone.now()
        reset_obj = (
            PasswordResetToken.objects.select_related("user")
            .filter(token_hash=token_hash)
            .first()
        )
        if not reset_obj or not reset_obj.is_valid or not reset_obj.user.is_active:
            raise HttpError(400, "This password reset link is invalid or has expired.")

        claimed = PasswordResetToken.objects.filter(
            id=reset_obj.id,
            used_at__isnull=True,
            expires_at__gt=now,
        ).update(used_at=now)
        if claimed != 1:
            raise HttpError(400, "This password reset link is invalid or has expired.")

        user = reset_obj.user
        user.set_password(payload.new_password)
        user.save(update_fields=["password", "updated_at"])
        UserSession.objects.filter(
            user=user,
            revoked_at__isnull=True,
            expires_at__gt=now,
        ).update(revoked_at=now)

    return ActionDetailOut(
        ok=True,
        detail="Your password has been updated. You can now sign in.",
    )
