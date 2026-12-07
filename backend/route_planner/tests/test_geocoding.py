from django.core.cache import cache

from route_planner.services.geocoding import (
    search_locations,
)


def test_location_search(monkeypatch):
    cache.clear()

    monkeypatch.setattr(
        "route_planner.services.geocoding.here_get",
        lambda *args: {
            "items": [
                {
                    "id": "test-location",
                    "title": "Chicago",
                    "address": {"label": "Chicago, Illinois, USA"},
                    "position": {
                        "lat": 41.8781,
                        "lng": -87.6298,
                    },
                }
            ]
        },
    )

    results = search_locations("Chicago")

    assert len(results) == 1
    assert results[0].coordinate.latitude == 41.8781

    assert results[0].label == ("Chicago, Illinois, USA")


def test_short_query_returns_empty_results():
    assert search_locations("Ch") == []


def test_repeated_location_search_uses_cache(
    monkeypatch,
):
    cache.clear()

    calls = []

    def fake_request(url, params):
        calls.append(params)

        return {"items": []}

    monkeypatch.setattr(
        "route_planner.services.geocoding.here_get",
        fake_request,
    )

    search_locations("Detroit")
    search_locations("Detroit")

    assert len(calls) == 1


def test_empty_provider_results(monkeypatch):
    cache.clear()

    monkeypatch.setattr(
        "route_planner.services.geocoding.here_get",
        lambda *args: {"items": []},
    )

    assert search_locations("Unmatched location") == []
