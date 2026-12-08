from datetime import UTC, datetime, timedelta
from unittest.mock import Mock, patch

import httpx
import pytest

from route_planner.domain.geography import Coordinate
from route_planner.services.checkpoints import (
    generate_checkpoints,
    valid_spans,
)
from route_planner.services.exceptions import (
    ConfigurationError,
    ExternalAPIError,
    RouteNotFoundError,
    UsageLimitError,
)
from route_planner.services.tomtom_client import tomtom_get
from route_planner.services.tomtom_geocoding import search_locations
from route_planner.services.tomtom_routing import (
    get_truck_routes,
    parse_tomtom_route,
)

DEPARTURE = datetime(2026, 12, 8, 18, tzinfo=UTC)

ORIGIN = Coordinate(41.0, -87.0)
DESTINATION = Coordinate(41.8, -87.0)

CLIENT = "route_planner.services.tomtom_client"
GEOCODING = "route_planner.services.tomtom_geocoding"
ROUTING = "route_planner.services.tomtom_routing"

TEST_URL = "https://example.test/routing"


def make_route(offset=0.0, mode="truck"):
    return {
        "summary": {
            "lengthInMeters": 80467.2,
            "travelTimeInSeconds": 3600,
        },
        "legs": [
            {
                "points": [
                    {
                        "latitude": 41.0,
                        "longitude": -87.0,
                    },
                    {
                        "latitude": 41.4,
                        "longitude": -87.0 + offset,
                    },
                    {
                        "latitude": 41.8,
                        "longitude": -87.0,
                    },
                ],
            },
        ],
        "progress": [
            {
                "pointIndex": 0,
                "distanceInMeters": 0,
                "travelTimeInSeconds": 0,
            },
            {
                "pointIndex": 1,
                "distanceInMeters": 40233.6,
                "travelTimeInSeconds": 2400,
            },
            {
                "pointIndex": 2,
                "distanceInMeters": 80467.2,
                "travelTimeInSeconds": 3600,
            },
        ],
        "sections": [
            {
                "sectionType": "TRAVEL_MODE",
                "travelMode": mode,
            },
        ],
    }


def make_response(status_code, payload):
    return httpx.Response(
        status_code,
        json=payload,
        request=httpx.Request("GET", TEST_URL),
    )


def test_client_requires_credentials(settings):
    settings.TOMTOM_API_KEY = ""

    with patch(f"{CLIENT}.reserve_here_request") as reserve:
        with pytest.raises(ConfigurationError):
            tomtom_get(TEST_URL, {}, "routing")

        reserve.assert_not_called()


def test_client_authentication_and_usage(settings):
    settings.TOMTOM_API_KEY = "unit-test-key"

    with (
        patch(f"{CLIENT}.reserve_here_request") as reserve,
        patch(f"{CLIENT}.httpx.Client") as client,
    ):
        instance = client.return_value.__enter__.return_value

        instance.get.return_value = make_response(
            200,
            {"routes": []},
        )

        result = tomtom_get(
            TEST_URL,
            [
                ("extendedRouteRepresentation", "distance"),
                ("extendedRouteRepresentation", "travelTime"),
            ],
            "routing",
        )

        assert result == {"routes": []}

        reserve.assert_called_once_with("routing")

        params = instance.get.call_args.kwargs["params"]

        assert ("key", "unit-test-key") in params

        assert (
            "extendedRouteRepresentation",
            "distance",
        ) in params

        assert (
            "extendedRouteRepresentation",
            "travelTime",
        ) in params


@pytest.mark.parametrize(
    "status_code, expected_error",
    [
        (401, ConfigurationError),
        (403, ConfigurationError),
        (429, UsageLimitError),
        (500, ExternalAPIError),
    ],
)
def test_client_provider_errors(
    settings,
    status_code,
    expected_error,
):
    settings.TOMTOM_API_KEY = "unit-test-key"

    with (
        patch(f"{CLIENT}.reserve_here_request"),
        patch(f"{CLIENT}.httpx.Client") as client,
    ):
        instance = client.return_value.__enter__.return_value

        instance.get.return_value = make_response(
            status_code,
            {"error": "Provider error"},
        )

        with pytest.raises(expected_error) as exc:
            tomtom_get(TEST_URL, {}, "routing")

        assert "unit-test-key" not in str(exc.value)


def test_client_budget_blocks_network(settings):
    settings.TOMTOM_API_KEY = "unit-test-key"

    with (
        patch(
            f"{CLIENT}.reserve_here_request",
            side_effect=UsageLimitError("Budget exhausted."),
        ),
        patch(f"{CLIENT}.httpx.Client") as client,
    ):
        with pytest.raises(UsageLimitError):
            tomtom_get(TEST_URL, {}, "routing")

        client.assert_not_called()


