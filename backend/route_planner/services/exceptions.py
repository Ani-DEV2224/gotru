class ServiceError(Exception):
    """Base exception for external service failures."""


class ConfigurationError(ServiceError):
    """A required service configuration is missing."""


class ExternalAPIError(ServiceError):
    """An external provider request failed."""


class LocationNotFoundError(ServiceError):
    """No matching geographic location was found."""


class RouteNotFoundError(ServiceError):
    """No usable route was returned by the provider."""


class WeatherUnavailableError(ServiceError):
    """Required forecast data is unavailable."""


class UsageLimitError(ServiceError):
    """The configured provider request budget is exhausted."""

