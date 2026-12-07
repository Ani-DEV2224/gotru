from datetime import UTC, datetime, timedelta, timezone

import pytest

from route_planner.domain.geography import (
    METERS_PER_MILE,
    Coordinate,
    RouteSection,
    RouteSpan,
    TruckRoute,
)
from route_planner.domain.geometry import (
    haversine_distance,
    interpolate_coordinate,
)
from route_planner.services.checkpoints import (
    generate_checkpoints,
)

DEPARTURE = datetime(2026, 12, 7, 12, tzinfo=UTC)


def make_route(
    miles=117,
    duration=7200,
):
    distance = miles * METERS_PER_MILE

    return TruckRoute(
        id="test-route",
        sections=(
            RouteSection(
                geometry=(
                    Coordinate(40, -80),
                    Coordinate(40, -79),
                    Coordinate(41, -79),
                ),
                distance_meters=distance,
                duration_seconds=duration,
                spans=(RouteSpan(0, 2, distance, duration),),
            ),
        ),
    )


@pytest.mark.parametrize(
    "interval, expected",
    [
        (10, 13),
        (25, 6),
        (50, 4),
    ],
)
def test_checkpoint_intervals(
    interval,
    expected,
):
    checkpoints = generate_checkpoints(
        make_route(),
        DEPARTURE,
        interval,
    )

    assert len(checkpoints) == expected


def test_origin_checkpoint():
    route = make_route()

    checkpoints = generate_checkpoints(
        route,
        DEPARTURE,
    )

    origin = checkpoints[0]

    assert origin.kind == "origin"
    assert origin.distance_miles == 0
    assert origin.eta == DEPARTURE
    assert origin.coordinate == route.geometry[0]


def test_destination_checkpoint():
    route = make_route()

    checkpoints = generate_checkpoints(
        route,
        DEPARTURE,
    )

    destination = checkpoints[-1]

    assert destination.kind == "destination"

    assert destination.distance_miles == pytest.approx(117)

    assert destination.coordinate == route.geometry[-1]

    assert destination.eta == (DEPARTURE + timedelta(seconds=7200))


def test_final_partial_interval():
    checkpoints = generate_checkpoints(
        make_route(),
        DEPARTURE,
        25,
    )

    assert checkpoints[-2].segment_distance_miles == (pytest.approx(17))

    assert checkpoints[-1].segment_distance_miles == 0


def test_exact_interval_has_no_duplicate_destination():
    checkpoints = generate_checkpoints(
        make_route(miles=100),
        DEPARTURE,
        25,
    )

    assert len(checkpoints) == 5

    assert [round(point.distance_miles) for point in checkpoints] == [
        0,
        25,
        50,
        75,
        100,
    ]


def test_short_route():
    checkpoints = generate_checkpoints(
        make_route(miles=5),
        DEPARTURE,
        25,
    )

    assert len(checkpoints) == 2


def test_all_segment_distances_match_total():
    checkpoints = generate_checkpoints(
        make_route(),
        DEPARTURE,
        25,
    )

    assert sum(point.segment_distance_miles for point in checkpoints) == pytest.approx(
        117
    )


def test_arrival_times_are_ordered():
    checkpoints = generate_checkpoints(
        make_route(),
        DEPARTURE,
        10,
    )

    timestamps = [point.eta for point in checkpoints]

    assert timestamps == sorted(timestamps)


def test_span_based_arrival_time():
    span_distance = 25 * METERS_PER_MILE

    route = TruckRoute(
        id="variable-speed",
        sections=(
            RouteSection(
                geometry=(
                    Coordinate(40, -80),
                    Coordinate(40, -79),
                    Coordinate(40, -78),
                ),
                distance_meters=span_distance * 2,
                duration_seconds=4500,
                spans=(
                    RouteSpan(0, 1, span_distance, 1500),
                    RouteSpan(1, 2, span_distance, 3000),
                ),
            ),
        ),
    )

    checkpoints = generate_checkpoints(
        route,
        DEPARTURE,
        25,
    )

    assert len(checkpoints) == 3

    assert checkpoints[1].eta == (DEPARTURE + timedelta(seconds=1500))

    assert checkpoints[-1].eta == (DEPARTURE + timedelta(seconds=4500))


def test_missing_spans_use_section_summary():
    route = TruckRoute(
        id="fallback",
        sections=(
            RouteSection(
                geometry=(
                    Coordinate(40, -80),
                    Coordinate(40, -79),
                ),
                distance_meters=50 * METERS_PER_MILE,
                duration_seconds=3600,
                spans=(),
            ),
        ),
    )

    checkpoints = generate_checkpoints(
        route,
        DEPARTURE,
        25,
    )

    assert checkpoints[1].elapsed_seconds == (pytest.approx(1800))


def test_timezone_conversion():
    local_departure = datetime(
        2026,
        12,
        7,
        13,
        tzinfo=timezone(timedelta(hours=1)),
    )

    checkpoints = generate_checkpoints(
        make_route(),
        local_departure,
    )

    assert checkpoints[0].eta == DEPARTURE


def test_checkpoint_serialization():
    checkpoint = generate_checkpoints(
        make_route(),
        DEPARTURE,
    )[0]

    result = checkpoint.to_dict()

    assert result["kind"] == "origin"
    assert result["sequence"] == 0
    assert result["distance_miles"] == 0
    assert result["segment_distance_miles"] == 25
    assert result["latitude"] == 40


@pytest.mark.parametrize(
    "interval",
    [0, -10, 15, 100],
)
def test_invalid_checkpoint_interval(interval):
    with pytest.raises(ValueError):
        generate_checkpoints(
            make_route(),
            DEPARTURE,
            interval,
        )


def test_naive_departure_rejected():
    with pytest.raises(ValueError):
        generate_checkpoints(
            make_route(),
            datetime(2026, 12, 7, 12),
        )


def test_empty_route_rejected():
    with pytest.raises(ValueError):
        generate_checkpoints(
            TruckRoute("empty", ()),
            DEPARTURE,
        )


def test_haversine_zero_distance():
    point = Coordinate(40, -80)

    assert haversine_distance(point, point) == 0


def test_haversine_one_degree():
    distance = haversine_distance(
        Coordinate(0, 0),
        Coordinate(0, 1),
    )

    assert distance == pytest.approx(
        111195,
        abs=10,
    )


def test_coordinate_interpolation():
    point = interpolate_coordinate(
        Coordinate(40, -80),
        Coordinate(42, -78),
        0.5,
    )

    assert point.latitude == pytest.approx(41)
    assert point.longitude == pytest.approx(-79)


def test_antimeridian_interpolation():
    point = interpolate_coordinate(
        Coordinate(0, 179),
        Coordinate(0, -179),
        0.5,
    )

    assert abs(point.longitude) == pytest.approx(180)
