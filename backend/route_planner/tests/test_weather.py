from datetime import UTC, datetime

import pytest

from route_planner.domain.geography import Coordinate
from route_planner.domain.models import RiskLevel
from route_planner.domain.risk import assess_weather
from route_planner.services.exceptions import (
    WeatherUnavailableError,
)
from route_planner.services.weather import (
    normalize_weather,
    parse_forecast,
    weather_at_eta,
)


def make_weather_payload():
    return {
        "utc_offset_seconds": 0,
        "hourly_units": {
            "wind_speed_10m": "mp/h",
            "rain": "mm",
            "showers": "mm",
            "snowfall": "cm",
        },
        "hourly": {
            "time": [
                "2026-12-07T12:00",
                "2026-12-07T13:00",
                "2026-12-07T14:00",
            ],
            "wind_speed_10m": [20, 48, 35],
            "rain": [0, 2.54, 0],
            "showers": [0, 2.54, 0],
            "snowfall": [0, 0, 2.54],
        },
    }


def test_rainfall_conversion():
    weather = normalize_weather(20, 25.4, 0, 0)

    assert weather.rain_in_per_hour == pytest.approx(1)


def test_combined_rain_and_showers():
    weather = normalize_weather(20, 12.7, 12.7, 0)

    assert weather.rain_in_per_hour == pytest.approx(1)


def test_snowfall_conversion():
    weather = normalize_weather(20, 0, 0, 2.54)

    assert weather.snow_in_per_hour == pytest.approx(1)


def test_wind_speed_is_preserved():
    weather = normalize_weather(48, 0, 0, 0)

    assert weather.wind_mph == 48


def test_parse_hourly_forecast():
    forecast = parse_forecast(
        make_weather_payload(),
        Coordinate(41.8781, -87.6298),
    )

    assert len(forecast.hourly) == 3

    assert forecast.hourly[0].timestamp == datetime(2026, 12, 7, 12, tzinfo=UTC)


def test_exact_hour_weather_selection():
    forecast = parse_forecast(
        make_weather_payload(),
        Coordinate(41.8781, -87.6298),
    )

    weather = weather_at_eta(
        forecast,
        datetime(2026, 12, 7, 13, tzinfo=UTC),
    )

    assert weather.wind_mph == 48


def test_partial_hour_weather_selection():
    forecast = parse_forecast(
        make_weather_payload(),
        Coordinate(41.8781, -87.6298),
    )

    weather = weather_at_eta(
        forecast,
        datetime(2026, 12, 7, 12, 30, tzinfo=UTC),
    )

    assert weather.wind_mph == 48

    assert weather.rain_in_per_hour == pytest.approx(0.2)


def test_missing_weather_is_not_assumed_safe():
    payload = make_weather_payload()

    payload["hourly"]["wind_speed_10m"][1] = None

    forecast = parse_forecast(
        payload,
        Coordinate(41.8781, -87.6298),
    )

    with pytest.raises(WeatherUnavailableError):
        weather_at_eta(
            forecast,
            datetime(2026, 12, 7, 13, tzinfo=UTC),
        )


def test_unavailable_future_forecast():
    forecast = parse_forecast(
        make_weather_payload(),
        Coordinate(41.8781, -87.6298),
    )

    with pytest.raises(WeatherUnavailableError):
        weather_at_eta(
            forecast,
            datetime(2026, 12, 20, 12, tzinfo=UTC),
        )


def test_invalid_provider_response():
    with pytest.raises(WeatherUnavailableError):
        parse_forecast(
            {},
            Coordinate(41.8781, -87.6298),
        )


def test_reject_naive_eta():
    forecast = parse_forecast(
        make_weather_payload(),
        Coordinate(41.8781, -87.6298),
    )

    with pytest.raises(ValueError):
        weather_at_eta(
            forecast,
            datetime(2026, 12, 7, 13),
        )


def test_weather_integration_with_risk_engine():
    forecast = parse_forecast(
        make_weather_payload(),
        Coordinate(41.8781, -87.6298),
    )

    weather = weather_at_eta(
        forecast,
        datetime(2026, 12, 7, 13, tzinfo=UTC),
    )

    risk = assess_weather(
        weather,
        load_weight_lb=35_000,
    )

    assert risk.level == RiskLevel.NO_TRAVEL
    assert risk.travel_allowed is False


def test_invalid_forecast_units():
    payload = make_weather_payload()

    payload["hourly_units"]["rain"] = "inch"

    with pytest.raises(WeatherUnavailableError):
        parse_forecast(
            payload,
            Coordinate(41.8781, -87.6298),
        )


def test_forecast_serialization():
    forecast = parse_forecast(
        make_weather_payload(),
        Coordinate(41.8781, -87.6298),
    )

    result = forecast.to_dict()

    assert result["latitude"] == 41.8781
    assert result["longitude"] == -87.6298
    assert len(result["hourly"]) == 3

    assert result["hourly"][0]["wind_mph"] == 20
