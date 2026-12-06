from datetime import timedelta
import os
from pathlib import Path
from django.core.exceptions import ImproperlyConfigured
import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BASE_DIR.parent.parent
_DEV_DEFAULT_SECRET_KEY = "dev-only-secret-key-change-in-production-at-least-32-chars"


def _load_dotenv(env_file: Path) -> None:
    if not env_file.exists():
        return
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(REPO_ROOT / ".env")
_load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.environ.get(
    "DJANGO_SECRET_KEY",
    _DEV_DEFAULT_SECRET_KEY,
)
DEBUG = os.environ.get("DJANGO_DEBUG", "true").lower() in {"1", "true", "yes"}

if not DEBUG and (
    SECRET_KEY == _DEV_DEFAULT_SECRET_KEY or len(SECRET_KEY) < 32
):
    raise ImproperlyConfigured(
        "DJANGO_SECRET_KEY must be set to a random value of at least 32 characters when DJANGO_DEBUG is false."
    )

ALLOWED_HOSTS = [
    host.strip()
    for host in os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,testserver").split(",")
    if host.strip()
]
_railway_public_domain = os.environ.get("RAILWAY_PUBLIC_DOMAIN", "").strip()
for _extra_host in (_railway_public_domain, "healthcheck.railway.app"):
    if _extra_host and _extra_host not in ALLOWED_HOSTS:
        ALLOWED_HOSTS.append(_extra_host)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "django_q",
    "ninja_jwt",
    "accounts",
    "crm",
    "projects",
    "content",
    "notifications",
    "repos",
    "analytics",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

database_url = os.environ.get("DATABASE_URL", "").strip()
if database_url:
    DATABASES = {
        "default": dj_database_url.parse(database_url, conn_max_age=600),
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

_redis_url = os.environ.get("REDIS_URL", "").strip()
if _redis_url:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": _redis_url,
        }
    }
elif database_url:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.db.DatabaseCache",
            "LOCATION": "django_cache_table",
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        }
    }

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

r2_bucket = os.environ.get("R2_BUCKET_NAME", "").strip()
r2_private_bucket = os.environ.get("R2_PRIVATE_BUCKET_NAME", "").strip()
r2_custom_domain = (
    os.environ.get("R2_PUBLIC_CUSTOM_DOMAIN", "")
    .strip()
    .removeprefix("https://")
    .removeprefix("http://")
    .rstrip("/")
)
R2_ENABLED = bool(r2_bucket)
R2_PUBLIC_CUSTOM_DOMAIN = r2_custom_domain

_private_local_storage = {
    "BACKEND": "django.core.files.storage.FileSystemStorage",
    "OPTIONS": {
        "location": BASE_DIR / "private_media",
        "base_url": None,
    },
}

if r2_bucket:
    from botocore.config import Config

    def _build_r2_storage(
        bucket: str,
        *,
        custom_domain: str | None,
        querystring_auth: bool,
        cache_control: str,
        default_acl: str | None,
    ) -> dict[str, object]:
        return {
            "BACKEND": "storages.backends.s3.S3Storage",
            "OPTIONS": {
                "bucket_name": bucket,
                "access_key": os.environ.get("R2_ACCESS_KEY_ID", "").strip(),
                "secret_key": os.environ.get("R2_SECRET_ACCESS_KEY", "").strip(),
                "endpoint_url": os.environ.get("R2_ENDPOINT_URL", "")
                .strip()
                .rstrip("/"),
                "region_name": "auto",
                "signature_version": "s3v4",
                "addressing_style": "path",
                "default_acl": default_acl,
                "file_overwrite": False,
                "custom_domain": custom_domain,
                "querystring_auth": querystring_auth,
                "object_parameters": {
                    "CacheControl": cache_control,
                },
                "client_config": Config(
                    signature_version="s3v4",
                    s3={"addressing_style": "path"},
                    request_checksum_calculation="when_required",
                    response_checksum_validation="when_required",
                ),
            },
        }

    # Never store confidential project documents in a bucket attached to a public custom domain.
    if r2_private_bucket:
        private_documents_storage = _build_r2_storage(
            r2_private_bucket,
            custom_domain=None,
            querystring_auth=True,
            cache_control="private, no-store",
            default_acl="private",
        )
    elif not r2_custom_domain:
        private_documents_storage = _build_r2_storage(
            r2_bucket,
            custom_domain=None,
            querystring_auth=True,
            cache_control="private, no-store",
            default_acl="private",
        )
    else:
        private_documents_storage = _private_local_storage

    STORAGES = {
        "default": _build_r2_storage(
            r2_bucket,
            custom_domain=r2_custom_domain or None,
            querystring_auth=False,
            cache_control="public, max-age=31536000, immutable",
            default_acl=None,
        ),
        "private_documents": private_documents_storage,
        "staticfiles": {
            "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
        },
    }
    MEDIA_URL = (
        f"https://{r2_custom_domain}/"
        if r2_custom_domain
        else "/api/v1/content/media/"
    )
