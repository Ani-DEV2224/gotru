import pytest

from route_planner.domain.models import (
    RiskLevel,
    WeatherConditions,
)
from route_planner.domain.risk import (
    assess_weather,
    classify_load_risk,
    classify_rain,
    classify_snow,
    classify_wind,
)


@pytest.mark.parametrize(
    "value, expected",
    [
        (0, RiskLevel.LOW),
        (24.99, RiskLevel.LOW),
        (25, RiskLevel.MODERATE),
        (34, RiskLevel.MODERATE),
        (34.99, RiskLevel.MODERATE),
        (35, RiskLevel.HIGH),
        (44, RiskLevel.HIGH),
        (44.99, RiskLevel.HIGH),
        (45, RiskLevel.SEVERE),
        (54, RiskLevel.SEVERE),
        (54.99, RiskLevel.SEVERE),
        (55, RiskLevel.NO_TRAVEL),
        (70, RiskLevel.NO_TRAVEL),
    ],
)
def test_wind_thresholds(value, expected):
    assert classify_wind(value) == expected


@pytest.mark.parametrize(
    "value, expected",
    [
        (0, RiskLevel.LOW),
        (0.099, RiskLevel.LOW),
        (0.10, RiskLevel.MODERATE),
        (0.249, RiskLevel.MODERATE),
        (0.25, RiskLevel.HIGH),
        (0.499, RiskLevel.HIGH),
        (0.50, RiskLevel.SEVERE),
        (0.999, RiskLevel.SEVERE),
        (1.00, RiskLevel.SEVERE),
        (1.001, RiskLevel.NO_TRAVEL),
        (2.0, RiskLevel.NO_TRAVEL),
    ],
)
def test_rain_thresholds(value, expected):
    assert classify_rain(value) == expected


@pytest.mark.parametrize(
    "value, expected",
    [
        (0, RiskLevel.LOW),
        (0.499, RiskLevel.LOW),
        (0.5, RiskLevel.MODERATE),
        (0.999, RiskLevel.MODERATE),
        (1.0, RiskLevel.HIGH),
        (1.999, RiskLevel.HIGH),
        (2.0, RiskLevel.SEVERE),
        (2.999, RiskLevel.SEVERE),
        (3.0, RiskLevel.SEVERE),
        (3.001, RiskLevel.NO_TRAVEL),
        (5.0, RiskLevel.NO_TRAVEL),
    ],
)
def test_snow_thresholds(value, expected):
    assert classify_snow(value) == expected


@pytest.mark.parametrize(
    "wind, weight, expected",
    [
        (0, 0, RiskLevel.LOW),
        (24, 80_000, RiskLevel.LOW),
        (34.99, 80_000, RiskLevel.MODERATE),
        (35, 39_999, RiskLevel.HIGH),
        (35, 40_000, RiskLevel.HIGH),
        (35, 40_001, RiskLevel.SEVERE),
        (44, 40_001, RiskLevel.SEVERE),
        (44.99, 40_001, RiskLevel.SEVERE),
        (45, 29_999, RiskLevel.SEVERE),
        (45, 30_000, RiskLevel.SEVERE),
        (45, 30_001, RiskLevel.NO_TRAVEL),
        (54.99, 30_001, RiskLevel.NO_TRAVEL),
        (55, 0, RiskLevel.NO_TRAVEL),
        (55, 30_000, RiskLevel.NO_TRAVEL),
        (55, 80_000, RiskLevel.NO_TRAVEL),
    ],
)
def test_load_rules(wind, weight, expected):
    assert classify_load_risk(wind, weight) == expected


@pytest.mark.parametrize(
    "wind, rain, snow, weight, expected",
    [
        (10, 0, 0, 20_000, RiskLevel.LOW),
        (28, 0, 0, 20_000, RiskLevel.MODERATE),
        (10, 0.30, 0, 20_000, RiskLevel.HIGH),
        (10, 0, 2.5, 20_000, RiskLevel.SEVERE),
        (10, 1.1, 0, 20_000, RiskLevel.NO_TRAVEL),
        (55, 0, 0, 0, RiskLevel.NO_TRAVEL),
        (48, 0, 0, 31_000, RiskLevel.NO_TRAVEL),
        (40, 0, 0, 45_000, RiskLevel.SEVERE),
        (40, 1.1, 0, 45_000, RiskLevel.NO_TRAVEL),
    ],
)
def test_combined_weather_risk(
    wind,
    rain,
    snow,
    weight,
    expected,
):
    weather = WeatherConditions(
        wind_mph=wind,
        rain_in_per_hour=rain,
        snow_in_per_hour=snow,
    )

    assessment = assess_weather(weather, weight)

    assert assessment.level == expected

    assert assessment.score == int(expected)

    assert assessment.travel_allowed == (expected != RiskLevel.NO_TRAVEL)


def test_load_escalation_returns_explanation():
    weather = WeatherConditions(
        wind_mph=48,
        rain_in_per_hour=0,
        snow_in_per_hour=0,
    )

    assessment = assess_weather(
        weather,
        load_weight_lb=35_000,
    )

    assert assessment.level == RiskLevel.NO_TRAVEL

    assert any("30,000 lb" in reason for reason in assessment.reasons)


def test_risk_assessment_serialization():
    weather = WeatherConditions(10, 0, 0)

    result = assess_weather(
        weather,
        20_000,
    ).to_dict()

    assert result["level"] == "low"
    assert result["label"] == "Low"
    assert result["score"] == 1
    assert result["travel_allowed"] is True


@pytest.mark.parametrize(
    "classifier",
    [
        classify_wind,
        classify_rain,
        classify_snow,
    ],
)
@pytest.mark.parametrize(
    "invalid",
    [
        -1,
        float("nan"),
        float("inf"),
        float("-inf"),
    ],
)
def test_invalid_weather_values(classifier, invalid):
    with pytest.raises(ValueError):
        classifier(invalid)


@pytest.mark.parametrize(
    "invalid_weight",
    [
        -1,
        float("nan"),
        float("inf"),
    ],
)
def test_invalid_load_weight(invalid_weight):
    with pytest.raises(ValueError):
        classify_load_risk(35, invalid_weight)


def test_invalid_weather_object():
    with pytest.raises(ValueError):
        WeatherConditions(
            wind_mph=20,
            rain_in_per_hour=-0.1,
            snow_in_per_hour=0,
        )
