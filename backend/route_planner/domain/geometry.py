from math import (
    asin,
    cos,
    radians,
    sin,
    sqrt,
)

from .geography import Coordinate

EARTH_RADIUS_METERS = 6_371_008.8


def haversine_distance(
    first: Coordinate,
    second: Coordinate,
) -> float:
    """Calculate geographic distance in meters."""

    lat1 = radians(first.latitude)
    lat2 = radians(second.latitude)

    delta_lat = lat2 - lat1

    delta_lon = radians(second.longitude - first.longitude)

    value = sin(delta_lat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(delta_lon / 2) ** 2

    return 2 * EARTH_RADIUS_METERS * asin(sqrt(max(0.0, min(1.0, value))))


def interpolate_coordinate(
    first: Coordinate,
    second: Coordinate,
    fraction: float,
) -> Coordinate:
    """Interpolate between adjacent route vertices."""

    fraction = max(0.0, min(1.0, fraction))

    latitude = first.latitude + (second.latitude - first.latitude) * fraction

    longitude_delta = ((second.longitude - first.longitude + 180) % 360) - 180

    longitude = first.longitude + longitude_delta * fraction

    longitude = (longitude + 180) % 360 - 180

    if fraction == 0:
        return first

    if fraction == 1:
        return second

    return Coordinate(latitude, longitude)
