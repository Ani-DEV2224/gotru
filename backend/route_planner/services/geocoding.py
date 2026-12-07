import hashlib

from django.conf import settings
from django.core.cache import cache

from route_planner.domain.geography import (
    Coordinate,
    Location,
)

from .exceptions import ExternalAPIError
from .here_client import here_get


def search_locations(
    query: str,
    limit: int = 5,
) -> list[Location]:
    """Resolve location names into geographic coordinates."""

    query = query.strip()

    if len(query) < 3:
        return []

    limit = min(10, max(1, limit))

    digest = hashlib.sha256(f"{query.lower()}:{limit}".encode()).hexdigest()

    cache_key = f"here-geocode:{digest}"

    cached = cache.get(cache_key)

    if cached is not None:
        return cached

    payload = here_get(
        settings.HERE_GEOCODING_URL,
        {
            "q": query,
            "limit": limit,
            "lang": "en-US",
        },
    )

    items = payload.get("items")

    if not isinstance(items, list):
        raise ExternalAPIError("Invalid location search response.")

    locations = []

    for item in items:
        try:
            position = item["position"]

            coordinate = Coordinate(
                latitude=float(position["lat"]),
                longitude=float(position["lng"]),
            )

            label = item.get("address", {}).get("label") or item["title"]

            locations.append(
                Location(
                    id=str(item["id"]),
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

    cache.set(
        cache_key,
        locations,
        timeout=settings.CACHE_TIMEOUT_SECONDS,
    )

    return locations[:limit]
