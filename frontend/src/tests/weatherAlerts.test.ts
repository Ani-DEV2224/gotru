import { describe, expect, it } from "vitest";

import type { RouteCheckpoint } from "../types/routes";
import type { RiskLevel } from "../types/weather";

import {
  getWeatherAlerts,
  getAlertCounts,
  hasLoadEscalation,
} from "../utils/weatherAlerts";

function checkpoint(
  sequence: number,
  level: RiskLevel,
  loadRisk: RiskLevel = level,
  windRisk: RiskLevel = level,
): RouteCheckpoint {
  return {
    id: `checkpoint-${sequence}`,
    sequence,
    kind: "checkpoint",
    latitude: 41.87,
    longitude: -87.62,
    distance_miles: sequence * 25,
    segment_distance_miles: 25,
    elapsed_seconds: sequence * 1800,
    eta: "2026-12-08T15:00:00Z",
    weather: null,

    risk: {
      level,
      label: level,
      score: null,

      travel_allowed:
        level === "unknown"
          ? null
          : level !== "no_travel",

      reasons: [],
      wind_risk: windRisk,
      load_risk: loadRisk,
    },
  };
}

describe("Journey weather alerts", () => {

  it("prioritizes the most dangerous checkpoints", () => {
    const result = getWeatherAlerts([
      checkpoint(1, "high"),
      checkpoint(2, "low"),
      checkpoint(3, "severe"),
      checkpoint(4, "no_travel"),
      checkpoint(5, "unknown"),
    ]);

    expect(
      result.map((item) => item.risk.level),
    ).toEqual([
      "no_travel",
      "severe",
      "high",
      "unknown",
    ]);
  });

  it("does not alert for low or moderate risk", () => {
    expect(
      getWeatherAlerts([
        checkpoint(1, "low"),
        checkpoint(2, "moderate"),
      ]),
    ).toEqual([]);
  });

  it("counts each alert category correctly", () => {
    expect(
      getAlertCounts([
        checkpoint(1, "no_travel"),
        checkpoint(2, "severe"),
        checkpoint(3, "severe"),
        checkpoint(4, "high"),
        checkpoint(5, "unknown"),
      ]),
    ).toEqual({
      no_travel: 1,
      severe: 2,
      high: 1,
      unknown: 1,
    });
  });

  it("identifies cargo-related risk escalation", () => {
    expect(
      hasLoadEscalation(
        checkpoint(
          1,
          "no_travel",
          "no_travel",
          "severe",
        ),
      ),
    ).toBe(true);
  });

  it("does not invent a cargo restriction", () => {
    expect(
      hasLoadEscalation(
        checkpoint(
          1,
          "severe",
          "severe",
          "severe",
        ),
      ),
    ).toBe(false);
  });

  it("preserves checkpoint order within equal risks", () => {
    const result = getWeatherAlerts([
      checkpoint(5, "high"),
      checkpoint(2, "high"),
    ]);

    expect(
      result.map((item) => item.sequence),
    ).toEqual([2, 5]);
  });

});
