from datetime import UTC, datetime, timedelta

from route_planner.domain.geography import Coordinate
from route_planner.domain.models import validate_non_negative
from route_planner.domain.risk import assess_weather

from .exceptions import WeatherUnavailableError
from .weather import get_weather_forecasts, weather_at_eta

FORECAST_HOURS = 48
MAX_HEATMAP_POINTS = 100


def generate_heatmap(
    coordinates: list[Coordinate],
    start_time: datetime,
    load_weight_lb: float,
) -> dict:
    """Generate reusable forecast frames for the map."""

    validate_non_negative(
        "Load weight",
        load_weight_lb,
    )

    if not coordinates:
        raise ValueError("Heatmap requires geographic coordinates.")

    if start_time.utcoffset() is None:
        raise ValueError("Forecast start time must include a timezone.")

    coordinates = list(dict.fromkeys(coordinates))

    if len(coordinates) > MAX_HEATMAP_POINTS:
        raise ValueError("Too many heatmap coordinates.")

    start_time = start_time.astimezone(UTC)

    forecasts = get_weather_forecasts(coordinates)

    forecast_map = {forecast.coordinate: forecast for forecast in forecasts}

    frames = []

    for hour in range(FORECAST_HOURS + 1):
        timestamp = start_time + timedelta(hours=hour)

        features = []
        unavailable_points = 0

        for coordinate in coordinates:
            forecast = forecast_map.get(coordinate)

            properties = {
                "latitude": coordinate.latitude,
                "longitude": coordinate.longitude,
            }

            try:
                if forecast is None:
                    raise WeatherUnavailableError("Forecast unavailable.")

                weather = weather_at_eta(
                    forecast,
                    timestamp,
                )

                risk = assess_weather(
                    weather,
                    load_weight_lb,
                )

                properties.update(
                    {
                        "risk_level": risk.level.name.lower(),
                        "risk_score": risk.score,
                        "weight": (risk.score - 1) / 4,
                        "wind_mph": weather.wind_mph,
                        "rain_in_per_hour": (weather.rain_in_per_hour),
                        "snow_in_per_hour": (weather.snow_in_per_hour),
                        "available": True,
                    }
                )

            except WeatherUnavailableError:
                unavailable_points += 1

                properties.update(
                    {
                        "risk_level": "unknown",
                        "risk_score": None,
                        "weight": None,
                        "wind_mph": None,
                        "rain_in_per_hour": None,
                        "snow_in_per_hour": None,
                        "available": False,
                    }
                )

            features.append(
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "Point",
                        "coordinates": (coordinate.to_geojson()),
                    },
                    "properties": properties,
                }
            )

        frames.append(
            {
                "hour": hour,
                "timestamp": timestamp.isoformat(),
                "unavailable_points": unavailable_points,
                "geojson": {
                    "type": "FeatureCollection",
                    "features": features,
                },
            }
        )

    return {
        "provider": "Open-Meteo",
        "start_time": start_time.isoformat(),
        "forecast_hours": FORECAST_HOURS,
        "frame_count": len(frames),
        "point_count": len(coordinates),
        "load_weight_lb": load_weight_lb,
        "frames": frames,
    }
