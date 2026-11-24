from ninja.errors import HttpError
from ninja_jwt.authentication import JWTAuth
from accounts.models import User, UserRole


class AuthenticatedJWTAuth(JWTAuth):
    def authenticate(self, request, token):
        user = super().authenticate(request, token)
        if not user or not user.is_active:
            return None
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
