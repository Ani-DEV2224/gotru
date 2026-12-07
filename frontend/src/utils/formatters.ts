import type { RiskLevel } from "../types/weather";

export function formatDistance(miles: number): string {
  return `${miles.toLocaleString("en-US", {
    maximumFractionDigits: 1,
  })} mi`;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  if (hours === 0) {
    return `${remaining} min`;
  }

  return remaining === 0
    ? `${hours}h`
    : `${hours}h ${remaining}m`;
}

export function formatETA(timestamp: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(timestamp));
}

export function riskLabel(level: RiskLevel): string {
  const labels: Record<RiskLevel, string> = {
    low: "Low",
    moderate: "Moderate",
    high: "High",
    severe: "Severe",
    no_travel: "No Travel",
    unknown: "Unavailable",
  };

  return labels[level] ?? "Unavailable";
}

export function formatWeather(
  value: number | null | undefined,
  unit: string,
  precision = 1,
): string {
  if (value === null || value === undefined) {
    return "--";
  }

  return `${value.toFixed(precision)} ${unit}`;
}
