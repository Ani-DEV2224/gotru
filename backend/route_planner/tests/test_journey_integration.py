from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APIClient

from route_planner.domain.geography import (
    Coordinate,
    RouteSection,
    TruckRoute,
)
from route_planner.domain.models import WeatherConditions
from route_planner.domain.weather import (
    HourlyForecast,
    LocationForecast,
)


def test_complete_journey_api(monkeypatch):
    departure = timezone.now().replace(
        minute=0,
        second=0,
        microsecond=0,
    ) + timedelta(hours=1)

    origin = Coordinate(41.8781, -87.6298)
    destination = Coordinate(42.3314, -83.0458)

    def make_route(route_id, midpoint, miles, duration):
        return TruckRoute(
            id=route_id,
            sections=(
                RouteSection(
                    geometry=(
                        origin,
                        midpoint,
                        destination,
                    ),
                    distance_meters=miles * 1609.344,
                    duration_seconds=duration,
                    spans=(),
                ),
            ),
        )

    routes = [
        make_route(
            "route-1",
            Coordinate(41.68, -86.25),
            285,
            18000,
        ),
        make_route(
            "route-2",
            Coordinate(42.29, -85.58),
            305,
            19800,
        ),
        make_route(
            "route-3",
            Coordinate(41.20, -85.10),
            330,
            21600,
        ),
    ]

    def mock_routing(*args, **kwargs):
        return routes

    def mock_weather(coordinates, *args, **kwargs):
        return [
            LocationForecast(
                coordinate=coordinate,
                hourly=tuple(
                    HourlyForecast(
                        timestamp=departure + timedelta(hours=hour),
                        conditions=WeatherConditions(
                            wind_mph=15,
                            rain_in_per_hour=0,
                            snow_in_per_hour=0,
                        ),
                    )
                    for hour in range(49)
                ),
            )
            for coordinate in coordinates
        ]

    monkeypatch.setattr(
        "route_planner.views.get_truck_routes",
        mock_routing,
    )

    monkeypatch.setattr(
        "route_planner.services.analysis.get_weather_forecasts",
        mock_weather,
    )

    client = APIClient()

    response = client.post(
        "/api/v1/routes/analyze/",
        {
            "origin": origin.to_dict(),
            "destination": destination.to_dict(),
            "departure_time": departure.isoformat(),
            "load_weight_lb": 35000,
            "checkpoint_interval_miles": 25,
        },
        format="json",
    )

    assert response.status_code == 200, response.data

    result = response.data

    assert result["route_count"] == 3

    assert (
        result["recommendation"]["recommended_route_id"]
        == "route-1"
    )

    assert len(result["routes"]) == 3

    for route in result["routes"]:
        assert route["distance_miles"] > 0
        assert route["duration_seconds"] > 0
        assert route["weather_complete"] is True
        assert route["travel_allowed"] is True

        assert len(route["checkpoints"]) > 2

        assert route["geometry"]["type"] == "LineString"

        risk_geometry = route["risk_geometry"]

        assert risk_geometry["type"] == "FeatureCollection"

        features = risk_geometry["features"]

        assert len(features) == len(route["checkpoints"]) - 1

        for feature in features:
            assert feature["geometry"]["type"] == "LineString"
            assert len(feature["geometry"]["coordinates"]) >= 2
            assert feature["properties"]["risk_level"] == "low"

        assert (
            features[0]["geometry"]["coordinates"][0]
            == route["geometry"]["coordinates"][0]
        )

        assert (
            features[-1]["geometry"]["coordinates"][-1]
            == route["geometry"]["coordinates"][-1]
        )

        assert route["risk_summary"]["average_risk"] == 1

        assert route["checkpoints"][0]["kind"] == "origin"

        assert (
            route["checkpoints"][-1]["kind"]
            == "destination"
        )

        for checkpoint in route["checkpoints"]:
            assert checkpoint["risk"]["level"] == "low"
            assert checkpoint["eta"]
            assert checkpoint["weather"] is not None

