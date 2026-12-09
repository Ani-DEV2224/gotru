
import os
from pathlib import Path

from corsheaders.defaults import default_headers
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


def env_list(name: str, default: str = "") -> list[str]:
    return [
        value.strip()
        for value in os.getenv(name, default).split(",")
        if value.strip()
    ]


# ==========================================================
# SECURITY
# ==========================================================

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY")

if not SECRET_KEY:
    raise RuntimeError("DJANGO_SECRET_KEY is missing.")

DEBUG = os.getenv("DJANGO_DEBUG", "False").lower() == "true"

ALLOWED_HOSTS = env_list(
    "DJANGO_ALLOWED_HOSTS",
    "localhost,127.0.0.1",
)


# ==========================================================
# APPLICATIONS
# ==========================================================

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",

    # Third-party
    "rest_framework",
    "corsheaders",

    # GOtru
    "route_planner.apps.RoutePlannerConfig",
]


# ==========================================================
# MIDDLEWARE
# ==========================================================

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]


ROOT_URLCONF = "config.urls"

WSGI_APPLICATION = "config.wsgi.application"

ASGI_APPLICATION = "config.asgi.application"


# ==========================================================
# TEMPLATES
# ==========================================================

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


# ==========================================================
# DATABASE
# ==========================================================

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}


# ==========================================================
# INTERNATIONALIZATION
# ==========================================================

LANGUAGE_CODE = "en-us"

TIME_ZONE = "UTC"

USE_I18N = True

USE_TZ = True


# ==========================================================
# STATIC FILES
# ==========================================================

STATIC_URL = "/static/"

STATIC_ROOT = BASE_DIR / "staticfiles"

STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": (
            "whitenoise.storage.CompressedManifestStaticFilesStorage"
        ),
    },
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# ==========================================================
# CORS
# ==========================================================

CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)

# Capacitor's bundled Android WebView uses this exact HTTPS origin.
# Preserve all configured browser origins; do not allow wildcard CORS.
if "https://localhost" not in CORS_ALLOWED_ORIGINS:
    CORS_ALLOWED_ORIGINS.append("https://localhost")

CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOW_HEADERS = (*default_headers, "x-journey-owner", "x-journey-share")

CORS_URLS_REGEX = r"^/api/.*$"


# ==========================================================
# DJANGO REST FRAMEWORK
# ==========================================================

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [],

    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.AllowAny",
    ],

    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],

    "DEFAULT_PARSER_CLASSES": [
        "rest_framework.parsers.JSONParser",
    ],

    "UNAUTHENTICATED_USER": None,
}


# ==========================================================
# ROUTING AND GEOCODING
# ==========================================================

HERE_API_KEY = os.getenv("HERE_API_KEY", "")

HERE_ROUTING_URL = os.getenv(
    "HERE_ROUTING_URL",
    "https://router.hereapi.com/v8/routes",
)

HERE_GEOCODING_URL = os.getenv(
    "HERE_GEOCODING_URL",
    "https://geocode.search.hereapi.com/v1/geocode",
)


# ==========================================================
# WEATHER
# ==========================================================

OPEN_METEO_URL = os.getenv(
    "OPEN_METEO_URL",
    "https://api.open-meteo.com/v1/forecast",
)


# ==========================================================
# PERFORMANCE
# ==========================================================

API_TIMEOUT_SECONDS = int(
    os.getenv("API_TIMEOUT_SECONDS", "30")
)

CACHE_TIMEOUT_SECONDS = int(
    os.getenv("CACHE_TIMEOUT_SECONDS", "300")
)

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "gotru-api-cache",
        "TIMEOUT": CACHE_TIMEOUT_SECONDS,
        "OPTIONS": {
            "MAX_ENTRIES": 2000,
        },
    }
}


# ==========================================================
# PRODUCTION SECURITY
# ==========================================================

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = (
        "HTTP_X_FORWARDED_PROTO",
        "https",
    )

    SECURE_SSL_REDIRECT = True

    SESSION_COOKIE_SECURE = True

    CSRF_COOKIE_SECURE = True

    SECURE_CONTENT_TYPE_NOSNIFF = True

# GOtru HSTS configuration
SECURE_HSTS_SECONDS = (
    int(os.getenv("DJANGO_HSTS_SECONDS", "0"))
    if not DEBUG
    else 0
)

SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_HSTS_PRELOAD = False


# GOtru API consumption protection

HERE_GEOCODING_MONTHLY_LIMIT = max(
    0,
    int(os.getenv("HERE_GEOCODING_MONTHLY_LIMIT", "1000")),
)

HERE_ROUTING_MONTHLY_LIMIT = max(
    0,
    int(os.getenv("HERE_ROUTING_MONTHLY_LIMIT", "100")),
)


# TomTom routing and geocoding configuration

TOMTOM_API_KEY = os.getenv("TOMTOM_API_KEY", "")

TOMTOM_GEOCODING_URL = os.getenv(
    "TOMTOM_GEOCODING_URL",
    "https://api.tomtom.com/search/2/geocode",
)

TOMTOM_ROUTING_URL = os.getenv(
    "TOMTOM_ROUTING_URL",
    "https://api.tomtom.com/routing/1/calculateRoute",
)


# GOtru Neon database configuration

GOTRU_USE_NEON = (
    os.getenv("GOTRU_USE_NEON", "False").lower() == "true"
)

if GOTRU_USE_NEON:
    import dj_database_url

    load_dotenv(BASE_DIR.parent / ".env.local")

    database_url = (
        os.getenv("DATABASE_URL_UNPOOLED")
        or os.getenv("DATABASE_URL")
        or ""
    ).strip()

    if not database_url:
        raise RuntimeError(
            "Neon database connection is missing."
        )

    database_config = dj_database_url.parse(
        database_url,
        conn_max_age=60,
        conn_health_checks=True,
        ssl_require=True,
    )

    if database_config["ENGINE"] != "django.db.backends.postgresql":
        raise RuntimeError(
            "GOtru requires a PostgreSQL database."
        )

    database_config.setdefault("OPTIONS", {})[
        "connect_timeout"
    ] = 15

    DATABASES["default"] = database_config


# Local driver-account preview. Keep the assessment release unchanged.
GOTRU_DRIVER_ACCOUNTS = DEBUG and os.getenv("GOTRU_DRIVER_ACCOUNTS", "False").lower() == "true"
if GOTRU_DRIVER_ACCOUNTS:
    CSRF_TRUSTED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
    AUTH_PASSWORD_VALIDATORS = [
        {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
        {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
        {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
        {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
    ]
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"


NEON_AUTH_ISSUER = os.getenv("NEON_AUTH_ISSUER", "").strip()
NEON_AUTH_AUDIENCE = os.getenv("NEON_AUTH_AUDIENCE", "").strip()

NEON_AUTH_JWKS_URL = os.getenv("NEON_AUTH_JWKS_URL", "").strip()
