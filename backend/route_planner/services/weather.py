import hashlib
from datetime import UTC, datetime, timedelta

import httpx
from django.conf import settings
from django.core.cache import cache

from route_planner.domain.geography import Coordinate
from route_planner.domain.models import WeatherConditions
from route_planner.domain.weather import (
    HourlyForecast,
    LocationForecast,
)

from .exceptions import (
    ExternalAPIError,
    WeatherUnavailableError,
)

MM_PER_INCH = 25.4
CM_PER_INCH = 2.54

MAX_BATCH_SIZE = 25
FORECAST_DAYS = 7

HOURLY_VARIABLES = (
    "wind_speed_10m",
    "rain",
    "showers",
    "snowfall",
)


def normalize_weather(
    wind_mph: float,
    rain_mm: float,
    showers_mm: float,
    snowfall_cm: float,
) -> WeatherConditions:
    """Convert provider measurements to GOtru units."""

    return WeatherConditions(
        wind_mph=float(wind_mph),
        rain_in_per_hour=(float(rain_mm) + float(showers_mm)) / MM_PER_INCH,
        snow_in_per_hour=(float(snowfall_cm) / CM_PER_INCH),
    )


def parse_forecast(
    payload: dict,
    coordinate: Coordinate,
) -> LocationForecast:
    """Parse hourly forecast data without inventing values."""

    try:
        hourly = payload["hourly"]
        timestamps = hourly["time"]
        units = payload["hourly_units"]

        if units["wind_speed_10m"] != "mp/h" and units["wind_speed_10m"] != "mph":
            raise ValueError("Unexpected wind unit.")

        if (
            units["rain"] != "mm"
            or units["showers"] != "mm"
            or units["snowfall"] != "cm"
        ):
            raise ValueError("Unexpected precipitation units.")

        if payload.get("utc_offset_seconds", 0) != 0:
            raise ValueError("Unexpected forecast timezone.")

        forecasts = []

        for index, timestamp in enumerate(timestamps):
            values = [hourly[variable][index] for variable in HOURLY_VARIABLES]

            # Missing weather is not equivalent to zero risk.
            if any(value is None for value in values):
                continue

            forecast_time = datetime.fromisoformat(timestamp).replace(tzinfo=UTC)

            conditions = normalize_weather(*values)

            forecasts.append(
                HourlyForecast(
                    timestamp=forecast_time,
                    conditions=conditions,
                )
            )

    except KeyError, TypeError, ValueError, IndexError:
        raise WeatherUnavailableError(
            "Invalid forecast data returned by Open-Meteo."
        ) from None

    if not forecasts:
        raise WeatherUnavailableError("No usable hourly forecast is available.")

    return LocationForecast(
        coordinate=coordinate,
        hourly=tuple(forecasts),
    )


def get_weather_batch(
    coordinates: list[Coordinate],
) -> list[LocationForecast]:
    """Retrieve forecasts for multiple geographic points."""

    if not coordinates:
        return []

    if len(coordinates) > MAX_BATCH_SIZE:
        raise ValueError(f"Weather batches cannot exceed {MAX_BATCH_SIZE} coordinates.")

    params = {
        "latitude": ",".join(str(point.latitude) for point in coordinates),
        "longitude": ",".join(str(point.longitude) for point in coordinates),
        "hourly": ",".join(HOURLY_VARIABLES),
        "wind_speed_unit": "mph",
        "precipitation_unit": "mm",
        "timezone": "GMT",
        "forecast_days": FORECAST_DAYS,
        "timeformat": "iso8601",
    }

    digest = hashlib.sha256(repr(sorted(params.items())).encode()).hexdigest()

    cache_key = f"weather:{digest}"

    cached = cache.get(cache_key)

    if cached is not None:
        return cached

    try:
        with httpx.Client(timeout=settings.API_TIMEOUT_SECONDS) as client:
            response = client.get(
                settings.OPEN_METEO_URL,
                params=params,
            )

            response.raise_for_status()
            payload = response.json()

    except httpx.TimeoutException:
        raise ExternalAPIError("Weather forecast request timed out.") from None

    except httpx.HTTPStatusError as exc:
        raise ExternalAPIError(
            f"Weather provider returned HTTP {exc.response.status_code}."
        ) from None

    except httpx.RequestError, ValueError:
        raise ExternalAPIError("Unable to retrieve weather forecasts.") from None

    records = payload if isinstance(payload, list) else [payload]

    if len(records) != len(coordinates):
        raise WeatherUnavailableError(
            "Forecast response does not match the requested locations."
        )

    forecasts = [
        parse_forecast(record, coordinate)
        for record, coordinate in zip(
            records,
            coordinates,
            strict=True,
        )
    ]

    cache.set(
        cache_key,
        forecasts,
        timeout=settings.CACHE_TIMEOUT_SECONDS,
    )

    return forecasts


def get_weather_forecasts(
    coordinates: list[Coordinate],
) -> list[LocationForecast]:
    """Retrieve forecasts in bounded batches."""

    forecasts = []

    for start in range(
        0,
        len(coordinates),
        MAX_BATCH_SIZE,
    ):
        batch = coordinates[start : start + MAX_BATCH_SIZE]

        forecasts.extend(get_weather_batch(batch))

    return forecasts


def weather_at_eta(
    forecast: LocationForecast,
    eta: datetime,
) -> WeatherConditions:
    """Select forecast conditions for an arrival time."""

    if eta.utcoffset() is None:
        raise ValueError("ETA must include timezone information.")

    eta = eta.astimezone(UTC)

    # Precipitation is accumulated over the preceding hour.
    # Select the hourly interval containing the ETA.
    target = eta.replace(
        minute=0,
        second=0,
        microsecond=0,
    )

    if eta > target:
        target += timedelta(hours=1)

    for hourly in forecast.hourly:
        if hourly.timestamp == target:
            return hourly.conditions

    raise WeatherUnavailableError(
        "Weather forecast is unavailable for the requested arrival time."
    )
