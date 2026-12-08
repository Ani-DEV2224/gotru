from datetime import datetime

from route_planner.domain.geography import TruckRoute
from route_planner.domain.models import (
    RiskSegment,
    validate_non_negative,
)
from route_planner.domain.recommendation import (
    recommend_routes,
    summarize_route,
)
from route_planner.domain.risk import assess_weather

from .checkpoints import generate_checkpoints
from .exceptions import WeatherUnavailableError
from .risk_geometry import create_risk_geometry
from .weather import (
    get_weather_forecasts,
    weather_at_eta,
)


def analyze_routes(
    routes: list[TruckRoute],
    departure_time: datetime,
    load_weight_lb: float,
    interval_miles: int = 25,
) -> dict:
    """Combine real route geometry and weather assessments."""

    validate_non_negative(
        "Load weight",
        load_weight_lb,
    )

    route_checkpoints = [
        (
            route,
            generate_checkpoints(
                route,
                departure_time,
                interval_miles,
            ),
        )
        for route in routes
    ]

    coordinates = list(
        dict.fromkeys(
            checkpoint.coordinate
            for _, checkpoints in route_checkpoints
            for checkpoint in checkpoints
        )
    )

    forecasts = get_weather_forecasts(coordinates)

    if len(forecasts) != len(coordinates):
        raise WeatherUnavailableError("Incomplete route forecast response.")

    forecast_map = {forecast.coordinate: forecast for forecast in forecasts}

    analyzed_routes = []
    summaries = []
    unavailable_routes = []

    for route, checkpoints in route_checkpoints:
        results = []
        segments = []
        missing_weather = False

        for checkpoint in checkpoints:
            item = checkpoint.to_dict()

            try:
                forecast = forecast_map.get(checkpoint.coordinate)

                if forecast is None:
                    raise WeatherUnavailableError("Checkpoint forecast unavailable.")

                weather = weather_at_eta(
                    forecast,
                    checkpoint.eta,
                )

                assessment = assess_weather(
                    weather,
                    load_weight_lb,
                )

                item["weather"] = {
                    "wind_mph": weather.wind_mph,
                    "rain_in_per_hour": (weather.rain_in_per_hour),
                    "snow_in_per_hour": (weather.snow_in_per_hour),
                }

                item["risk"] = assessment.to_dict()

                segments.append(
                    RiskSegment(
                        distance_miles=(checkpoint.segment_distance_miles),
                        risk=assessment.level,
                    )
                )

            except WeatherUnavailableError:
                missing_weather = True

                item["weather"] = None

                item["risk"] = {
                    "level": "unknown",
                    "label": "Unavailable",
                    "score": None,
                    "travel_allowed": None,
                    "reasons": ["Forecast unavailable at checkpoint ETA."],
                }

            results.append(item)

        route_data = route.to_dict()

        route_data["checkpoints"] = results

        route_data["risk_geometry"] = create_risk_geometry(
            route,
            checkpoints,
            results,
        )

        route_data["weather_complete"] = not missing_weather

        if missing_weather:
            route_data["risk_summary"] = None
            route_data["travel_allowed"] = None

            unavailable_routes.append(route.id)

        else:
            summary = summarize_route(
                route.id,
                segments,
                route.duration_seconds,
            )

            summaries.append(summary)

            route_data["risk_summary"] = summary.to_dict()

            route_data["travel_allowed"] = summary.travel_allowed

        analyzed_routes.append(route_data)

    recommendation = recommend_routes(summaries).to_dict()

    recommendation["weather_unavailable_route_ids"] = unavailable_routes

    if unavailable_routes:
        recommendation["explanation"] += (
            " Routes with incomplete weather forecasts "
            "were not considered for recommendation."
        )

    return {
        "departure_time": departure_time.isoformat(),
        "load_weight_lb": load_weight_lb,
        "checkpoint_interval_miles": interval_miles,
        "route_count": len(analyzed_routes),
        "routes": analyzed_routes,
        "recommendation": recommendation,
        "weather_provider": "Open-Meteo",
    }

