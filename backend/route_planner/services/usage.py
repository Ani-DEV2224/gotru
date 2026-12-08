from django.conf import settings
from django.db import DatabaseError
from django.db.models import F
from django.utils import timezone

from route_planner.models import MonthlyAPIUsage

from .exceptions import ConfigurationError, UsageLimitError


def get_monthly_limit(service: str) -> int:
    """Return the configured outbound request allowance."""

    limits = {
        MonthlyAPIUsage.Service.GEOCODING:
            settings.HERE_GEOCODING_MONTHLY_LIMIT,

        MonthlyAPIUsage.Service.ROUTING:
            settings.HERE_ROUTING_MONTHLY_LIMIT,
    }

    if service not in limits:
        raise ConfigurationError("Unknown API usage service.")

    return limits[service]


def reserve_here_request(service: str) -> None:
    """Reserve one request before contacting TomTom."""

    limit = get_monthly_limit(service)

    if limit <= 0:
        raise UsageLimitError(
            "This API service is temporarily disabled."
        )

    now = timezone.now()
    month = now.date().replace(day=1)

    try:
        usage, _ = MonthlyAPIUsage.objects.get_or_create(
            service=service,
            month=month,
            defaults={"request_count": 0},
        )

        updated = MonthlyAPIUsage.objects.filter(
            pk=usage.pk,
            request_count__lt=limit,
        ).update(
            request_count=F("request_count") + 1,
            updated_at=now,
        )

    except DatabaseError:
        raise ConfigurationError(
            "API usage tracking is temporarily unavailable. "
            "Provider requests have been paused."
        ) from None

    if updated != 1:
        raise UsageLimitError(
            "The monthly API request allowance has been reached. "
            "Please try again after the allowance resets."
        )


def identify_here_service(url: str) -> str:
    """Identify the provider service before reserving usage."""

    if url == settings.HERE_GEOCODING_URL:
        return MonthlyAPIUsage.Service.GEOCODING

    if url == settings.HERE_ROUTING_URL:
        return MonthlyAPIUsage.Service.ROUTING

    raise ConfigurationError("Unrecognized TomTom API endpoint.")
