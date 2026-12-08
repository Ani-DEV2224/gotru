from bisect import bisect_left, bisect_right

from route_planner.domain.checkpoint import Checkpoint
from route_planner.domain.geography import TruckRoute

from .checkpoints import build_section_edges


def create_risk_geometry(
    route: TruckRoute,
    checkpoints: list[Checkpoint],
    assessments: list[dict],
) -> dict:
    """Create risk-coloured segments along the original road geometry."""

    edges = [
        edge
        for section in route.sections
        for edge in build_section_edges(section)
    ]

    cumulative = []
    distance = 0.0

    for edge in edges:
        distance += edge.distance_meters
        cumulative.append(distance)

    features = []

    for index, (start, end) in enumerate(
        zip(checkpoints, checkpoints[1:])
    ):
        first = bisect_right(
            cumulative,
            start.distance_meters,
        )

        last = bisect_left(
            cumulative,
            end.distance_meters,
        )

        coordinates = [
            start.coordinate.to_geojson()
        ]

        for edge in edges[first:last]:
            position = edge.end.to_geojson()

            if position != coordinates[-1]:
                coordinates.append(position)

        destination = end.coordinate.to_geojson()

        if destination != coordinates[-1]:
            coordinates.append(destination)

        if len(coordinates) < 2:
            continue

        risk = assessments[index]["risk"]

        features.append({
            "type": "Feature",
            "geometry": {
                "type": "LineString",
                "coordinates": coordinates,
            },
            "properties": {
                "route_id": route.id,
                "checkpoint_id": start.id,
                "risk_level": risk["level"],
                "risk_score": risk["score"],
                "distance_miles": (
                    start.segment_distance_miles
                ),
                "eta": start.eta.isoformat(),
            },
        })

    return {
        "type": "FeatureCollection",
        "features": features,
    }
