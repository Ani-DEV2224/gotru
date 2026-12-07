import type {
  FeatureCollection,
  LineString,
  Point,
} from "geojson";

import type {
  AnalyzedRoute,
} from "../types/routes";

const alternativeColors = [
  "#FF7A18",
  "#A78BFA",
  "#60A5FA",
];

export function getRouteColor(
  routeId: string,
  index: number,
  recommendedRouteId: string | null,
): string {
  if (routeId === recommendedRouteId) {
    return "#35D8F5";
  }

  return alternativeColors[
    index % alternativeColors.length
  ];
}

export function createRouteGeoJSON(
  routes: AnalyzedRoute[],
  selectedRouteId: string | null,
  recommendedRouteId: string | null,
): FeatureCollection<LineString> {
  return {
    type: "FeatureCollection",

    features: routes.map((route, index) => ({
      type: "Feature",
      id: route.id,
      geometry: route.geometry,

      properties: {
        route_id: route.id,
        name: `Route ${index + 1}`,
        color: getRouteColor(
          route.id,
          index,
          recommendedRouteId,
        ),
        selected:
          route.id === selectedRouteId,
        recommended:
          route.id === recommendedRouteId,
        distance_miles: route.distance_miles,
        duration_seconds: route.duration_seconds,
      },
    })),
  };
}

export function createCheckpointGeoJSON(
  route: AnalyzedRoute | null,
): FeatureCollection<Point> {
  return {
    type: "FeatureCollection",

    features: (route?.checkpoints ?? []).map(
      (checkpoint) => ({
        type: "Feature",

        id: checkpoint.id,

        geometry: {
          type: "Point",
          coordinates: [
            checkpoint.longitude,
            checkpoint.latitude,
          ],
        },

        properties: {
          checkpoint_id: checkpoint.id,
          sequence: checkpoint.sequence,
          kind: checkpoint.kind,
          risk_level: checkpoint.risk.level,
          distance_miles: checkpoint.distance_miles,
          eta: checkpoint.eta,
          wind_mph:
            checkpoint.weather?.wind_mph ?? null,
          rain_in_per_hour:
            checkpoint.weather?.rain_in_per_hour ??
            null,
          snow_in_per_hour:
            checkpoint.weather?.snow_in_per_hour ??
            null,
        },
      }),
    ),
  };
}
