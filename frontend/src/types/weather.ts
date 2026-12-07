import type {
  FeatureCollection,
  Point,
} from "geojson";

export type RiskLevel =
  | "low"
  | "moderate"
  | "high"
  | "severe"
  | "no_travel"
  | "unknown";

export interface Coordinate {
  latitude: number;
  longitude: number;
}

export interface WeatherProperties {
  latitude: number;
  longitude: number;
  risk_level: RiskLevel;
  risk_score: number | null;
  weight: number | null;
  wind_mph: number | null;
  rain_in_per_hour: number | null;
  snow_in_per_hour: number | null;
  available: boolean;
}

export type WeatherGeoJSON = FeatureCollection<
  Point,
  WeatherProperties
>;

export interface ForecastFrame {
  hour: number;
  timestamp: string;
  unavailable_points: number;
  geojson: WeatherGeoJSON;
}

export interface HeatmapRequest {
  coordinates: Coordinate[];
  load_weight_lb: number;
  start_time?: string;
}

export interface HeatmapResponse {
  provider: string;
  start_time: string;
  forecast_hours: number;
  frame_count: number;
  point_count: number;
  load_weight_lb: number;
  frames: ForecastFrame[];
}
