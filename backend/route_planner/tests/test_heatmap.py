from datetime import UTC, datetime, timedelta

import pytest

from route_planner.domain.geography import Coordinate
from route_planner.domain.models import WeatherConditions
from route_planner.domain.weather import (
    HourlyForecast,
    LocationForecast,
)
from route_planner.services.heatmap import generate_heatmap

START = datetime(2026, 12, 7, 12, tzinfo=UTC)

POINT = Coordinate(40, -80)


def make_forecast(
    coordinate,
    wind=10,
    hours=49,
):
    return LocationForecast(
        coordinate=coordinate,
        hourly=tuple(
            HourlyForecast(
                timestamp=(START + timedelta(hours=hour)),
                conditions=WeatherConditions(
                    wind_mph=wind,
                    rain_in_per_hour=0,
                    snow_in_per_hour=0,
                ),
            )
            for hour in range(hours)
        ),
    )


def mock_forecasts(monkeypatch, wind=10, hours=49):
    monkeypatch.setattr(
        "route_planner.services.heatmap.get_weather_forecasts",
        lambda coordinates: [
            make_forecast(point, wind, hours) for point in coordinates
        ],
    )


def test_generates_all_49_frames(monkeypatch):
    mock_forecasts(monkeypatch)

    result = generate_heatmap([POINT], START, 35000)

    assert result["frame_count"] == 49
    assert result["forecast_hours"] == 48
    assert result["frames"][0]["hour"] == 0
    assert result["frames"][-1]["hour"] == 48


def test_forecast_frame_timestamps(monkeypatch):
    mock_forecasts(monkeypatch)

    result = generate_heatmap([POINT], START, 35000)

    assert (
        result["frames"][-1]["timestamp"] == (START + timedelta(hours=48)).isoformat()
    )


@pytest.mark.parametrize(
    "wind, weight, expected_level, expected_intensity",
    [
        (10, 20000, "low", 0),
        (30, 20000, "moderate", 0.25),
        (40, 20000, "high", 0.50),
        (48, 20000, "severe", 0.75),
        (48, 35000, "no_travel", 1),
    ],
)
def test_heatmap_risk_intensity(
    monkeypatch,
    wind,
    weight,
    expected_level,
    expected_intensity,
):
    mock_forecasts(monkeypatch, wind)

    result = generate_heatmap([POINT], START, weight)

    feature = result["frames"][0]["geojson"]["features"][0]

    properties = feature["properties"]

    assert properties["risk_level"] == expected_level

    assert properties["weight"] == (pytest.approx(expected_intensity))


def test_geojson_coordinate_order(monkeypatch):
    mock_forecasts(monkeypatch)

    result = generate_heatmap([POINT], START, 35000)

    feature = result["frames"][0]["geojson"]["features"][0]

    assert feature["geometry"]["coordinates"] == ([-80, 40])


def test_missing_forecast_is_unknown(monkeypatch):
    mock_forecasts(monkeypatch, hours=1)

    result = generate_heatmap([POINT], START, 35000)

    frame = result["frames"][1]

    properties = frame["geojson"]["features"][0]["properties"]

    assert frame["unavailable_points"] == 1
    assert properties["available"] is False
    assert properties["risk_level"] == "unknown"
    assert properties["weight"] is None


def test_duplicate_coordinates_removed(monkeypatch):
    mock_forecasts(monkeypatch)

    result = generate_heatmap([POINT, POINT], START, 35000)

    assert result["point_count"] == 1


def test_empty_coordinates_rejected():
    with pytest.raises(ValueError):
        generate_heatmap([], START, 35000)


def test_invalid_load_rejected():
    with pytest.raises(ValueError):
        generate_heatmap([POINT], START, -1)


def test_naive_start_time_rejected():
    with pytest.raises(ValueError):
        generate_heatmap(
            [POINT],
            datetime(2026, 12, 7, 12),
            35000,
        )


def test_excessive_coordinates_rejected():
    coordinates = [Coordinate(40, -80 + index * 0.01) for index in range(101)]

    with pytest.raises(ValueError):
        generate_heatmap(coordinates, START, 35000)
