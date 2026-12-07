from django.urls import reverse
from rest_framework.test import APIClient

from route_planner.services.exceptions import ExternalAPIError


def valid_request():
    return {
        "coordinates": [
            {
                "latitude": 40,
                "longitude": -80,
            }
        ],
        "load_weight_lb": 35000,
    }


def test_heatmap_endpoint_success(monkeypatch):
    monkeypatch.setattr(
        "route_planner.views.generate_heatmap",
        lambda **kwargs: {
            "provider": "Open-Meteo",
            "frame_count": 49,
        },
    )

    response = APIClient().post(
        reverse("route_planner:weather-heatmap"),
        valid_request(),
        format="json",
    )

    assert response.status_code == 200
    assert response.json()["frame_count"] == 49


def test_heatmap_endpoint_rejects_empty_coordinates():
    response = APIClient().post(
        reverse("route_planner:weather-heatmap"),
        {
            "coordinates": [],
            "load_weight_lb": 35000,
        },
        format="json",
    )

    assert response.status_code == 400


def test_heatmap_endpoint_rejects_invalid_latitude():
    payload = valid_request()

    payload["coordinates"][0]["latitude"] = 100

    response = APIClient().post(
        reverse("route_planner:weather-heatmap"),
        payload,
        format="json",
    )

    assert response.status_code == 400


def test_heatmap_endpoint_rejects_negative_load():
    payload = valid_request()

    payload["load_weight_lb"] = -10

    response = APIClient().post(
        reverse("route_planner:weather-heatmap"),
        payload,
        format="json",
    )

    assert response.status_code == 400


def test_heatmap_endpoint_handles_provider_failure(
    monkeypatch,
):
    def fail(**kwargs):
        raise ExternalAPIError("Weather provider unavailable.")

    monkeypatch.setattr(
        "route_planner.views.generate_heatmap",
        fail,
    )

    response = APIClient().post(
        reverse("route_planner:weather-heatmap"),
        valid_request(),
        format="json",
    )

    assert response.status_code == 502


def test_heatmap_endpoint_rejects_get():
    response = APIClient().get(reverse("route_planner:weather-heatmap"))

    assert response.status_code == 405
