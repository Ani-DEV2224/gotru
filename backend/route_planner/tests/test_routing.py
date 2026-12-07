from datetime import UTC, datetime

import flexpolyline
import pytest

from route_planner.domain.geography import Coordinate
from route_planner.services.exceptions import (
    ConfigurationError,
    RouteNotFoundError,
)
from route_planner.services.here_client import here_get
from route_planner.services.routing import (
    get_truck_routes,
    parse_section,
)

ORIGIN = Coordinate(40, -80)
DESTINATION = Coordinate(40, -79)

DEPARTURE = datetime(2026, 12, 7, 12, tzinfo=UTC)


def make_section():
    return {
        "polyline": flexpolyline.encode(
            [
                (40, -80),
                (40, -79.5),
                (40, -79),
            ]
        ),
        "summary": {
            "length": 80000,
            "duration": 3600,
        },
        "spans": [
            {
                "offset": 0,
                "length": 40000,
                "duration": 1500,
            },
            {
                "offset": 1,
                "length": 40000,
                "duration": 2100,
            },
        ],
    }


def test_parse_route_section():
    section = parse_section(make_section())

    assert section.distance_meters == 80000
    assert section.duration_seconds == 3600
    assert len(section.geometry) == 3
    assert len(section.spans) == 2

    assert section.geometry[0] == ORIGIN
    assert section.geometry[-1] == DESTINATION


def test_span_offsets():
    section = parse_section(make_section())

    assert section.spans[0].start_offset == 0
    assert section.spans[0].end_offset == 1

    assert section.spans[1].start_offset == 1
    assert section.spans[1].end_offset == 2


def test_missing_spans_use_section_summary():
    payload = make_section()

    del payload["spans"]

    section = parse_section(payload)

    assert len(section.spans) == 1

    assert section.spans[0].distance_meters == 80000


def test_truck_routing_request(monkeypatch):
    captured = {}

    def fake_request(url, params):
        captured.update(params)

        return {
            "routes": [
                {
                    "id": "route-a",
                    "sections": [make_section()],
                }
            ]
        }

    monkeypatch.setattr(
        "route_planner.services.routing.here_get",
        fake_request,
    )

    routes = get_truck_routes(
        ORIGIN,
        DESTINATION,
        DEPARTURE,
    )

    assert len(routes) == 1
    assert routes[0].id == "route-a"

    assert captured["transportMode"] == "truck"
    assert captured["alternatives"] == 2

    assert captured["origin"] == ORIGIN.to_here()


def test_duplicate_routes_are_removed(monkeypatch):
    monkeypatch.setattr(
        "route_planner.services.routing.here_get",
        lambda *args: {
            "routes": [
                {
                    "id": "route-a",
                    "sections": [make_section()],
                },
                {
                    "id": "route-b",
                    "sections": [make_section()],
                },
            ]
        },
    )

    routes = get_truck_routes(
        ORIGIN,
        DESTINATION,
        DEPARTURE,
    )

    assert len(routes) == 1


def test_critical_route_notices_are_rejected(
    monkeypatch,
):
    section = make_section()

    section["notices"] = [
        {
            "code": "violatedVehicleRestriction",
            "severity": "critical",
        }
    ]

    monkeypatch.setattr(
        "route_planner.services.routing.here_get",
        lambda *args: {
            "routes": [
                {
                    "id": "restricted-route",
                    "sections": [section],
                }
            ]
        },
    )

    with pytest.raises(RouteNotFoundError):
        get_truck_routes(
            ORIGIN,
            DESTINATION,
            DEPARTURE,
        )


def test_empty_routes_are_rejected(monkeypatch):
    monkeypatch.setattr(
        "route_planner.services.routing.here_get",
        lambda *args: {"routes": []},
    )

    with pytest.raises(RouteNotFoundError):
        get_truck_routes(
            ORIGIN,
            DESTINATION,
            DEPARTURE,
        )


def test_missing_here_key(settings):
    settings.HERE_API_KEY = ""

    with pytest.raises(ConfigurationError):
        here_get(
            "https://example.com",
            {},
        )


def test_identical_locations_are_rejected():
    with pytest.raises(ValueError):
        get_truck_routes(
            ORIGIN,
            ORIGIN,
            DEPARTURE,
        )


def test_naive_departure_is_rejected():
    with pytest.raises(ValueError):
        get_truck_routes(
            ORIGIN,
            DESTINATION,
            datetime(2026, 12, 7, 12),
        )
