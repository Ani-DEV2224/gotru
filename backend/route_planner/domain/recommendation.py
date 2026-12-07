from collections.abc import Sequence
from dataclasses import dataclass
from math import fsum

from .models import (
    RiskLevel,
    RiskSegment,
    RouteRiskSummary,
    validate_non_negative,
)


@dataclass(frozen=True, slots=True)
class RecommendationResult:
    recommended_route_id: str | None
    ranked_route_ids: tuple[str, ...]
    excluded_route_ids: tuple[str, ...]
    explanation: str

    def to_dict(self) -> dict:
        return {
            "recommended_route_id": (self.recommended_route_id),
            "ranked_route_ids": list(self.ranked_route_ids),
            "excluded_route_ids": list(self.excluded_route_ids),
            "explanation": self.explanation,
        }


def summarize_route(
    route_id: str,
    segments: Sequence[RiskSegment],
    travel_time_seconds: float,
) -> RouteRiskSummary:
    """Aggregate distance-based weather exposure."""

    validate_non_negative(
        "Travel time",
        travel_time_seconds,
    )

    if not segments:
        raise ValueError("Route requires at least one risk segment.")

    distance_miles = fsum(segment.distance_miles for segment in segments)

    if distance_miles <= 0:
        raise ValueError("Route distance must be greater than zero.")

    mileage = {
        level: fsum(
            segment.distance_miles for segment in segments if segment.risk == level
        )
        for level in RiskLevel
    }

    weighted_risk = fsum(
        segment.distance_miles * int(segment.risk) for segment in segments
    )

    average_risk = weighted_risk / distance_miles

    contains_no_travel = any(
        segment.risk == RiskLevel.NO_TRAVEL for segment in segments
    )

    return RouteRiskSummary(
        route_id=route_id,
        distance_miles=distance_miles,
        travel_time_seconds=travel_time_seconds,
        low_miles=mileage[RiskLevel.LOW],
        moderate_miles=mileage[RiskLevel.MODERATE],
        high_miles=mileage[RiskLevel.HIGH],
        severe_miles=mileage[RiskLevel.SEVERE],
        no_travel_miles=mileage[RiskLevel.NO_TRAVEL],
        average_risk=average_risk,
        contains_no_travel=contains_no_travel,
    )


def ranking_key(
    route: RouteRiskSummary,
) -> tuple[float, float, float, float]:
    """Spotter's exact route recommendation priorities."""

    return (
        route.severe_miles,
        route.high_miles,
        route.average_risk,
        route.travel_time_seconds,
    )


def recommend_routes(
    routes: Sequence[RouteRiskSummary],
) -> RecommendationResult:
    """Rank travel-eligible routes deterministically."""

    eligible = [route for route in routes if route.travel_allowed]

    excluded = [route.route_id for route in routes if not route.travel_allowed]

    if not eligible:
        explanation = (
            "No travel-eligible route is available."
            if routes
            else "No route options were provided."
        )

        return RecommendationResult(
            recommended_route_id=None,
            ranked_route_ids=(),
            excluded_route_ids=tuple(excluded),
            explanation=explanation,
        )

    ranked = sorted(eligible, key=ranking_key)

    best = ranked[0]

    explanation = (
        f"Route {best.route_id} is recommended based on "
        f"{best.severe_miles:.2f} Severe miles, "
        f"{best.high_miles:.2f} High miles, "
        f"an average risk of {best.average_risk:.2f}/5 "
        "and travel time, in that priority order."
    )

    if excluded:
        explanation += (
            f" {len(excluded)} route(s) excluded because of No Travel conditions."
        )

    return RecommendationResult(
        recommended_route_id=best.route_id,
        ranked_route_ids=tuple(route.route_id for route in ranked),
        excluded_route_ids=tuple(excluded),
        explanation=explanation,
    )
