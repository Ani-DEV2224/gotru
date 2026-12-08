import hashlib
from urllib.parse import quote

from django.conf import settings
from django.core.cache import cache

from route_planner.domain.geography import (
    Coordinate,
    Location,
)

from .exceptions import ExternalAPIError
from .tomtom_client import tomtom_get


def search_locations(
    query: str,
    limit: int = 5,
) -> list[Location]:
    """Resolve locations using TomTom geocoding."""

    query = query.strip()

    if len(query) < 3:
        return []

    limit = min(10, max(1, limit))

    digest = hashlib.sha256(
        f"{query.lower()}:{limit}".encode()
    ).hexdigest()

    cache_key = f"tomtom-geocode:{digest}"

    cached = cache.get(cache_key)

    if cached is not None:
        return cached

    encoded_query = quote(query, safe="")

    url = (
        settings.TOMTOM_GEOCODING_URL.rstrip("/")
        + "/"
        + encoded_query
        + ".json"
    )

    payload = tomtom_get(
        url,
        {
            "limit": limit,
            "language": "en-US",
        },
        service="geocoding",
    )

    results = payload.get("results")

    if not isinstance(results, list):
        raise ExternalAPIError(
            "Invalid TomTom location search response."
        )

    locations = []
    seen = set()

    for item in results:
        try:
            position = item["position"]

            coordinate = Coordinate(
                latitude=float(position["lat"]),
                longitude=float(position["lon"]),
            )

            label = item["address"]["freeformAddress"]

            if not isinstance(label, str) or not label.strip():
                continue

            label = label.strip()

            identity = (label, coordinate)

            if identity in seen:
                continue

            seen.add(identity)

            location_id = item.get("id") or hashlib.sha256(
                f"{label}:{coordinate}".encode()
            ).hexdigest()[:24]

            locations.append(
                Location(
                    id=str(location_id),
                    label=label,
                    coordinate=coordinate,
                )
            )

        except (
            KeyError,
            TypeError,
            ValueError,
            AttributeError,
        ):
            continue

    locations = locations[:limit]

    cache.set(
        cache_key,
        locations,
        timeout=settings.CACHE_TIMEOUT_SECONDS,
    )

    return locations
