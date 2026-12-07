from dataclasses import dataclass
from enum import IntEnum
from math import isfinite


class RiskLevel(IntEnum):
    """Ordered weather risk classifications."""

    LOW = 1
    MODERATE = 2
    HIGH = 3
    SEVERE = 4
    NO_TRAVEL = 5

    @property
    def label(self) -> str:
        return self.name.replace("_", " ").title()


def validate_non_negative(name: str, value: float) -> None:
    """Reject invalid physical measurements."""

    if not isfinite(value) or value < 0:
        raise ValueError(f"{name} must be a finite, non-negative number.")


@dataclass(frozen=True, slots=True)
class WeatherConditions:
    """Weather measurements in Spotter's required units."""

    wind_mph: float
    rain_in_per_hour: float
    snow_in_per_hour: float

    def __post_init__(self) -> None:
        validate_non_negative("Wind speed", self.wind_mph)
        validate_non_negative("Rainfall", self.rain_in_per_hour)
        validate_non_negative("Snowfall", self.snow_in_per_hour)


@dataclass(frozen=True, slots=True)
class RiskAssessment:
    """Complete risk evaluation for one weather checkpoint."""

    level: RiskLevel
    wind_risk: RiskLevel
    rain_risk: RiskLevel
    snow_risk: RiskLevel
    load_risk: RiskLevel
    reasons: tuple[str, ...]

    @property
    def score(self) -> int:
        return int(self.level)

    @property
    def travel_allowed(self) -> bool:
        return self.level != RiskLevel.NO_TRAVEL

    def to_dict(self) -> dict:
        return {
            "level": self.level.name.lower(),
            "label": self.level.label,
            "score": self.score,
            "wind_risk": self.wind_risk.name.lower(),
            "rain_risk": self.rain_risk.name.lower(),
            "snow_risk": self.snow_risk.name.lower(),
            "load_risk": self.load_risk.name.lower(),
            "travel_allowed": self.travel_allowed,
            "reasons": list(self.reasons),
        }


@dataclass(frozen=True, slots=True)
class RiskSegment:
    """A route interval and its assigned weather risk."""

    distance_miles: float
    risk: RiskLevel

    def __post_init__(self) -> None:
        validate_non_negative(
            "Segment distance",
            self.distance_miles,
        )


@dataclass(frozen=True, slots=True)
class RouteRiskSummary:
    route_id: str
    distance_miles: float
    travel_time_seconds: float
    low_miles: float
    moderate_miles: float
    high_miles: float
    severe_miles: float
    no_travel_miles: float
    average_risk: float
    contains_no_travel: bool

    @property
    def travel_allowed(self) -> bool:
        return not self.contains_no_travel

    def to_dict(self) -> dict:
        return {
            "route_id": self.route_id,
            "distance_miles": round(self.distance_miles, 2),
            "travel_time_seconds": self.travel_time_seconds,
            "low_miles": round(self.low_miles, 2),
            "moderate_miles": round(self.moderate_miles, 2),
            "high_miles": round(self.high_miles, 2),
            "severe_miles": round(self.severe_miles, 2),
            "no_travel_miles": round(self.no_travel_miles, 2),
            "average_risk": round(self.average_risk, 4),
            "travel_allowed": self.travel_allowed,
        }
