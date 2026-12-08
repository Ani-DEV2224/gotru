from datetime import UTC, datetime
from unittest.mock import MagicMock

import pytest
from django.db import DatabaseError
from rest_framework.test import APIClient

from route_planner.models import MonthlyAPIUsage
from route_planner.services.exceptions import (
    ConfigurationError,
    ExternalAPIError,
    UsageLimitError,
)
from route_planner.services.here_client import here_get
from route_planner.services.usage import reserve_here_request

pytestmark = pytest.mark.django_db


def test_request_budget_is_enforced(settings):
    settings.HERE_ROUTING_MONTHLY_LIMIT = 2

    reserve_here_request("routing")
    reserve_here_request("routing")

    with pytest.raises(UsageLimitError):
        reserve_here_request("routing")

    usage = MonthlyAPIUsage.objects.get(
        service="routing",
    )

    assert usage.request_count == 2


def test_services_have_independent_budgets(settings):
    settings.HERE_ROUTING_MONTHLY_LIMIT = 1
    settings.HERE_GEOCODING_MONTHLY_LIMIT = 2

    reserve_here_request("routing")
    reserve_here_request("geocoding")
    reserve_here_request("geocoding")

    assert MonthlyAPIUsage.objects.get(
        service="routing",
    ).request_count == 1

    assert MonthlyAPIUsage.objects.get(
        service="geocoding",
    ).request_count == 2


def test_new_month_has_new_allowance(settings, monkeypatch):
    settings.HERE_ROUTING_MONTHLY_LIMIT = 1

    monkeypatch.setattr(
        "route_planner.services.usage.timezone.now",
        lambda: datetime(2026, 12, 31, tzinfo=UTC),
    )

    reserve_here_request("routing")

    monkeypatch.setattr(
        "route_planner.services.usage.timezone.now",
        lambda: datetime(2027, 1, 1, tzinfo=UTC),
    )

    reserve_here_request("routing")

    assert MonthlyAPIUsage.objects.count() == 2


def test_disabled_service_blocks_requests(settings):
    settings.HERE_ROUTING_MONTHLY_LIMIT = 0

    with pytest.raises(UsageLimitError):
        reserve_here_request("routing")


def test_database_failure_blocks_requests(monkeypatch):
    def database_failure(*args, **kwargs):
        raise DatabaseError("Test database unavailable")

    monkeypatch.setattr(
        MonthlyAPIUsage.objects,
        "get_or_create",
        database_failure,
    )

    with pytest.raises(ConfigurationError):
        reserve_here_request("routing")


def test_exhausted_budget_prevents_external_request(
    settings,
    monkeypatch,
):
    settings.HERE_API_KEY = "test-key"
    settings.HERE_ROUTING_MONTHLY_LIMIT = 1

    reserve_here_request("routing")

    http_client = MagicMock()

    monkeypatch.setattr(
        "route_planner.services.here_client.httpx.Client",
        http_client,
    )

    with pytest.raises(UsageLimitError):
        here_get(settings.HERE_ROUTING_URL, {})

    http_client.assert_not_called()


def test_failed_provider_request_consumes_allowance(
    settings,
    monkeypatch,
):
    import httpx

    settings.HERE_API_KEY = "test-key"
    settings.HERE_ROUTING_MONTHLY_LIMIT = 10

    http_client = MagicMock()

    http_client.return_value.__enter__.return_value.get.side_effect = (
        httpx.ReadTimeout("Test timeout")
    )

    monkeypatch.setattr(
        "route_planner.services.here_client.httpx.Client",
        http_client,
    )

    with pytest.raises(ExternalAPIError):
        here_get(settings.HERE_ROUTING_URL, {})

    assert MonthlyAPIUsage.objects.get(
        service="routing",
    ).request_count == 1


def test_exhausted_budget_returns_http_429(settings):
    settings.TOMTOM_API_KEY = "test-key"
    settings.HERE_GEOCODING_MONTHLY_LIMIT = 0

    response = APIClient().get(
        "/api/v1/locations/search/",
        {"q": "Chicago"},
    )

    assert response.status_code == 429

