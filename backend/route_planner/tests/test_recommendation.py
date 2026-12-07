import pytest

from route_planner.domain.models import (
    RiskLevel,
    RiskSegment,
)
from route_planner.domain.recommendation import (
    recommend_routes,
    summarize_route,
)


def make_route(
    route_id,
    low=0,
    moderate=0,
    high=0,
    severe=0,
    no_travel=0,
    duration=3600,
):
    segments = [
        RiskSegment(distance, risk)
        for distance, risk in [
            (low, RiskLevel.LOW),
            (moderate, RiskLevel.MODERATE),
            (high, RiskLevel.HIGH),
            (severe, RiskLevel.SEVERE),
            (no_travel, RiskLevel.NO_TRAVEL),
        ]
        if distance > 0
    ]

    return summarize_route(
        route_id,
        segments,
        duration,
    )


def test_distance_weighted_average():
    route = make_route(
        "A",
        low=40,
        severe=10,
    )

    assert route.distance_miles == 50

    assert route.average_risk == pytest.approx(1.6)


def test_risk_mileage_aggregation():
    route = make_route(
        "A",
        low=50,
        moderate=25,
        high=10,
        severe=10,
        no_travel=5,
    )

    assert route.distance_miles == 100
    assert route.low_miles == 50
    assert route.moderate_miles == 25
    assert route.high_miles == 10
    assert route.severe_miles == 10
    assert route.no_travel_miles == 5
    assert route.travel_allowed is False

    assert route.average_risk == pytest.approx(1.95)


def test_final_partial_segment():
    route = summarize_route(
        "A",
        [
            RiskSegment(25, RiskLevel.LOW),
            RiskSegment(25, RiskLevel.HIGH),
            RiskSegment(7, RiskLevel.SEVERE),
        ],
        3600,
    )

    assert route.distance_miles == 57
    assert route.severe_miles == 7
    assert route.high_miles == 25

    assert route.average_risk == pytest.approx((25 + 75 + 28) / 57)


def test_fewest_severe_miles_has_first_priority():
    route_a = make_route(
        "A",
        low=99,
        severe=1,
        duration=1000,
    )

    route_b = make_route(
        "B",
        high=100,
        duration=10000,
    )

    result = recommend_routes([route_a, route_b])

    assert result.recommended_route_id == "B"


def test_fewest_high_miles_has_second_priority():
    route_a = make_route(
        "A",
        low=80,
        high=20,
        duration=1000,
    )

    route_b = make_route(
        "B",
        moderate=90,
        high=10,
        duration=10000,
    )

    result = recommend_routes([route_a, route_b])

    assert result.recommended_route_id == "B"


def test_average_risk_has_third_priority():
    route_a = make_route(
        "A",
        moderate=90,
        high=10,
        duration=1000,
    )

    route_b = make_route(
        "B",
        low=90,
        high=10,
        duration=10000,
    )

    result = recommend_routes([route_a, route_b])

    assert result.recommended_route_id == "B"


def test_travel_time_has_fourth_priority():
    route_a = make_route(
        "A",
        low=100,
        duration=7200,
    )

    route_b = make_route(
        "B",
        low=100,
        duration=3600,
    )

    result = recommend_routes([route_a, route_b])

    assert result.recommended_route_id == "B"


def test_no_travel_route_is_excluded():
    unsafe_route = make_route(
        "A",
        low=99,
        no_travel=1,
        duration=1000,
    )

    eligible_route = make_route(
        "B",
        high=100,
        duration=10000,
    )

    result = recommend_routes([unsafe_route, eligible_route])

    assert result.recommended_route_id == "B"
    assert result.excluded_route_ids == ("A",)


def test_all_routes_have_no_travel_conditions():
    routes = [
        make_route("A", no_travel=100),
        make_route("B", no_travel=50),
        make_route("C", no_travel=25),
    ]

    result = recommend_routes(routes)

    assert result.recommended_route_id is None
    assert result.ranked_route_ids == ()
    assert len(result.excluded_route_ids) == 3


def test_no_travel_at_final_checkpoint():
    route = summarize_route(
        "A",
        [
            RiskSegment(100, RiskLevel.LOW),
            RiskSegment(0, RiskLevel.NO_TRAVEL),
        ],
        3600,
    )

    assert route.no_travel_miles == 0
    assert route.travel_allowed is False


def test_three_route_ranking():
    route_a = make_route(
        "A",
        low=100,
        severe=10,
    )

    route_b = make_route(
        "B",
        low=80,
        high=20,
    )

    route_c = make_route(
        "C",
        low=100,
    )

    result = recommend_routes([route_a, route_b, route_c])

    assert result.recommended_route_id == "C"

    assert result.ranked_route_ids == ("C", "B", "A")


def test_empty_route_options():
    result = recommend_routes([])

    assert result.recommended_route_id is None
    assert result.ranked_route_ids == ()


def test_equal_routes_preserve_input_order():
    first = make_route("A", low=100)
    second = make_route("B", low=100)

    result = recommend_routes([first, second])

    assert result.ranked_route_ids == ("A", "B")


def test_invalid_empty_segments():
    with pytest.raises(ValueError):
        summarize_route("A", [], 3600)


def test_invalid_zero_distance():
    with pytest.raises(ValueError):
        summarize_route(
            "A",
            [RiskSegment(0, RiskLevel.LOW)],
            3600,
        )


def test_invalid_segment_distance():
    with pytest.raises(ValueError):
        RiskSegment(-10, RiskLevel.LOW)


def test_invalid_travel_time():
    with pytest.raises(ValueError):
        summarize_route(
            "A",
            [RiskSegment(100, RiskLevel.LOW)],
            -1,
        )


def test_recommendation_serialization():
    result = recommend_routes([make_route("A", low=100)]).to_dict()

    assert result["recommended_route_id"] == "A"
    assert result["ranked_route_ids"] == ["A"]
    assert result["excluded_route_ids"] == []
    assert result["explanation"]


def test_route_summary_serialization():
    route = make_route(
        "A",
        low=50,
        moderate=25,
        high=10,
        severe=10,
        no_travel=5,
    )

    result = route.to_dict()

    assert result["route_id"] == "A"
    assert result["distance_miles"] == 100
    assert result["low_miles"] == 50
    assert result["moderate_miles"] == 25
    assert result["high_miles"] == 10
    assert result["severe_miles"] == 10
    assert result["no_travel_miles"] == 5
    assert result["average_risk"] == 1.95
    assert result["travel_allowed"] is False
    assert result["travel_time_seconds"] == 3600
