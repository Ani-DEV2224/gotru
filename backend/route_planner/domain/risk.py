from .models import (
    RiskAssessment,
    RiskLevel,
    WeatherConditions,
    validate_non_negative,
)


def classify_wind(wind_mph: float) -> RiskLevel:
    """Classify wind using Spotter's wind thresholds."""

    validate_non_negative("Wind speed", wind_mph)

    if wind_mph >= 55:
        return RiskLevel.NO_TRAVEL

    if wind_mph >= 45:
        return RiskLevel.SEVERE

    if wind_mph >= 35:
        return RiskLevel.HIGH

    if wind_mph >= 25:
        return RiskLevel.MODERATE

    return RiskLevel.LOW


def classify_rain(rain_in_per_hour: float) -> RiskLevel:
    """Classify hourly rainfall in inches."""

    validate_non_negative(
        "Rainfall",
        rain_in_per_hour,
    )

    if rain_in_per_hour > 1.00:
        return RiskLevel.NO_TRAVEL

    if rain_in_per_hour >= 0.50:
        return RiskLevel.SEVERE

    if rain_in_per_hour >= 0.25:
        return RiskLevel.HIGH

    if rain_in_per_hour >= 0.10:
        return RiskLevel.MODERATE

    return RiskLevel.LOW


def classify_snow(snow_in_per_hour: float) -> RiskLevel:
    """Classify hourly snowfall depth in inches."""

    validate_non_negative(
        "Snowfall",
        snow_in_per_hour,
    )

    if snow_in_per_hour > 3.0:
        return RiskLevel.NO_TRAVEL

    if snow_in_per_hour >= 2.0:
        return RiskLevel.SEVERE

    if snow_in_per_hour >= 1.0:
        return RiskLevel.HIGH

    if snow_in_per_hour >= 0.5:
        return RiskLevel.MODERATE

    return RiskLevel.LOW


def classify_load_risk(
    wind_mph: float,
    load_weight_lb: float,
) -> RiskLevel:
    """Apply Spotter's wind-dependent truck load rules."""

    validate_non_negative("Wind speed", wind_mph)
    validate_non_negative("Load weight", load_weight_lb)

    base_risk = classify_wind(wind_mph)

    # No Travel regardless of truck load.
    if wind_mph >= 55:
        return RiskLevel.NO_TRAVEL

    # Severe winds with a load above 30,000 lb.
    if wind_mph >= 45 and load_weight_lb > 30_000:
        return RiskLevel.NO_TRAVEL

    # High winds with a load above 40,000 lb.
    if 35 <= wind_mph < 45 and load_weight_lb > 40_000:
        return RiskLevel.SEVERE

    return base_risk


def assess_weather(
    weather: WeatherConditions,
    load_weight_lb: float,
) -> RiskAssessment:
    """Calculate the final weather and load risk."""

    validate_non_negative("Load weight", load_weight_lb)

    wind_risk = classify_wind(weather.wind_mph)

    rain_risk = classify_rain(weather.rain_in_per_hour)

    snow_risk = classify_snow(weather.snow_in_per_hour)

    load_risk = classify_load_risk(
        weather.wind_mph,
        load_weight_lb,
    )

    final_risk = max(
        wind_risk,
        rain_risk,
        snow_risk,
        load_risk,
    )

    reasons = [
        f"Wind: {weather.wind_mph:.2f} mph ({wind_risk.label})",
        f"Rain: {weather.rain_in_per_hour:.3f} in/hr ({rain_risk.label})",
        f"Snow: {weather.snow_in_per_hour:.3f} in/hr ({snow_risk.label})",
    ]

    if weather.wind_mph >= 55:
        reasons.append("Wind at or above 55 mph: No Travel for any load.")

    elif weather.wind_mph >= 45 and load_weight_lb > 30_000:
        reasons.append(
            "Wind at or above 45 mph with a load above 30,000 lb: No Travel."
        )

    elif 35 <= weather.wind_mph < 45 and load_weight_lb > 40_000:
        reasons.append(
            "Wind from 35 to below 45 mph with a load above 40,000 lb: Severe risk."
        )

    return RiskAssessment(
        level=final_risk,
        wind_risk=wind_risk,
        rain_risk=rain_risk,
        snow_risk=snow_risk,
        load_risk=load_risk,
        reasons=tuple(reasons),
    )
