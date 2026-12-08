from datetime import UTC, datetime
from math import isfinite

from django.conf import settings

from route_planner.domain.geography import (
    Coordinate,
    RouteSection,
    RouteSpan,
    TruckRoute,
)

from .exceptions import ExternalAPIError, RouteNotFoundError
from .tomtom_client import tomtom_get


def parse_tomtom_route(
    data: dict,
    route_id: str,
) -> TruckRoute:
    """Convert a TomTom route into GOtru domain models."""

    try:
        summary = data["summary"]

        distance = float(summary["lengthInMeters"])
        duration = float(summary["travelTimeInSeconds"])

        if (
            not isfinite(distance)
            or not isfinite(duration)
            or distance <= 0
            or duration <= 0
        ):
            raise ValueError("Invalid route summary.")

        legs = data["legs"]

        # GOtru currently supports origin-to-destination journeys.
        if len(legs) != 1:
            raise ValueError("Unexpected number of route legs.")

        geometry = tuple(
            Coordinate(
                latitude=float(point["latitude"]),
                longitude=float(point["longitude"]),
            )
            for point in legs[0]["points"]
        )

        if len(geometry) < 2:
            raise ValueError("Incomplete route geometry.")

        progress = data["progress"]

        if not isinstance(progress, list) or len(progress) < 2:
            raise ValueError("Missing route progress records.")

        first = progress[0]
        last = progress[-1]

        if (
            first["pointIndex"] != 0
            or first["distanceInMeters"] != 0
            or first["travelTimeInSeconds"] != 0
            or last["pointIndex"] != len(geometry) - 1
            or abs(float(last["distanceInMeters"]) - distance) > 1
            or abs(float(last["travelTimeInSeconds"]) - duration) > 1
        ):
            raise ValueError("Incomplete route progress coverage.")

        spans = []

        for previous, current in zip(
            progress,
            progress[1:],
        ):
            start = int(previous["pointIndex"])
            end = int(current["pointIndex"])

            span_distance = (
                float(current["distanceInMeters"])
                - float(previous["distanceInMeters"])
            )

            span_duration = (
                float(current["travelTimeInSeconds"])
                - float(previous["travelTimeInSeconds"])
            )

            if (
                not 0 <= start < end < len(geometry)
                or not isfinite(span_distance)
                or not isfinite(span_duration)
                or span_distance <= 0
                or span_duration < 0
            ):
                raise ValueError("Invalid route progress span.")

            spans.append(
                RouteSpan(
                    start_offset=start,
                    end_offset=end,
                    distance_meters=span_distance,
                    duration_seconds=span_duration,
                )
            )

        section = RouteSection(
            geometry=geometry,
            distance_meters=distance,
            duration_seconds=duration,
            spans=tuple(spans),
        )

        return TruckRoute(
            id=route_id,
            sections=(section,),
        )

    except (
        KeyError,
        TypeError,
        ValueError,
        IndexError,
        AttributeError,
        OverflowError,
    ):
        raise ExternalAPIError(
            "TomTom returned invalid route geometry or progress data."
        ) from None


def get_truck_routes(
    origin: Coordinate,
    destination: Coordinate,
    departure_time: datetime,
) -> list[TruckRoute]:
    """Retrieve truck-compatible alternatives from TomTom."""

    if origin == destination:
        raise ValueError(
            "Origin and destination must differ."
        )

    if departure_time.utcoffset() is None:
        raise ValueError(
            "Departure time must include a timezone."
        )

    departure = departure_time.astimezone(UTC)

    locations = (
        f"{origin.latitude},{origin.longitude}:"
        f"{destination.latitude},{destination.longitude}"
    )

    url = (
        settings.TOMTOM_ROUTING_URL.rstrip("/")
        + "/"
        + locations
        + "/json"
    )

    params = [
        ("travelMode", "truck"),
        ("vehicleCommercial", "true"),
        ("routeType", "fastest"),
        ("traffic", "true"),
        ("maxAlternatives", "2"),
        ("routeRepresentation", "polyline"),
        ("departAt", departure.isoformat(timespec="seconds")),
        ("sectionType", "travelMode"),
        ("extendedRouteRepresentation", "distance"),
        ("extendedRouteRepresentation", "travelTime"),
    ]

    payload = tomtom_get(
        url,
        params,
        service="routing",
    )

    raw_routes = payload.get("routes")

    if not isinstance(raw_routes, list):
        raise ExternalAPIError(
            "Invalid TomTom routing response."
        )

    routes = []
    seen_geometry = set()

    for raw_route in raw_routes:
        if not isinstance(raw_route, dict):
            raise ExternalAPIError(
                "Invalid TomTom route."
            )

        modes = [
            section.get("travelMode")
            for section in raw_route.get("sections", [])
            if section.get("sectionType") == "TRAVEL_MODE"
        ]

        # Conservatively exclude non-truck travel modes.
        if not modes or any(mode != "truck" for mode in modes):
            continue

        route = parse_tomtom_route(
            raw_route,
            route_id=f"route-{len(routes) + 1}",
        )

        if route.geometry in seen_geometry:
            continue

        seen_geometry.add(route.geometry)
        routes.append(route)

        if len(routes) == 3:
            break

    if not routes:
        raise RouteNotFoundError(
            "TomTom returned no usable truck routes."
        )

    return routes
