import {
  describe,
  expect,
  it,
} from "vitest";

import {
  formatDistance,
  formatDuration,
  formatETA,
  formatWeather,
  riskLabel,
} from "../utils/formatters";

describe("Route formatting utilities", () => {
  it("formats route distance", () => {
    expect(formatDistance(117.25)).toBe("117.3 mi");
  });

  it("formats large distances", () => {
    expect(formatDistance(1200)).toBe("1,200 mi");
  });

  it("formats durations below one hour", () => {
    expect(formatDuration(1800)).toBe("30 min");
  });

  it("formats exact hours", () => {
    expect(formatDuration(7200)).toBe("2h");
  });

  it("formats hours and minutes", () => {
    expect(formatDuration(5400)).toBe("1h 30m");
  });

  it("formats weather measurements", () => {
    expect(formatWeather(15.5, "mph")).toBe("15.5 mph");
  });

  it("preserves zero weather measurements", () => {
    expect(formatWeather(0, "in/hr", 3))
      .toBe("0.000 in/hr");
  });

  it("handles missing weather values", () => {
    expect(formatWeather(null, "mph")).toBe("--");
    expect(formatWeather(undefined, "mph")).toBe("--");
  });

  it("formats No Travel risk levels", () => {
    expect(riskLabel("no_travel")).toBe("No Travel");
  });

  it("labels missing forecasts correctly", () => {
    expect(riskLabel("unknown")).toBe("Unavailable");
  });

  it("formats arrival timestamps in UTC", () => {
    const result = formatETA(
      "2026-12-07T12:00:00+00:00",
    );

    expect(result).toContain("UTC");
    expect(result).toContain("12:00");
  });
});
