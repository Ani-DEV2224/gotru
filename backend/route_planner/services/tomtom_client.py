import httpx
from django.conf import settings

from .exceptions import (
    ConfigurationError,
    ExternalAPIError,
    UsageLimitError,
)
from .usage import reserve_here_request


def tomtom_get(
    url: str,
    params: dict | list[tuple[str, str]],
    service: str,
) -> dict:
    """Execute an authenticated TomTom API request."""

    api_key = settings.TOMTOM_API_KEY.strip()

    if not api_key:
        raise ConfigurationError(
            "TomTom provider is not configured."
        )

    # Reuse GOtru's existing database-backed request budget.
    reserve_here_request(service)

    request_params = (
        list(params.items())
        if isinstance(params, dict)
        else list(params)
    )

    request_params.append(("key", api_key))

    try:
        with httpx.Client(
            timeout=settings.API_TIMEOUT_SECONDS,
        ) as client:
            response = client.get(
                url,
                params=request_params,
            )

            response.raise_for_status()

            payload = response.json()

    except httpx.TimeoutException:
        raise ExternalAPIError(
            "TomTom provider request timed out."
        ) from None

    except httpx.HTTPStatusError as exc:
        status_code = exc.response.status_code

        if status_code in (401, 403):
            raise ConfigurationError(
                "TomTom credentials or permissions are invalid."
            ) from None

        if status_code == 429:
            raise UsageLimitError(
                "TomTom provider usage limit reached."
            ) from None

        raise ExternalAPIError(
            f"TomTom provider returned HTTP {status_code}."
        ) from None

    except (httpx.RequestError, ValueError):
        raise ExternalAPIError(
            "Unable to retrieve TomTom provider data."
        ) from None

    if not isinstance(payload, dict):
        raise ExternalAPIError(
            "Invalid TomTom provider response."
        )

    return payload
