import httpx
from django.conf import settings

from .exceptions import (
    ConfigurationError,
    ExternalAPIError,
)
from .usage import identify_here_service, reserve_here_request


def here_get(url: str, params: dict) -> dict:
    """Execute an authenticated HERE API request."""

    api_key = settings.HERE_API_KEY

    if not api_key or not api_key.strip():
        raise ConfigurationError("HERE routing provider is not configured.")

    service = identify_here_service(url)

    reserve_here_request(service)

    request_params = {
        **params,
        "apiKey": api_key,
    }

    try:
        with httpx.Client(timeout=settings.API_TIMEOUT_SECONDS) as client:
            response = client.get(
                url,
                params=request_params,
            )

            response.raise_for_status()

            payload = response.json()

    except httpx.TimeoutException:
        raise ExternalAPIError("HERE provider request timed out.") from None

    except httpx.HTTPStatusError as exc:
        status_code = exc.response.status_code

        if status_code in (401, 403):
            raise ConfigurationError(
                "HERE credentials or service permissions are invalid."
            ) from None

        if status_code == 429:
            raise ExternalAPIError("HERE provider usage limit reached.") from None

        raise ExternalAPIError(f"HERE provider returned HTTP {status_code}.") from None

    except httpx.RequestError, ValueError:
        raise ExternalAPIError("Unable to retrieve HERE provider data.") from None

    if not isinstance(payload, dict):
        raise ExternalAPIError("Invalid HERE provider response.")

    return payload

