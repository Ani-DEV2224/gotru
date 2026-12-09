import hashlib
import math
import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.cache import add_never_cache_headers
from rest_framework import serializers
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, authentication_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .models import JourneyPlan
from .neon_authentication import NeonAuthentication


class VaultThrottle(AnonRateThrottle):
    scope = "journey_vault"
    rate = "60/min"


class JourneyPlanSerializer(serializers.ModelSerializer):
    checkpoint_interval_miles = serializers.ChoiceField(choices=[10, 25, 50])
    load_weight_lb = serializers.FloatField(min_value=0, max_value=200000)
    sharing_active = serializers.SerializerMethodField()
    destination_latitude = serializers.FloatField(min_value=-90, max_value=90, required=False, allow_null=True)
    destination_longitude = serializers.FloatField(min_value=-180, max_value=180, required=False, allow_null=True)

    class Meta:
        model = JourneyPlan
        fields = (
            "id", "origin", "destination", "departure_time", "load_weight_lb",
            "checkpoint_interval_miles", "notes", "created_at", "sharing_active",
            "share_expires_at", "status", "started_at", "finished_at",
            "destination_latitude", "destination_longitude",
        )
        read_only_fields = ("id", "created_at", "sharing_active", "share_expires_at",
                            "status", "started_at", "finished_at")

    def get_sharing_active(self, obj):
        return bool(
            obj.share_digest and obj.share_expires_at
            and obj.share_expires_at > timezone.now()
        )

    def validate(self, attrs):
        if attrs["origin"].casefold() == attrs["destination"].casefold():
            raise serializers.ValidationError("Choose different locations.")
        lat, lon = attrs.get("destination_latitude"), attrs.get("destination_longitude")
        if (lat is None) != (lon is None):
            raise serializers.ValidationError("Provide both destination coordinates.")
        if lat is not None and not (math.isfinite(lat) and math.isfinite(lon)):
            raise serializers.ValidationError("Invalid destination coordinates.")
        return attrs


def digest(token):
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def owner_digest(request):
    token = request.headers.get("X-Journey-Owner", "")
    if not re.fullmatch(r"[a-f0-9]{64}", token):
        return None
    return digest(token)


def owned_records(request):
    if settings.GOTRU_DRIVER_ACCOUNTS:
        if not request.user or not request.user.is_authenticated:
            return None
        return JourneyPlan.objects.filter(driver=request.user)
    owner = owner_digest(request)
    if owner is None:
        return None
    return JourneyPlan.objects.filter(owner_digest=owner, driver__isnull=True)


def private_response(data=None, status=200):
    response = Response(data, status=status)
    add_never_cache_headers(response)
    response["Referrer-Policy"] = "no-referrer"
    return response


