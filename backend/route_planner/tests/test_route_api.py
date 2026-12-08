from datetime import timedelta

from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from route_planner.services.exceptions import (
    ExternalAPIError,
)


def valid_trip():
    return {
        "origin": {
            "latitude": 41.8781,
            "longitude": -87.6298,
        },
        "destination": {
            "latitude": 42.3314,
            "longitude": -83.0458,
        },
        "departure_time": (timezone.now() + timedelta(hours=1)).isoformat(),
        "load_weight_lb": 35000,
        "checkpoint_interval_miles": 25,
    }


def test_location_endpoint_rejects_short_query():
    response = APIClient().get(
        reverse("route_planner:location-search"),
        {"q": "Ch"},
    )

    assert response.status_code == 400


def test_location_endpoint_without_tomtom_key(settings):
    settings.TOMTOM_API_KEY = ""

    cache.clear()

    response = APIClient().get(
        reverse("route_planner:location-search"),
        {"q": "Chicago"},
    )

    assert response.status_code == 503


def test_route_endpoint_without_tomtom_key(settings):
    settings.TOMTOM_API_KEY = ""

    response = APIClient().post(
        reverse("route_planner:route-analysis"),
        valid_trip(),
        format="json",
    )

    assert response.status_code == 503


def test_invalid_checkpoint_interval():
    payload = valid_trip()

    payload["checkpoint_interval_miles"] = 15

    response = APIClient().post(
        reverse("route_planner:route-analysis"),
        payload,
        format="json",
    )

    assert response.status_code == 400


def test_identical_origin_and_destination():
    payload = valid_trip()

    payload["destination"] = payload["origin"]

    response = APIClient().post(
        reverse("route_planner:route-analysis"),
        payload,
        format="json",
    )

    assert response.status_code == 400


def test_past_departure_is_rejected():
    payload = valid_trip()

    payload["departure_time"] = (timezone.now() - timedelta(days=1)).isoformat()

    response = APIClient().post(
        reverse("route_planner:route-analysis"),
        payload,
        format="json",
    )

    assert response.status_code == 400


def test_route_provider_failure(monkeypatch):
    def fail(**kwargs):
        raise ExternalAPIError("Routing provider unavailable.")

    monkeypatch.setattr(
        "route_planner.views.get_truck_routes",
        fail,
    )

    response = APIClient().post(
        reverse("route_planner:route-analysis"),
        valid_trip(),
        format="json",
    )

    assert response.status_code == 502
