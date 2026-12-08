import type { RouteCheckpoint } from "../types/routes";
import type { RiskLevel } from "../types/weather";

const priority: Record<RiskLevel, number> = {
  no_travel: 5,
  severe: 4,
  high: 3,
  unknown: 2,
  moderate: 1,
  low: 0,
};

const alertLevels = new Set<RiskLevel>([
  "no_travel",
  "severe",
  "high",
  "unknown",
]);

export function getWeatherAlerts(
  checkpoints: RouteCheckpoint[],
) {
  return checkpoints
    .filter((checkpoint) =>
      alertLevels.has(checkpoint.risk.level),
    )
    .sort(
      (a, b) =>
        priority[b.risk.level] -
          priority[a.risk.level] ||
        a.sequence - b.sequence,
    );
}

export function getAlertCounts(
  checkpoints: RouteCheckpoint[],
) {
  return {
    no_travel: checkpoints.filter(
      (item) => item.risk.level === "no_travel",
    ).length,

    severe: checkpoints.filter(
      (item) => item.risk.level === "severe",
    ).length,

    high: checkpoints.filter(
      (item) => item.risk.level === "high",
    ).length,

    unknown: checkpoints.filter(
      (item) => item.risk.level === "unknown",
    ).length,
  };
}

export function hasLoadEscalation(
  checkpoint: RouteCheckpoint,
): boolean {
  const { load_risk, wind_risk } = checkpoint.risk;

  if (!load_risk || !wind_risk) {
    return false;
  }

  return priority[load_risk] > priority[wind_risk];
}