@api_view(["GET", "POST"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
@throttle_classes([VaultThrottle])
def journeys(request):
    records = owned_records(request)
    if records is None:
        return private_response({"detail": "Authentication required."}, 401)
    if request.method == "GET":
        return private_response({"results": JourneyPlanSerializer(records[:100], many=True).data})
    serializer = JourneyPlanSerializer(data=request.data)
    if not serializer.is_valid():
        return private_response(serializer.errors, 400)
    if records.count() >= 100:
        return private_response({"detail": "Delete an older plan before saving more."}, 409)
    if settings.GOTRU_DRIVER_ACCOUNTS:
        with transaction.atomic():
            get_user_model().objects.select_for_update().get(pk=request.user.pk)
            if records.filter(status__in=["active", "paused"]).exists():
                return private_response({"detail": "Finish or cancel your current journey before planning another. Resume a paused journey first."}, 409)
            if serializer.validated_data.get("destination_latitude") is None:
                return private_response({"detail": "Destination coordinates are required to initialize a journey."}, 400)
            item = serializer.save(driver=request.user, owner_digest="", status="active", started_at=timezone.now())
    else:
        item = serializer.save(owner_digest=owner_digest(request))
    return private_response(JourneyPlanSerializer(item).data, 201)


@api_view(["DELETE"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
@throttle_classes([VaultThrottle])
def journey_delete(request, journey_id):
    records = owned_records(request)
    if records is None:
        return private_response({"detail": "Authentication required."}, 401)
    if settings.GOTRU_DRIVER_ACCOUNTS and records.filter(id=journey_id, status="cancelled").exists():
        return private_response({"detail": "Cancelled trips are retained in your history."}, 409)
    if records.filter(id=journey_id, status__in=["active", "paused"]).exists():
        return private_response({"detail": "Complete or cancel this journey first."}, 409)
    count, _ = records.filter(id=journey_id).exclude(status__in=["active", "paused", "cancelled"] if settings.GOTRU_DRIVER_ACCOUNTS else ["active", "paused"]).delete()
    if not count:
        return private_response({"detail": "Journey not found."}, 404)
    return private_response(status=204)


@api_view(["POST", "DELETE"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
@throttle_classes([VaultThrottle])
def journey_share(request, journey_id):
    records = owned_records(request)
    if records is None:
        return private_response({"detail": "Authentication required."}, 401)
    records = records.filter(id=journey_id)
    if request.method == "DELETE":
        if not records.update(share_digest=None, share_expires_at=None):
            return private_response({"detail": "Journey not found."}, 404)
        return private_response(status=204)
    token = secrets.token_urlsafe(32)
    expires = timezone.now() + timedelta(days=7)
    if not records.update(share_digest=digest(token), share_expires_at=expires):
        return private_response({"detail": "Journey not found."}, 404)
    return private_response({"token": token, "expires_at": expires.isoformat()}, 201)


@api_view(["GET"])
@throttle_classes([VaultThrottle])
def shared_journey(request):
    token = request.headers.get("X-Journey-Share", "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        return private_response({"detail": "Shared journey unavailable."}, 404)
    item = JourneyPlan.objects.filter(
        share_digest=digest(token), share_expires_at__gt=timezone.now()
    ).first()
    if item is None:
        return private_response({"detail": "Shared journey unavailable."}, 404)
    data = dict(JourneyPlanSerializer(item).data)
    for field in ("id", "sharing_active", "share_expires_at", "destination_latitude", "destination_longitude", "notes"):
        data.pop(field, None)
    return private_response(data)

@api_view(["POST"])
@authentication_classes([NeonAuthentication, SessionAuthentication])
@throttle_classes([VaultThrottle])
def journey_transition(request, journey_id):
    if not settings.GOTRU_DRIVER_ACCOUNTS:
        return private_response({"detail": "Trip management is not enabled."}, 404)
    records = owned_records(request)
    if records is None:
        return private_response({"detail": "Authentication required."}, 401)
    operation = request.data.get("operation")
    transitions = {
        "start": (("draft",), "active"),
        "pause": (("active",), "paused"),
        "resume": (("paused",), "active"),
        "complete": (("active",), "completed"),
        "cancel": (("draft", "active", "paused"), "cancelled"),
    }
    if not isinstance(operation, str) or operation not in transitions:
        return private_response({"detail": "Invalid journey operation."}, 400)
    previous, target = transitions[operation]
    try:
        with transaction.atomic():
            get_user_model().objects.select_for_update().get(pk=request.user.pk)
            item = records.select_for_update().filter(id=journey_id).first()
            if item is None:
                return private_response({"detail": "Journey not found."}, 404)
            if item.status not in previous:
                return private_response({"detail": "Invalid journey state."}, 409)
            now = timezone.now()
            if operation == "start":
                if records.filter(status__in=["active", "paused"]).exclude(pk=item.pk).exists():
                    return private_response({"detail": "Finish or cancel your current journey before starting another."}, 409)
                if item.departure_time > now:
                    return private_response({"detail": "Trip departure is in the future."}, 409)
                item.started_at = now
            elif operation == "complete":
                if item.departure_time > now:
                    return private_response({"detail": "The planned departure time has not arrived."}, 409)
                if item.destination_latitude is None or item.destination_longitude is None:
                    return private_response({"detail": "Destination coordinates unavailable."}, 409)
                try:
                    lat = float(request.data["latitude"])
                    lon = float(request.data["longitude"])
                    accuracy = float(request.data["accuracy"])
                except (KeyError, TypeError, ValueError, OverflowError):
                    return private_response({"detail": "Arrival location is required."}, 400)
                if not all(map(math.isfinite, (lat, lon, accuracy))) or not (
                    -90 <= lat <= 90 and -180 <= lon <= 180 and 0 < accuracy <= 100
                ):
                    return private_response({"detail": "Accurate arrival location is required."}, 400)
                dlat = math.radians(lat - item.destination_latitude)
                dlon = math.radians(lon - item.destination_longitude)
                a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat)) * math.cos(
                    math.radians(item.destination_latitude)
                ) * math.sin(dlon / 2)**2
                distance = 6371000 * 2 * math.asin(math.sqrt(min(1, max(0, a))))
                if distance + accuracy > 200:
                    return private_response({"detail": "Destination has not been reached."}, 409)
                item.finished_at = now
            elif operation == "cancel":
                item.finished_at = now
            item.status = target
            item.save(update_fields=["status", "started_at", "finished_at"])
    except IntegrityError:
        return private_response({"detail": "You already have an active or paused journey."}, 409)
    return private_response(JourneyPlanSerializer(item).data)