def test_client_timeout(settings):
    settings.TOMTOM_API_KEY = "unit-test-key"

    with (
        patch(f"{CLIENT}.reserve_here_request"),
        patch(f"{CLIENT}.httpx.Client") as client,
    ):
        instance = client.return_value.__enter__.return_value

        instance.get.side_effect = httpx.ReadTimeout(
            "Test timeout"
        )

        with pytest.raises(ExternalAPIError):
            tomtom_get(TEST_URL, {}, "routing")


def test_client_invalid_payload(settings):
    settings.TOMTOM_API_KEY = "unit-test-key"

    with (
        patch(f"{CLIENT}.reserve_here_request"),
        patch(f"{CLIENT}.httpx.Client") as client,
    ):
        instance = client.return_value.__enter__.return_value

        instance.get.return_value = make_response(200, [])

        with pytest.raises(ExternalAPIError):
            tomtom_get(TEST_URL, {}, "routing")


def test_geocoding_conversion_and_cache(monkeypatch):
    result = {
        "id": "test-chicago",
        "position": {
            "lat": 41.883229,
            "lon": -87.632398,
        },
        "address": {
            "freeformAddress": "Chicago, IL",
        },
    }

    provider = Mock(
        return_value={
            "results": [
                result,
                result,
                {"invalid": True},
            ],
        },
    )

    monkeypatch.setattr(
        f"{GEOCODING}.tomtom_get",
        provider,
    )

    locations = search_locations("Chicago unit test", 5)

    assert len(locations) == 1
    assert locations[0].label == "Chicago, IL"
    assert locations[0].coordinate.latitude == 41.883229

    cached = search_locations("Chicago unit test", 5)

    assert cached == locations

    provider.assert_called_once()


def test_short_query_skips_provider(monkeypatch):
    provider = Mock()

    monkeypatch.setattr(
        f"{GEOCODING}.tomtom_get",
        provider,
    )

    assert search_locations("Ch") == []

    provider.assert_not_called()


def test_invalid_geocoding_payload(monkeypatch):
    monkeypatch.setattr(
        f"{GEOCODING}.tomtom_get",
        Mock(return_value={"results": None}),
    )

    with pytest.raises(ExternalAPIError):
        search_locations("Invalid test location")


def test_route_progress_conversion():
    route = parse_tomtom_route(make_route(), "route-1")

    assert route.distance_miles == pytest.approx(50)
    assert route.duration_seconds == 3600
    assert len(route.geometry) == 3

    section = route.sections[0]

    assert valid_spans(section)
    assert len(section.spans) == 2

    assert section.spans[0].duration_seconds == 2400
    assert section.spans[1].duration_seconds == 1200


def test_checkpoint_uses_provider_travel_progress():
    route = parse_tomtom_route(make_route(), "route-1")

    checkpoints = generate_checkpoints(
        route,
        DEPARTURE,
        25,
    )

    assert len(checkpoints) == 3

    assert checkpoints[1].distance_meters == pytest.approx(
        40233.6
    )

    assert checkpoints[1].elapsed_seconds == pytest.approx(
        2400
    )

    assert checkpoints[1].eta == (
        DEPARTURE + timedelta(minutes=40)
    )

    assert checkpoints[-1].eta == (
        DEPARTURE + timedelta(hours=1)
    )


@pytest.mark.parametrize(
    "field",
    ["progress", "legs", "summary"],
)
def test_missing_route_fields_rejected(field):
    payload = make_route()

    del payload[field]

    with pytest.raises(ExternalAPIError):
        parse_tomtom_route(payload, "route-1")


def test_invalid_progress_rejected():
    payload = make_route()

    payload["progress"][1]["pointIndex"] = 0

    with pytest.raises(ExternalAPIError):
        parse_tomtom_route(payload, "route-1")


def test_three_distinct_truck_routes(monkeypatch):
    provider = Mock(
        return_value={
            "routes": [
                make_route(),
                make_route(),
                make_route(mode="car"),
                make_route(offset=0.1),
                make_route(offset=0.2),
            ],
        },
    )

    monkeypatch.setattr(
        f"{ROUTING}.tomtom_get",
        provider,
    )

    routes = get_truck_routes(
        ORIGIN,
        DESTINATION,
        DEPARTURE,
    )

    assert len(routes) == 3
    assert len({route.geometry for route in routes}) == 3

    assert [route.id for route in routes] == [
        "route-1",
        "route-2",
        "route-3",
    ]

    params = provider.call_args.args[1]

    assert ("travelMode", "truck") in params
    assert ("maxAlternatives", "2") in params
    assert ("traffic", "true") in params

    assert provider.call_args.kwargs["service"] == "routing"


def test_no_usable_truck_routes(monkeypatch):
    monkeypatch.setattr(
        f"{ROUTING}.tomtom_get",
        Mock(
            return_value={
                "routes": [make_route(mode="car")],
            },
        ),
    )

    with pytest.raises(RouteNotFoundError):
        get_truck_routes(
            ORIGIN,
            DESTINATION,
            DEPARTURE,
        )


def test_same_origin_and_destination_rejected():
    with pytest.raises(ValueError):
        get_truck_routes(
            ORIGIN,
            ORIGIN,
            DEPARTURE,
        )
