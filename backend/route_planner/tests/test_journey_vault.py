import secrets
from datetime import timedelta

import pytest
from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from route_planner.models import JourneyPlan

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def clear_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def owner():
    return APIClient(
        HTTP_X_JOURNEY_OWNER=secrets.token_hex(32)
    )


@pytest.fixture
def stranger():
    return APIClient(
        HTTP_X_JOURNEY_OWNER=secrets.token_hex(32)
    )


@pytest.fixture
def payload():
    return {
        "origin": "Port Harcourt, Nigeria",
        "destination": "Lagos, Nigeria",
        "departure_time": timezone.now().isoformat(),
        "load_weight_lb": 35000,
        "checkpoint_interval_miles": 25,
        "notes": "Test journey plan",
    }


@pytest.fixture
def journey(owner, payload):
    response = owner.post(
        reverse("route_planner:journeys"),
        payload,
        format="json",
    )
    assert response.status_code == 201
    return response.json()


def share_url(journey):
    return reverse(
        "route_planner:journey-share",
        kwargs={"journey_id": journey["id"]},
    )


def delete_url(journey):
    return reverse(
        "route_planner:journey-delete",
        kwargs={"journey_id": journey["id"]},
    )


def test_create_journey(owner, journey):
    assert journey["origin"] == "Port Harcourt, Nigeria"
    assert journey["sharing_active"] is False
    assert JourneyPlan.objects.count() == 1


def test_history_persists(owner, journey):
    response = owner.get(
        reverse("route_planner:journeys")
    )

    assert response.status_code == 200
    assert len(response.json()["results"]) == 1
    assert response.json()["results"][0]["id"] == journey["id"]


def test_owner_credentials_required():
    response = APIClient().get(
        reverse("route_planner:journeys")
    )
    assert response.status_code == 401


def test_private_history(owner, stranger, journey):
    response = stranger.get(
        reverse("route_planner:journeys")
    )

    assert response.status_code == 200
    assert response.json()["results"] == []


def test_stranger_cannot_delete(stranger, journey):
    response = stranger.delete(
        delete_url(journey)
    )
    assert response.status_code == 404
    assert JourneyPlan.objects.count() == 1


def test_stranger_cannot_share(stranger, journey):
    response = stranger.post(
        share_url(journey)
    )
    assert response.status_code == 404


def test_share_and_view(owner, journey):
    response = owner.post(
        share_url(journey)
    )

    assert response.status_code == 201

    token = response.json()["token"]

    visitor = APIClient(
        HTTP_X_JOURNEY_SHARE=token
    )

    response = visitor.get(
        reverse("route_planner:shared-journey")
    )

    assert response.status_code == 200
    assert response.json()["origin"] == journey["origin"]
    assert "owner_digest" not in response.json()
    assert "share_digest" not in response.json()
    assert "id" not in response.json()
    assert "no-store" in response["Cache-Control"]


@pytest.mark.parametrize(
    "method", ["post", "put", "patch", "delete"]
)
def test_shared_journey_is_read_only(
    owner, journey, method
):
    token = owner.post(
        share_url(journey)
    ).json()["token"]

    visitor = APIClient(
        HTTP_X_JOURNEY_SHARE=token
    )

    response = getattr(visitor, method)(
        reverse("route_planner:shared-journey")
    )

    assert response.status_code == 405


def test_share_token_cannot_manage_journey(
    owner, journey
):
    token = owner.post(
        share_url(journey)
    ).json()["token"]

    visitor = APIClient(
        HTTP_X_JOURNEY_SHARE=token
    )

    response = visitor.delete(
        delete_url(journey)
    )

    assert response.status_code == 401


def test_revoke_sharing(owner, journey):
    token = owner.post(
        share_url(journey)
    ).json()["token"]

    response = owner.delete(
        share_url(journey)
    )

    assert response.status_code == 204

    visitor = APIClient(
        HTTP_X_JOURNEY_SHARE=token
    )

    response = visitor.get(
        reverse("route_planner:shared-journey")
    )

    assert response.status_code == 404


def test_expired_share(owner, journey):
    token = owner.post(
        share_url(journey)
    ).json()["token"]

    JourneyPlan.objects.filter(
        id=journey["id"]
    ).update(
        share_expires_at=timezone.now()
        - timedelta(seconds=1)
    )

    visitor = APIClient(
        HTTP_X_JOURNEY_SHARE=token
    )

    response = visitor.get(
        reverse("route_planner:shared-journey")
    )

    assert response.status_code == 404


def test_new_share_invalidates_previous_link(
    owner, journey
):
    first = owner.post(
        share_url(journey)
    ).json()["token"]

    second = owner.post(
        share_url(journey)
    ).json()["token"]

    assert first != second

    visitor = APIClient(
        HTTP_X_JOURNEY_SHARE=first
    )

    response = visitor.get(
        reverse("route_planner:shared-journey")
    )

    assert response.status_code == 404


def test_owner_can_delete(owner, journey):
    response = owner.delete(
        delete_url(journey)
    )

    assert response.status_code == 204
    assert JourneyPlan.objects.count() == 0


def test_invalid_weight(owner, payload):
    payload["load_weight_lb"] = -100

    response = owner.post(
        reverse("route_planner:journeys"),
        payload,
        format="json",
    )

    assert response.status_code == 400


def test_invalid_interval(owner, payload):
    payload["checkpoint_interval_miles"] = 15

    response = owner.post(
        reverse("route_planner:journeys"),
        payload,
        format="json",
    )

    assert response.status_code == 400


def test_identical_locations(owner, payload):
    payload["destination"] = payload["origin"]

    response = owner.post(
        reverse("route_planner:journeys"),
        payload,
        format="json",
    )

    assert response.status_code == 400


def test_historical_journey_can_be_saved(
    owner, payload
):
    payload["departure_time"] = (
        timezone.now() - timedelta(days=30)
    ).isoformat()

    response = owner.post(
        reverse("route_planner:journeys"),
        payload,
        format="json",
    )

    assert response.status_code == 201
