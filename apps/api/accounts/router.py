from django.conf import settings
from django.contrib.auth import authenticate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router
from ninja.errors import HttpError
from ninja_jwt.tokens import RefreshToken
from ninja_jwt.exceptions import TokenError

from config.auth import admin_auth, jwt_auth
from crm.models import ClientMembership, ClientOrganization
from notifications.dispatcher import send_email_notification
from .models import MagicLinkInvite, User, UserRole
from .schemas import (
    AccountUpdateIn,
    InviteCreateIn,
    InviteOut,
    LoginIn,
    MagicLinkVerifyIn,
    PasswordChangeIn,
    RefreshIn,
    TokenPairOut,
    UserOut,
)

router = Router(tags=["Auth"])


def _issue_tokens_for_user(user: User) -> TokenPairOut:
    refresh = RefreshToken.for_user(user)
    return TokenPairOut(
        access=str(refresh.access_token),
        refresh=str(refresh),
        user=UserOut.from_orm(user),
    )


@router.post("/login", response=TokenPairOut, operation_id="authLogin")
def login(request, payload: LoginIn):
    user = authenticate(
        request,
        username=payload.email.strip().lower(),
        password=payload.password,
    )
    if not user or not user.is_active:
        raise HttpError(401, "Invalid email or password.")
    return _issue_tokens_for_user(user)


@router.post("/refresh", response=TokenPairOut, operation_id="authRefresh")
def refresh_token(request, payload: RefreshIn):
    try:
        refresh = RefreshToken(payload.refresh)
        user_id = refresh.get("user_id")
        user = User.objects.filter(id=user_id, is_active=True).first()
        if not user:
            raise HttpError(401, "Session user not found.")
        return _issue_tokens_for_user(user)
    except TokenError as exc:
        raise HttpError(401, "Invalid or expired refresh token.") from exc


@router.post(
    "/magic-link/verify",
    response=TokenPairOut,
    operation_id="authVerifyMagicLink",
)
def verify_magic_link(request, payload: MagicLinkVerifyIn):
    token_hash = MagicLinkInvite.hash_token(payload.token.strip())
    invite = MagicLinkInvite.objects.select_related("organization").filter(
        token_hash=token_hash
    ).first()
    if not invite or not invite.is_valid:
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

    invite.accepted_at = timezone.now()
    invite.save(update_fields=["accepted_at"])
    return _issue_tokens_for_user(user)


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
    send_email_notification(
        to_email=invite.email,
        subject="Your leRhem Client Portal Invitation",
        body=(
            f"Hi {invite.full_name or invite.email},\n\n"
            f"You've been invited to track your project progress on the leRhem Client Portal.\n"
            f"Sign in with one click (valid for {payload.ttl_hours} hours):\n{magic_link_url}\n"
        ),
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
