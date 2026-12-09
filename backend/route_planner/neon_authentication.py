import hashlib
from functools import lru_cache

import jwt
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed


@lru_cache(maxsize=4)
def signing_keys(url):
    return jwt.PyJWKClient(url, timeout=5)


class NeonAuthentication(BaseAuthentication):
    def authenticate_header(self, request):
        return "Bearer"

    def authenticate(self, request):
        header = get_authorization_header(request).split()
        if not header or header[0].lower() != b"bearer":
            return None
        if not settings.GOTRU_DRIVER_ACCOUNTS or len(header) != 2:
            raise AuthenticationFailed("Invalid authentication credentials.")
        issuer = settings.NEON_AUTH_ISSUER
        audience = settings.NEON_AUTH_AUDIENCE
        if not issuer or not audience or not issuer.startswith("https://"):
            raise AuthenticationFailed("Neon authentication is not configured.")
        try:
            token = header[1].decode("ascii")
            jwks_url = settings.NEON_AUTH_JWKS_URL or issuer.rstrip("/") + "/.well-known/jwks.json"
            if not jwks_url.startswith("https://"):
                raise AuthenticationFailed("Invalid signing key configuration.")
            key = signing_keys(jwks_url)
            claims = jwt.decode(
                token,
                key.get_signing_key_from_jwt(token).key,
                algorithms=["EdDSA", "RS256", "ES256"],
                issuer=issuer,
                audience=audience,
                options={"require": ["exp", "iss", "aud", "sub"]},
            )
        except (jwt.PyJWTError, UnicodeError, ValueError) as exc:
            raise AuthenticationFailed("Invalid or expired authentication token.") from exc
        subject = claims["sub"]
        if not isinstance(subject, str) or not subject:
            raise AuthenticationFailed("Invalid driver identity.")
        identity = hashlib.sha256((issuer + "\\0" + subject).encode()).hexdigest()
        user_model = get_user_model()
        user, _ = user_model.objects.get_or_create(
            username="neon:" + identity,
            defaults={
                "password": "!",
                "first_name": str(claims.get("name") or "")[:150],
                "email": str(claims.get("email") or "")[:254],
            },
        )
        if not user.is_active:
            raise AuthenticationFailed("Driver account is disabled.")
        return user, claims
