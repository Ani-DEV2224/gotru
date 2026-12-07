import {
  describe,
  expect,
  it,
} from "vitest";

import {
  createRouteGeoJSON,
  createCheckpointGeoJSON,
  getRouteColor,
} from "../utils/routeGeometry";

import {
  createWeatherCorridor,
} from "../utils/weatherCorridor";

import type {
  AnalyzedRoute,
} from "../types/routes";

function makeRoute(
  id = "test-route",
  count = 20,
): AnalyzedRoute {
  return {
    id,
    distance_meters: 160934,
    distance_miles: 100,
    duration_seconds: 7200,

    geometry: {
      type: "LineString",
      coordinates: [
        [-80, 40],
        [-79, 40],
      ],
    },

    notices: [],
    weather_complete: true,
    risk_summary: null,
    travel_allowed: true,

    checkpoints: Array.from(
      { length: count },
      (_, index) => ({
        id: `${id}:${index}`,
        sequence: index,

        kind:
          index === 0
            ? "origin"
            : index === count - 1
              ? "destination"
              : "checkpoint",

        latitude: 40,
        longitude: -80 + index * 0.001,
        distance_miles: index,
        elapsed_seconds: index * 60,
        eta: "2026-12-07T12:00:00Z",
        segment_distance_miles: 1,

        weather: {
          wind_mph: 10,
          rain_in_per_hour: 0,
          snow_in_per_hour: 0,
        },

        risk: {
          level: "low",
          label: "Low",
          score: 1,
          travel_allowed: true,
          reasons: [],
        },
      }),
    ),
  };
}

describe("Journey map utilities", () => {
  it("preserves real route geometry", () => {
    const route = makeRoute();

    const data = createRouteGeoJSON(
      [route],
      route.id,
      route.id,
    );

    expect(data.features[0].geometry)
      .toEqual(route.geometry);
  });

  it("marks the selected route", () => {
    const route = makeRoute();

    const data = createRouteGeoJSON(
      [route],
      route.id,
      null,
    );

    expect(
      data.features[0].properties?.selected,
    ).toBe(true);
  });

  it("assigns cyan to the recommended route", () => {
    expect(
      getRouteColor("a", 0, "a"),
    ).toBe("#35D8F5");
  });

  it("assigns different alternative colors", () => {
    expect(
      getRouteColor("a", 0, null),
    ).not.toBe(
      getRouteColor("b", 1, null),
    );
  });

  it("creates an empty route collection", () => {
    expect(
      createRouteGeoJSON([], null, null).features,
    ).toHaveLength(0);
  });

  it("uses longitude before latitude", () => {
    const data = createCheckpointGeoJSON(
      makeRoute(),
    );

    expect(
      data.features[0].geometry.coordinates,
    ).toEqual([-80, 40]);
  });

  it("preserves checkpoint risk classifications", () => {
    const data = createCheckpointGeoJSON(
      makeRoute(),
    );

    expect(
      data.features[0].properties?.risk_level,
    ).toBe("low");
  });

  it("creates an empty checkpoint collection", () => {
    expect(
      createCheckpointGeoJSON(null).features,
    ).toHaveLength(0);
  });

  it("limits corridor sampling to 100 points", () => {
    const route = makeRoute("long-route", 500);

    expect(
      createWeatherCorridor([route]).length,
    ).toBeLessThanOrEqual(100);
  });

  it("preserves origin and destination", () => {
    const route = makeRoute("long-route", 500);

    const points = createWeatherCorridor(
      [route],
    );

    const first = route.checkpoints[0];

    const last =
      route.checkpoints[
        route.checkpoints.length - 1
      ];

    expect(points).toContainEqual({
      latitude: first.latitude,
      longitude: first.longitude,
    });

    expect(points).toContainEqual({
      latitude: last.latitude,
      longitude: last.longitude,
    });
  });

  it("deduplicates shared coordinates", () => {
    const points = createWeatherCorridor([
      makeRoute("a"),
      makeRoute("b"),
    ]);

    expect(points).toHaveLength(20);
  });

  it("handles an empty journey", () => {
    expect(
      createWeatherCorridor([]),
    ).toEqual([]);
  });
});
