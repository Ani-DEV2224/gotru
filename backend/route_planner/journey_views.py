import hashlib
import re
import secrets
from datetime import timedelta

from django.utils import timezone
from django.utils.cache import add_never_cache_headers
from rest_framework import serializers
from rest_framework.decorators import api_view, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .models import JourneyPlan


class VaultThrottle(AnonRateThrottle):
    scope = "journey_vault"
    rate = "60/min"


class JourneyPlanSerializer(serializers.ModelSerializer):
    checkpoint_interval_miles = serializers.ChoiceField(choices=[10, 25, 50])
    load_weight_lb = serializers.FloatField(min_value=0, max_value=200000)
    sharing_active = serializers.SerializerMethodField()

    class Meta:
        model = JourneyPlan
        fields = (
            "id", "origin", "destination", "departure_time", "load_weight_lb",
            "checkpoint_interval_miles", "notes", "created_at", "sharing_active",
            "share_expires_at",
        )
        read_only_fields = ("id", "created_at", "sharing_active", "share_expires_at")

    def get_sharing_active(self, obj):
        return bool(
            obj.share_digest and obj.share_expires_at
            and obj.share_expires_at > timezone.now()
        )

    def validate(self, attrs):
        if attrs["origin"].casefold() == attrs["destination"].casefold():
            raise serializers.ValidationError("Choose different locations.")
        return attrs


def digest(token):
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def owner_digest(request):
    token = request.headers.get("X-Journey-Owner", "")
    if not re.fullmatch(r"[a-f0-9]{64}", token):
        return None
    return digest(token)


def private_response(data=None, status=200):
    response = Response(data, status=status)
    add_never_cache_headers(response)
    response["Referrer-Policy"] = "no-referrer"
    return response


@api_view(["GET", "POST"])
@throttle_classes([VaultThrottle])
def journeys(request):
    owner = owner_digest(request)
    if owner is None:
        return private_response({"detail": "Owner credential required."}, 401)
    records = JourneyPlan.objects.filter(owner_digest=owner)
    if request.method == "GET":
        return private_response({"results": JourneyPlanSerializer(records[:100], many=True).data})
    serializer = JourneyPlanSerializer(data=request.data)
    if not serializer.is_valid():
        return private_response(serializer.errors, 400)
    if records.count() >= 100:
        return private_response({"detail": "Delete an older plan before saving more."}, 409)
    item = serializer.save(owner_digest=owner)
    return private_response(JourneyPlanSerializer(item).data, 201)


@api_view(["DELETE"])
@throttle_classes([VaultThrottle])
def journey_delete(request, journey_id):
    owner = owner_digest(request)
    if owner is None:
        return private_response({"detail": "Owner credential required."}, 401)
    count, _ = JourneyPlan.objects.filter(id=journey_id, owner_digest=owner).delete()
    if not count:
        return private_response({"detail": "Journey not found."}, 404)
    return private_response(status=204)


@api_view(["POST", "DELETE"])
@throttle_classes([VaultThrottle])
def journey_share(request, journey_id):
    owner = owner_digest(request)
    if owner is None:
        return private_response({"detail": "Owner credential required."}, 401)
    records = JourneyPlan.objects.filter(id=journey_id, owner_digest=owner)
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
    for field in ("id", "sharing_active", "share_expires_at"):
        data.pop(field, None)
    return private_response(data)
