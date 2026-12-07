from datetime import UTC, datetime
from math import isfinite

import flexpolyline
from django.conf import settings

from route_planner.domain.geography import (
    Coordinate,
    RouteSection,
    RouteSpan,
    TruckRoute,
)

from .exceptions import (
    ExternalAPIError,
    RouteNotFoundError,
)
from .here_client import here_get


def parse_section(data: dict) -> RouteSection:
    """Convert HERE route sections into GOtru models."""

    try:
        decoded = flexpolyline.decode(data["polyline"])

        geometry = tuple(
            Coordinate(
                latitude=float(point[0]),
                longitude=float(point[1]),
            )
            for point in decoded
        )

        summary = data.get(
            "travelSummary",
            data["summary"],
        )

        distance = float(summary["length"])
        duration = float(summary["duration"])

        if (
            len(geometry) < 2
            or not isfinite(distance)
            or not isfinite(duration)
            or distance <= 0
            or duration <= 0
        ):
            raise ValueError("Invalid route section.")

        raw_spans = data.get("spans", [])

        spans = []

        for index, span in enumerate(raw_spans):
            start_offset = int(span["offset"])

            end_offset = (
                int(raw_spans[index + 1]["offset"])
                if index + 1 < len(raw_spans)
                else len(geometry) - 1
            )

            spans.append(
                RouteSpan(
                    start_offset=start_offset,
                    end_offset=end_offset,
                    distance_meters=float(span.get("length", 0)),
                    duration_seconds=float(span.get("duration", 0)),
                )
            )

        if not spans:
            spans.append(
                RouteSpan(
                    start_offset=0,
                    end_offset=len(geometry) - 1,
                    distance_meters=distance,
                    duration_seconds=duration,
                )
            )

        return RouteSection(
            geometry=geometry,
            distance_meters=distance,
            duration_seconds=duration,
            spans=tuple(spans),
        )

    except (
        KeyError,
        TypeError,
        ValueError,
        IndexError,
        OverflowError,
    ):
        raise ExternalAPIError("HERE returned invalid route geometry.") from None


def get_truck_routes(
    origin: Coordinate,
    destination: Coordinate,
    departure_time: datetime,
) -> list[TruckRoute]:
    """Retrieve truck-compatible route alternatives."""

    if origin == destination:
        raise ValueError("Origin and destination must differ.")

    if departure_time.utcoffset() is None:
        raise ValueError("Departure time must include a timezone.")

    departure_time = departure_time.astimezone(UTC)

    payload = here_get(
        settings.HERE_ROUTING_URL,
        {
            "transportMode": "truck",
            "routingMode": "fast",
            "origin": origin.to_here(),
            "destination": destination.to_here(),
            "departureTime": (departure_time.isoformat()),
            "alternatives": 2,
            "return": "polyline,summary,travelSummary",
            "spans": "length,duration",
        },
    )

    raw_routes = payload.get("routes")

    if not isinstance(raw_routes, list):
        raise ExternalAPIError("Invalid routing provider response.")

    routes = []
    seen_geometry = set()

    for raw_route in raw_routes:
        try:
            raw_sections = raw_route["sections"]

            if not raw_sections:
                continue

            notices = [
                *raw_route.get("notices", []),
                *[
                    notice
                    for section in raw_sections
                    for notice in section.get("notices", [])
                ],
            ]

            # Never recommend a provider route carrying
            # a critical restriction notice.
            if any(
                str(notice.get("severity", "")).lower() == "critical"
                for notice in notices
            ):
                continue

            route = TruckRoute(
                id=str(raw_route["id"]),
                sections=tuple(parse_section(section) for section in raw_sections),
                notices=tuple(
                    dict.fromkeys(
                        str(
                            notice.get(
                                "code",
                                "providerNotice",
                            )
                        )
                        for notice in notices
                    )
                ),
            )

            geometry_key = route.geometry

            if geometry_key in seen_geometry:
                continue

            seen_geometry.add(geometry_key)

            routes.append(route)

            if len(routes) == 3:
                break

        except (
            KeyError,
            TypeError,
            AttributeError,
        ):
            raise ExternalAPIError("Invalid truck route response.") from None

    if not routes:
        raise RouteNotFoundError(
            "No usable truck routes were returned. "
            "Routes containing critical provider "
            "notices are excluded."
        )

    return routes
