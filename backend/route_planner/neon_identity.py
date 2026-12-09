"""Development-only Neon identity bridge; never trust client-supplied profile data."""
import hashlib
from functools import lru_cache
from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from django.http import JsonResponse


@lru_cache(maxsize=4)
def jwks_client(url):
    from jwt import PyJWKClient

    return PyJWKClient(url, lifespan=300, timeout=5)


def resolve_driver(token):
    import jwt

    base = settings.GOTRU_NEON_AUTH_URL.rstrip("/")
    parsed = urlsplit(base)
    origin = f"{parsed.scheme}://{parsed.netloc}"
    key = jwks_client(base + "/.well-known/jwks.json").get_signing_key_from_jwt(token)
    claims = jwt.decode(
        token,
        key.key,
        algorithms=["EdDSA"],
        issuer=origin,
        audience=origin,
        options={"require": ["sub", "exp", "iat", "iss", "aud"]},
        leeway=5,
    )
    subject = claims["sub"]
    if not isinstance(subject, str) or not subject or claims.get("role") != "authenticated":
        raise jwt.InvalidTokenError("Not an authenticated driver")
    if claims.get("banned") is True:
        raise jwt.InvalidTokenError("Account disabled")
    email = claims.get("email")
    if not isinstance(email, str) or not email or len(email) > 254:
        raise jwt.InvalidTokenError("Invalid identity email")
    name = claims.get("name")
    name = name.strip()[:150] if isinstance(name, str) else ""
    # Stable provider identity, not email. Never merge existing Django accounts.
    username = "neon:" + hashlib.sha256(f"{base}|{subject}".encode()).hexdigest()
    user, _ = get_user_model().objects.get_or_create(
        username=username,
        defaults={"email": email, "first_name": name or "Driver", "password": "!"},
    )
    if not user.is_active or user.is_staff or user.is_superuser or user.has_usable_password():
        raise jwt.InvalidTokenError("Invalid local identity")
    return user


class NeonIdentityMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not settings.GOTRU_NEON_AUTH_URL or not request.path.startswith("/api/v1/"):
            return self.get_response(request)
        request.user = AnonymousUser()
        path = request.path.rstrip("/")
        if path in ("/api/v1/accounts/register", "/api/v1/accounts/login"):
            return JsonResponse({"detail": "Use Neon authentication."}, status=403)
        if path in ("/api/v1/health", "/api/v1/shared-journey"):
            return self.get_response(request)
        header = request.headers.get("Authorization", "")
        if header:
            import jwt

            scheme, _, token = header.partition(" ")
            if scheme.lower() != "bearer" or not token or len(token) > 16384:
                return JsonResponse({"detail": "Invalid authentication header."}, status=401)
            try:
                request.user = resolve_driver(token)
            except (jwt.InvalidTokenError, jwt.PyJWKClientError, ValueError):
                return JsonResponse({"detail": "Invalid or expired authentication."}, status=401)
        return self.get_response(request)
