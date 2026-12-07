from dataclasses import dataclass
from math import isfinite

METERS_PER_MILE = 1609.344


@dataclass(frozen=True, slots=True)
class Coordinate:
    latitude: float
    longitude: float

    def __post_init__(self):
        if not isfinite(self.latitude):
            raise ValueError("Invalid latitude.")

        if not isfinite(self.longitude):
            raise ValueError("Invalid longitude.")

        if not -90 <= self.latitude <= 90:
            raise ValueError("Latitude is out of range.")

        if not -180 <= self.longitude <= 180:
            raise ValueError("Longitude is out of range.")

    def to_dict(self) -> dict:
        return {
            "latitude": self.latitude,
            "longitude": self.longitude,
        }

    def to_here(self) -> str:
        return f"{self.latitude},{self.longitude}"

    def to_geojson(self) -> list[float]:
        return [self.longitude, self.latitude]


@dataclass(frozen=True, slots=True)
class Location:
    id: str
    label: str
    coordinate: Coordinate

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "label": self.label,
            **self.coordinate.to_dict(),
        }


@dataclass(frozen=True, slots=True)
class RouteSpan:
    start_offset: int
    end_offset: int
    distance_meters: float
    duration_seconds: float


@dataclass(frozen=True, slots=True)
class RouteSection:
    geometry: tuple[Coordinate, ...]
    distance_meters: float
    duration_seconds: float
    spans: tuple[RouteSpan, ...]


@dataclass(frozen=True, slots=True)
class TruckRoute:
    id: str
    sections: tuple[RouteSection, ...]
    notices: tuple[str, ...] = ()

    @property
    def distance_meters(self) -> float:
        return sum(section.distance_meters for section in self.sections)

    @property
    def distance_miles(self) -> float:
        return self.distance_meters / METERS_PER_MILE

    @property
    def duration_seconds(self) -> float:
        return sum(section.duration_seconds for section in self.sections)

    @property
    def geometry(self) -> tuple[Coordinate, ...]:
        points = []

        for section in self.sections:
            for coordinate in section.geometry:
                if not points or points[-1] != coordinate:
                    points.append(coordinate)

        return tuple(points)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "distance_meters": self.distance_meters,
            "distance_miles": round(self.distance_miles, 2),
            "duration_seconds": self.duration_seconds,
            "geometry": {
                "type": "LineString",
                "coordinates": [point.to_geojson() for point in self.geometry],
            },
            "notices": list(self.notices),
        }
