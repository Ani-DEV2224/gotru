import type { FeatureCollection, LineString } from "geojson";
import type { Coordinate, RiskLevel } from "./weather";

export interface LocationResult extends Coordinate {
  id: string;
  label: string;
}

export interface TripRequest {
  origin: Coordinate;
  destination: Coordinate;
  departure_time: string;
  load_weight_lb: number;
  checkpoint_interval_miles: 10 | 25 | 50;
}

export interface WeatherConditions {
  wind_mph: number;
  rain_in_per_hour: number;
  snow_in_per_hour: number;
}

export interface RiskAssessment {
  level: RiskLevel;
  label: string;
  score: number | null;
  travel_allowed: boolean | null;
  reasons: string[];
  wind_risk?: RiskLevel;
  rain_risk?: RiskLevel;
  snow_risk?: RiskLevel;
  load_risk?: RiskLevel;
}

export interface RouteCheckpoint extends Coordinate {
  id: string;
  sequence: number;
  kind: "origin" | "checkpoint" | "destination";
  distance_miles: number;
  elapsed_seconds: number;
  eta: string;
  segment_distance_miles: number;
  weather: WeatherConditions | null;
  risk: RiskAssessment;
}

export interface RouteRiskSummary {
  route_id: string;
  distance_miles: number;
  travel_time_seconds: number;
  low_miles: number;
  moderate_miles: number;
  high_miles: number;
  severe_miles: number;
  no_travel_miles: number;
  average_risk: number;
  contains_no_travel: boolean;
  travel_allowed: boolean;
}

export interface AnalyzedRoute {
  id: string;
  distance_meters: number;
  distance_miles: number;
  duration_seconds: number;
  geometry: LineString;
  risk_geometry?: FeatureCollection<LineString>;
  notices: string[];
  checkpoints: RouteCheckpoint[];
  weather_complete: boolean;
  risk_summary: RouteRiskSummary | null;
  travel_allowed: boolean | null;
}

export interface Recommendation {
  recommended_route_id: string | null;
  ranked_route_ids: string[];
  excluded_route_ids: string[];
  weather_unavailable_route_ids: string[];
  explanation: string;
}

export interface RouteAnalysisResponse {
  departure_time: string;
  load_weight_lb: number;
  checkpoint_interval_miles: number;
  route_count: number;
  routes: AnalyzedRoute[];
  recommendation: Recommendation;
  weather_provider: string;
}

