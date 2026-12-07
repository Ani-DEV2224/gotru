import json
from datetime import UTC, datetime, timedelta

from route_planner.domain.geography import Coordinate
from route_planner.domain.risk import assess_weather
from route_planner.services.weather import (
    get_weather_forecasts,
    weather_at_eta,
)

locations = [
    (
        "Chicago, Illinois",
        Coordinate(41.8781, -87.6298),
    ),
    (
        "Detroit, Michigan",
        Coordinate(42.3314, -83.0458),
    ),
]

eta = datetime.now(UTC) + timedelta(hours=3)

forecasts = get_weather_forecasts(
    [
        coordinate
        for _, coordinate in locations
    ]
)

for (name, _), forecast in zip(
    locations,
    forecasts,
    strict=True,
):
    weather = weather_at_eta(
        forecast,
        eta,
    )

    assessment = assess_weather(
        weather,
        load_weight_lb=35_000,
    )

    print(
        json.dumps(
            {
                "location": name,
                "eta_utc": eta.isoformat(),
                "forecast_hours": len(
                    forecast.hourly
                ),
                "weather": {
                    "wind_mph": weather.wind_mph,
                    "rain_in_per_hour": (
                        weather.rain_in_per_hour
                    ),
                    "snow_in_per_hour": (
                        weather.snow_in_per_hour
                    ),
                },
                "risk": assessment.to_dict(),
            },
            indent=2,
        )
    )
