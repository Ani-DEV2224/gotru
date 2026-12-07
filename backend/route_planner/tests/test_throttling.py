import pytest
from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient

from route_planner.throttles import (
    HealthThrottle,
    LocationSearchThrottle,
    RouteAnalysisThrottle,
    WeatherHeatmapThrottle,
)


@pytest.fixture(autouse=True)
def clean_cache():
    cache.clear()
    yield
    cache.clear()


def test_health_rate():
    assert HealthThrottle.rate == "120/min"


def test_location_search_rate():
    assert LocationSearchThrottle.rate == "60/min"


def test_route_analysis_rate():
    assert RouteAnalysisThrottle.rate == "6/min"


def test_weather_heatmap_rate():
    assert WeatherHeatmapThrottle.rate == "6/min"


def test_health_endpoint_throttles_requests(monkeypatch):
    monkeypatch.setattr(
        HealthThrottle,
        "rate",
        "2/min",
    )

    client = APIClient()

    url = reverse("route_planner:health-check")

    assert client.get(url).status_code == 200
    assert client.get(url).status_code == 200
    assert client.get(url).status_code == 429
