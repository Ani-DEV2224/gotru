from bisect import bisect_left
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from math import fsum, isfinite

from route_planner.domain.checkpoint import Checkpoint
from route_planner.domain.geography import (
    METERS_PER_MILE,
    Coordinate,
    RouteSection,
    RouteSpan,
    TruckRoute,
)
from route_planner.domain.geometry import (
    haversine_distance,
    interpolate_coordinate,
)

ALLOWED_INTERVALS = (10, 25, 50)


@dataclass(frozen=True, slots=True)
class TravelEdge:
    start: Coordinate
    end: Coordinate
    distance_meters: float
    duration_seconds: float


def valid_spans(section: RouteSection) -> bool:
    """Check that spans cover the complete section."""

    spans = section.spans

    if not spans:
        return False

    expected_offset = 0

    for span in spans:
        if span.start_offset != expected_offset:
            return False

        if not (span.start_offset < span.end_offset < len(section.geometry)):
            return False

        if (
            not isfinite(span.distance_meters)
            or not isfinite(span.duration_seconds)
            or span.distance_meters <= 0
            or span.duration_seconds < 0
        ):
            return False

        expected_offset = span.end_offset

    if expected_offset != len(section.geometry) - 1:
        return False

    return fsum(span.duration_seconds for span in spans) > 0


def build_section_edges(
    section: RouteSection,
) -> list[TravelEdge]:
    """Distribute provider distance and duration over geometry."""

    if len(section.geometry) < 2:
        raise ValueError("Incomplete route geometry.")

    if (
        not isfinite(section.distance_meters)
        or not isfinite(section.duration_seconds)
        or section.distance_meters <= 0
        or section.duration_seconds <= 0
    ):
        raise ValueError("Invalid route section summary.")

    spans = section.spans

    if not valid_spans(section):
        spans = (
            RouteSpan(
                start_offset=0,
                end_offset=len(section.geometry) - 1,
                distance_meters=section.distance_meters,
                duration_seconds=section.duration_seconds,
            ),
        )

    span_distance_total = fsum(span.distance_meters for span in spans)

    span_duration_total = fsum(span.duration_seconds for span in spans)

    distance_scale = section.distance_meters / span_distance_total

    duration_scale = section.duration_seconds / span_duration_total

    edges = []

    for span in spans:
        geometry = section.geometry[span.start_offset : span.end_offset + 1]

        pairs = list(zip(geometry, geometry[1:]))

        lengths = [haversine_distance(start, end) for start, end in pairs]

        total_length = fsum(lengths)

        if total_length <= 0:
            raise ValueError("Route span has no geographic length.")

        for (start, end), length in zip(pairs, lengths, strict=True):
            if length <= 0:
                continue

            fraction = length / total_length

            edges.append(
                TravelEdge(
                    start=start,
                    end=end,
                    distance_meters=(span.distance_meters * distance_scale * fraction),
                    duration_seconds=(
                        span.duration_seconds * duration_scale * fraction
                    ),
                )
            )

    return edges


def generate_checkpoints(
    route: TruckRoute,
    departure_time: datetime,
    interval_miles: int = 25,
) -> list[Checkpoint]:
    """Sample a route at fixed road-distance intervals."""

    if interval_miles not in ALLOWED_INTERVALS:
        raise ValueError("Checkpoint interval must be 10, 25 or 50 miles.")

    if departure_time.utcoffset() is None:
        raise ValueError("Departure time must include a timezone.")

    departure_time = departure_time.astimezone(UTC)

    if not route.sections:
        raise ValueError("Route contains no sections.")

    edges = [
        edge for section in route.sections for edge in build_section_edges(section)
    ]

    if not edges:
        raise ValueError("Route contains no usable edges.")

    cumulative_distances = []
    cumulative_durations = []

    running_distance = 0.0
    running_duration = 0.0

    for edge in edges:
        running_distance += edge.distance_meters
        running_duration += edge.duration_seconds

        cumulative_distances.append(running_distance)
        cumulative_durations.append(running_duration)

    total_distance = route.distance_meters
    interval_meters = interval_miles * METERS_PER_MILE

    targets = [0.0]

    index = 1

    while index * interval_meters < total_distance - 1e-6:
        targets.append(index * interval_meters)
        index += 1

    targets.append(total_distance)

    checkpoints = []

    for sequence, target in enumerate(targets):
        is_origin = sequence == 0

        is_destination = sequence == len(targets) - 1

        if is_origin:
            coordinate = edges[0].start
            elapsed = 0.0
            kind = "origin"

        elif is_destination:
            coordinate = edges[-1].end
            elapsed = route.duration_seconds
            kind = "destination"

        else:
            edge_index = min(
                bisect_left(
                    cumulative_distances,
                    target,
                ),
                len(edges) - 1,
            )

            edge = edges[edge_index]

            previous_distance = (
                cumulative_distances[edge_index - 1] if edge_index > 0 else 0.0
            )

            previous_duration = (
                cumulative_durations[edge_index - 1] if edge_index > 0 else 0.0
            )

            fraction = (target - previous_distance) / edge.distance_meters

            fraction = max(0.0, min(1.0, fraction))

            coordinate = interpolate_coordinate(
                edge.start,
                edge.end,
                fraction,
            )

            elapsed = previous_duration + edge.duration_seconds * fraction

            kind = "checkpoint"

        segment_distance = targets[sequence + 1] - target if not is_destination else 0.0

        checkpoints.append(
            Checkpoint(
                id=f"{route.id}:{sequence}",
                sequence=sequence,
                coordinate=coordinate,
                distance_meters=target,
                elapsed_seconds=elapsed,
                eta=(departure_time + timedelta(seconds=elapsed)),
                segment_distance_meters=segment_distance,
                kind=kind,
            )
        )

    return checkpoints
