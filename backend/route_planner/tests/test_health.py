from django.urls import reverse
from rest_framework.test import APIClient


def test_health_endpoint_returns_success():
    client = APIClient()

    response = client.get(reverse("route_planner:health-check"))

    assert response.status_code == 200


def test_health_endpoint_returns_correct_payload():
    client = APIClient()

    response = client.get(reverse("route_planner:health-check"))

    assert response.json() == {
        "status": "ok",
        "service": "GOtru API",
        "version": "1.0.0",
    }


def test_health_endpoint_rejects_post_requests():
    client = APIClient()

    response = client.post(
        reverse("route_planner:health-check"),
        {},
        format="json",
    )

    assert response.status_code == 405


def test_root_health_endpoint():
    client = APIClient()

    response = client.get("/")

    assert response.status_code == 200

    assert response.json()["service"] == "GOtru API"