else:
    MEDIA_URL = "/media/"
    MEDIA_ROOT = BASE_DIR / "media"
    STORAGES = {
        "default": {
            "BACKEND": "django.core.files.storage.FileSystemStorage",
            "OPTIONS": {
                "location": MEDIA_ROOT,
                "base_url": MEDIA_URL,
            },
        },
        "private_documents": _private_local_storage,
        "staticfiles": {
            "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
        },
    }

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        "CORS_ALLOWED_ORIGINS",
        "http://localhost:3000,http://localhost:3001",
    ).split(",")
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True
if not DEBUG:
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_HSTS_SECONDS = int(os.environ.get("DJANGO_SECURE_HSTS_SECONDS", "31536000"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
CSRF_TRUSTED_ORIGINS = list(
    dict.fromkeys(
        [
            *[
                origin.strip()
                for origin in os.environ.get("DJANGO_CSRF_TRUSTED_ORIGINS", "").split(",")
                if origin.strip()
            ],
            *([f"https://{_railway_public_domain}"] if _railway_public_domain else []),
            *CORS_ALLOWED_ORIGINS,
        ]
    )
)

NINJA_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=2),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=14),
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
}

Q_CLUSTER = {
    "name": "lerhem-worker",
    "workers": 2,
    "timeout": 90,
    "retry": 180,
    "queue_limit": 50,
    "bulk": 10,
    "orm": "default",
}

EMAIL_BACKEND = os.environ.get(
    "EMAIL_BACKEND",
    "django.core.mail.backends.console.EmailBackend",
)
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "portal@lerhem.dev")
EMAIL_HOST = os.environ.get("EMAIL_HOST", "").strip()
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "").strip()
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "").strip()
EMAIL_USE_TLS = os.environ.get("EMAIL_USE_TLS", "true").lower() in {"1", "true", "yes"}
EMAIL_USE_SSL = os.environ.get("EMAIL_USE_SSL", "false").lower() in {"1", "true", "yes"}

DASHBOARD_PUBLIC_URL = os.environ.get("DASHBOARD_PUBLIC_URL", "http://localhost:3001").rstrip("/")
WEB_REVALIDATE_URL = os.environ.get("WEB_REVALIDATE_URL", "http://localhost:3000/api/revalidate")
REVALIDATE_SECRET = os.environ.get("REVALIDATE_SECRET", "dev-revalidate-secret")

GITHUB_USERNAME = os.environ.get("GITHUB_USERNAME", "IeRhem").strip()
GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN", "").strip()

BACHS_API_BASE_URL = os.environ.get(
    "BACHS_API_BASE_URL", "https://sandbox-api.bachs.io"
).rstrip("/")
BACHS_SECRET_KEY = os.environ.get("BACHS_SECRET_KEY", "").strip()
BACHS_WEBHOOK_SECRET = os.environ.get("BACHS_WEBHOOK_SECRET", "").strip()
ASYNC_BACKGROUND_JOBS = (
    os.environ.get("ASYNC_BACKGROUND_JOBS", "False").lower() == "true"
)
ALLOW_PRIVATE_REPO_EXTERNAL_LOOKUPS = (
    os.environ.get("ALLOW_PRIVATE_REPO_EXTERNAL_LOOKUPS", "False").lower() == "true"
)
PRIVATE_PACKAGE_PREFIXES = tuple(
    p.strip()
    for p in os.environ.get("PRIVATE_PACKAGE_PREFIXES", "").split(",")
    if p.strip()
)
