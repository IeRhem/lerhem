from django.core.exceptions import ValidationError
from django.utils import timezone
from ninja.errors import HttpError
from ninja_jwt.authentication import JWTAuth
from accounts.models import User, UserRole, UserSession


class AuthenticatedJWTAuth(JWTAuth):
    def authenticate(self, request, token):
        validated_token = self.get_validated_token(token)
        user = self.get_user(validated_token)
        if not user or not user.is_active:
            return None

        sid = validated_token.get("sid")
        if not sid:
            return None

        try:
            session = UserSession.objects.filter(id=sid, user=user).first()
        except (ValueError, ValidationError):
            return None

        if not session or not session.is_valid:
            return None

        now = timezone.now()
        if (now - session.last_active_at).total_seconds() >= 60:
            UserSession.objects.filter(id=session.id).update(last_active_at=now)
            session.last_active_at = now

        request.user = user
        request.auth_session = session
        return user


class AdminJWTAuth(AuthenticatedJWTAuth):
    def authenticate(self, request, token):
        user: User | None = super().authenticate(request, token)
        if not user:
            return None
        if user.role != UserRole.ADMIN and not user.is_superuser:
            raise HttpError(403, "Admin privileges required.")
        return user


jwt_auth = AuthenticatedJWTAuth()
admin_auth = AdminJWTAuth()
