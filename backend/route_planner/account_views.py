import json

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_POST
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, authentication_classes

from .neon_authentication import NeonAuthentication


def response(data, status=200):
    return JsonResponse(data, status=status)


def profile(user):
    return {"id": user.pk, "name": user.first_name, "email": user.email}


def limited(request):
    key = "driver-auth:" + request.META.get("REMOTE_ADDR", "unknown")
    cache.add(key, 0, 60)
    return cache.incr(key) > 10


def payload(request):
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeError):
        return {}
    return data if isinstance(data, dict) else {}


@never_cache
@ensure_csrf_cookie
@api_view(["GET"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
def account_session(request):
    if not settings.GOTRU_DRIVER_ACCOUNTS:
        return response({"detail": "Accounts are not enabled."}, 404)
    return response({"user": profile(request.user) if request.user and request.user.is_authenticated else None})


@never_cache
@csrf_protect
@require_POST
def account_register(request):
    if not settings.GOTRU_DRIVER_ACCOUNTS:
        return response({"detail": "Accounts are not enabled."}, 404)
    if limited(request):
        return response({"detail": "Too many attempts. Try again shortly."}, 429)
    data = payload(request)
    name, email, password = (data.get(key, "") for key in ("name", "email", "password"))
    if not all(isinstance(value, str) for value in (name, email, password)):
        return response({"detail": "Invalid registration details."}, 400)
    name, email = name.strip(), email.strip().lower()
    if not name or len(name) > 150 or not email or len(email) > 150 or len(password) > 128:
        return response({"detail": "Provide valid name, email and password."}, 400)
    if data.get("preview_acknowledged") is not True:
        return response({"detail": "Acknowledge the development preview."}, 400)
    user = get_user_model()(username=email, email=email, first_name=name)
    try:
        validate_email(email)
        validate_password(password, user)
    except ValidationError as exc:
        return response({"detail": " ".join(exc.messages)}, 400)
    try:
        with transaction.atomic():
            user.set_password(password)
            user.save()
    except IntegrityError:
        return response({"detail": "Unable to register. Try signing in."}, 409)
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    return response({"user": profile(user)}, 201)


@never_cache
@csrf_protect
@require_POST
def account_login(request):
    if not settings.GOTRU_DRIVER_ACCOUNTS:
        return response({"detail": "Accounts are not enabled."}, 404)
    if limited(request):
        return response({"detail": "Too many attempts. Try again shortly."}, 429)
    data = payload(request)
    email, password = data.get("email", ""), data.get("password", "")
    if not isinstance(email, str) or not isinstance(password, str) or len(password) > 128:
        return response({"detail": "Invalid email or password."}, 400)
    user = authenticate(request, username=email.strip().lower(), password=password)
    if user is None:
        return response({"detail": "Invalid email or password."}, 401)
    login(request, user)
    return response({"user": profile(user)})


@never_cache
@csrf_protect
@require_POST
def account_logout(request):
    logout(request)
    return response({"user": None})


@never_cache
@api_view(["POST"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
def account_profile(request):
    if not settings.GOTRU_DRIVER_ACCOUNTS:
        return response({"detail": "Accounts are not enabled."}, 404)
    if not request.user or not request.user.is_authenticated:
        return response({"detail": "Sign in first."}, 401)
    name = request.data.get("name")
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 150:
        return response({"detail": "Enter a valid full name."}, 400)
    request.user.first_name = name.strip()
    request.user.save(update_fields=["first_name"])
    return response({"user": profile(request.user)})
