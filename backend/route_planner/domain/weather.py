from dataclasses import dataclass
from datetime import datetime

from .geography import Coordinate
from .models import WeatherConditions


@dataclass(frozen=True, slots=True)
class HourlyForecast:
    timestamp: datetime
    conditions: WeatherConditions

    def to_dict(self) -> dict:
        return {
            "timestamp": self.timestamp.isoformat(),
            "wind_mph": self.conditions.wind_mph,
            "rain_in_per_hour": (self.conditions.rain_in_per_hour),
            "snow_in_per_hour": (self.conditions.snow_in_per_hour),
        }


@dataclass(frozen=True, slots=True)
class LocationForecast:
    coordinate: Coordinate
    hourly: tuple[HourlyForecast, ...]

    def to_dict(self) -> dict:
        return {
            **self.coordinate.to_dict(),
            "hourly": [forecast.to_dict() for forecast in self.hourly],
        }
