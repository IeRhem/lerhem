import hashlib
import secrets
import uuid
from datetime import timedelta
from django.contrib.auth.models import (
    AbstractBaseUser,
    BaseUserManager,
    PermissionsMixin,
)
from django.db import models
from django.utils import timezone


class UserRole(models.TextChoices):
    ADMIN = "ADMIN", "Admin"
    CLIENT = "CLIENT", "Client"


class DeviceType(models.TextChoices):
    DESKTOP = "DESKTOP", "Desktop"
    MOBILE = "MOBILE", "Mobile"
    TABLET = "TABLET", "Tablet"


class AuthMethod(models.TextChoices):
    PASSWORD = "PASSWORD", "Password"
    MAGIC_LINK = "MAGIC_LINK", "Magic Link"


def parse_user_agent(ua: str) -> tuple[str, str]:
    raw = (ua or "").strip()
    if not raw or raw.startswith("python") or raw.startswith("Django"):
        return ("Web / API Client", DeviceType.DESKTOP)

    if "iPhone" in raw:
        os_name, device_type = "iPhone", DeviceType.MOBILE
    elif "iPad" in raw:
        os_name, device_type = "iPad", DeviceType.TABLET
    elif "Android" in raw:
        os_name = "Android"
        device_type = DeviceType.MOBILE if "Mobile" in raw else DeviceType.TABLET
    elif "CrOS" in raw:
        os_name, device_type = "ChromeOS", DeviceType.DESKTOP
    elif "Mac OS X" in raw or "Macintosh" in raw:
        os_name, device_type = "macOS", DeviceType.DESKTOP
    elif "Windows" in raw:
        os_name, device_type = "Windows", DeviceType.DESKTOP
    elif "Linux" in raw:
        os_name, device_type = "Linux", DeviceType.DESKTOP
    else:
        os_name, device_type = "Unknown OS", DeviceType.DESKTOP

    if "Edg/" in raw:
        browser = "Edge"
    elif "OPR/" in raw or "Opera" in raw:
        browser = "Opera"
    elif "Firefox/" in raw:
        browser = "Firefox"
    elif "Chrome/" in raw:
        browser = "Chrome"
    elif "Safari/" in raw:
        browser = "Safari"
    else:
        browser = "Browser"

    return (f"{browser} on {os_name}", device_type)


def extract_client_ip(request) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.META.get("REMOTE_ADDR", "").strip()[:64]


class UserManager(BaseUserManager["User"]):
    def create_user(
        self,
        email: str,
        password: str | None = None,
        **extra_fields,
    ) -> "User":
        if not email:
            raise ValueError("An email address is required.")
        normalized_email = self.normalize_email(email).lower()
        user = self.model(email=normalized_email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(
        self,
        email: str,
        password: str | None = None,
        **extra_fields,
    ) -> "User":
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", UserRole.ADMIN)
        return self.create_user(email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=160, blank=True)
    role = models.CharField(
        max_length=16,
        choices=UserRole.choices,
        default=UserRole.CLIENT,
    )
    github_id = models.CharField(max_length=64, blank=True, default="")
    avatar_url = models.URLField(blank=True, default="")
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.full_name or self.email} ({self.role})"


class UserSession(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="sessions",
    )
    refresh_jti = models.CharField(max_length=64, unique=True, db_index=True)
    auth_method = models.CharField(
        max_length=24,
        choices=AuthMethod.choices,
        default=AuthMethod.PASSWORD,
    )
    remember_me = models.BooleanField(default=True)
    ip_address = models.CharField(max_length=64, blank=True, default="")
    user_agent = models.CharField(max_length=512, blank=True, default="")
    device_label = models.CharField(
        max_length=120,
        blank=True,
        default="Web Browser",
    )
    device_type = models.CharField(
        max_length=16,
        choices=DeviceType.choices,
        default=DeviceType.DESKTOP,
    )
    last_active_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-last_active_at", "-created_at"]

    def __str__(self) -> str:
        return f"{self.user.email} — {self.device_label}"

    @property
    def is_valid(self) -> bool:
        return self.revoked_at is None and self.expires_at > timezone.now()


class MagicLinkInvite(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField()
    full_name = models.CharField(max_length=160, blank=True)
    organization = models.ForeignKey(
        "crm.ClientOrganization",
        on_delete=models.CASCADE,
        related_name="invites",
        null=True,
        blank=True,
    )
    token_hash = models.CharField(max_length=64, unique=True, db_index=True)
    expires_at = models.DateTimeField()
    accepted_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_invites",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @staticmethod
    def hash_token(raw_token: str) -> str:
        return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    @classmethod
    def issue_invite(
        cls,
        *,
        email: str,
        full_name: str = "",
        organization=None,
        created_by: User | None = None,
        ttl_hours: int = 72,
    ) -> tuple["MagicLinkInvite", str]:
        raw_token = secrets.token_urlsafe(32)
        invite = cls.objects.create(
            email=email.strip().lower(),
            full_name=full_name.strip(),
            organization=organization,
            token_hash=cls.hash_token(raw_token),
            expires_at=timezone.now() + timedelta(hours=ttl_hours),
            created_by=created_by,
        )
        return invite, raw_token

    @property
    def is_valid(self) -> bool:
        return self.accepted_at is None and self.expires_at > timezone.now()


class PasswordResetToken(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="password_reset_tokens",
    )
    token_hash = models.CharField(max_length=64, unique=True, db_index=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @staticmethod
    def hash_token(raw_token: str) -> str:
        return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    @classmethod
    def issue_token(
        cls,
        *,
        user: User,
        ttl_minutes: int = 60,
    ) -> tuple["PasswordResetToken", str]:
        raw_token = secrets.token_urlsafe(32)
        obj = cls.objects.create(
            user=user,
            token_hash=cls.hash_token(raw_token),
            expires_at=timezone.now() + timedelta(minutes=ttl_minutes),
        )
        return obj, raw_token

    @property
    def is_valid(self) -> bool:
        return self.used_at is None and self.expires_at > timezone.now()
