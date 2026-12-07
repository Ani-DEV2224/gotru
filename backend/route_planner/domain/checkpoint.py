from dataclasses import dataclass
from datetime import datetime

from .geography import METERS_PER_MILE, Coordinate


@dataclass(frozen=True, slots=True)
class Checkpoint:
    id: str
    sequence: int
    coordinate: Coordinate
    distance_meters: float
    elapsed_seconds: float
    eta: datetime
    segment_distance_meters: float
    kind: str

    @property
    def distance_miles(self) -> float:
        return self.distance_meters / METERS_PER_MILE

    @property
    def segment_distance_miles(self) -> float:
        return self.segment_distance_meters / METERS_PER_MILE

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "sequence": self.sequence,
            "kind": self.kind,
            **self.coordinate.to_dict(),
            "distance_miles": round(self.distance_miles, 3),
            "elapsed_seconds": round(self.elapsed_seconds, 2),
            "eta": self.eta.isoformat(),
            "segment_distance_miles": round(self.segment_distance_miles, 3),
        }
