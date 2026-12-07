from datetime import UTC, datetime, timedelta

import pytest

from route_planner.domain.geography import (
    METERS_PER_MILE,
    Coordinate,
    RouteSection,
    TruckRoute,
)
from route_planner.domain.models import WeatherConditions
from route_planner.domain.weather import (
    HourlyForecast,
    LocationForecast,
)
from route_planner.services.analysis import analyze_routes

DEPARTURE = datetime(2026, 12, 7, 12, tzinfo=UTC)


def make_route(route_id, latitude):
    return TruckRoute(
        id=route_id,
        sections=(
            RouteSection(
                geometry=(
                    Coordinate(latitude, -80),
                    Coordinate(latitude, -79),
                ),
                distance_meters=50 * METERS_PER_MILE,
                duration_seconds=3600,
                spans=(),
            ),
        ),
    )


def make_forecast(coordinate, wind):
    return LocationForecast(
        coordinate=coordinate,
        hourly=tuple(
            HourlyForecast(
                timestamp=(DEPARTURE + timedelta(hours=hour)),
                conditions=WeatherConditions(
                    wind_mph=wind,
                    rain_in_per_hour=0,
                    snow_in_per_hour=0,
                ),
            )
            for hour in range(3)
        ),
    )


def test_complete_route_analysis(monkeypatch):
    monkeypatch.setattr(
        "route_planner.services.analysis.get_weather_forecasts",
        lambda coordinates: [make_forecast(point, 10) for point in coordinates],
    )

    result = analyze_routes(
        [make_route("A", 40)],
        DEPARTURE,
        35000,
        25,
    )

    assert result["route_count"] == 1

    route = result["routes"][0]

    assert route["weather_complete"] is True
    assert len(route["checkpoints"]) == 3

    assert route["risk_summary"]["average_risk"] == 1

    assert route["risk_summary"]["low_miles"] == (pytest.approx(50))

    assert result["recommendation"]["recommended_route_id"] == "A"


def test_weather_and_load_change_recommendation(
    monkeypatch,
):
    monkeypatch.setattr(
        "route_planner.services.analysis.get_weather_forecasts",
        lambda coordinates: [
            make_forecast(
                point,
                48 if point.latitude == 40 else 10,
            )
            for point in coordinates
        ],
    )

    result = analyze_routes(
        [
            make_route("A", 40),
            make_route("B", 41),
        ],
        DEPARTURE,
        35000,
        25,
    )

    assert result["recommendation"]["recommended_route_id"] == "B"

    assert result["recommendation"]["excluded_route_ids"] == ["A"]


def test_missing_forecast_excludes_route(monkeypatch):
    monkeypatch.setattr(
        "route_planner.services.analysis.get_weather_forecasts",
        lambda coordinates: [
            LocationForecast(
                coordinate=point,
                hourly=(),
            )
            for point in coordinates
        ],
    )

    result = analyze_routes(
        [make_route("A", 40)],
        DEPARTURE,
        35000,
    )

    route = result["routes"][0]

    assert route["weather_complete"] is False
    assert route["risk_summary"] is None
    assert route["travel_allowed"] is None

    assert result["recommendation"]["recommended_route_id"] is None

    assert result["recommendation"]["weather_unavailable_route_ids"] == ["A"]


def test_duplicate_weather_coordinates_are_removed(
    monkeypatch,
):
    captured = []

    def fake_weather(coordinates):
        captured.extend(coordinates)

        return [make_forecast(point, 10) for point in coordinates]

    monkeypatch.setattr(
        "route_planner.services.analysis.get_weather_forecasts",
        fake_weather,
    )

    analyze_routes(
        [
            make_route("A", 40),
            make_route("B", 40),
        ],
        DEPARTURE,
        35000,
        25,
    )

    assert len(captured) == 3
