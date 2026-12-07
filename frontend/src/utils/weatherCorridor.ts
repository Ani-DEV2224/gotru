import type {
  AnalyzedRoute,
} from "../types/routes";

import type {
  Coordinate,
} from "../types/weather";

export function createWeatherCorridor(
  routes: AnalyzedRoute[],
  maxPoints = 100,
): Coordinate[] {
  if (
    !Number.isInteger(maxPoints) ||
    maxPoints < 1
  ) {
    return [];
  }

  maxPoints = Math.min(maxPoints, 100);

  const unique = new Map<string, Coordinate>();

  const groups = routes
    .map((route) =>
      route.checkpoints.map((checkpoint) => ({
        latitude: checkpoint.latitude,
        longitude: checkpoint.longitude,
      })),
    )
    .filter((group) => group.length > 0);

  if (!groups.length) {
    return [];
  }

  function add(point: Coordinate) {
    if (unique.size >= maxPoints) {
      return;
    }

    const key =
      `${point.latitude.toFixed(5)},` +
      `${point.longitude.toFixed(5)}`;

    unique.set(key, point);
  }

  // Preserve route endpoints.
  for (const group of groups) {
    add(group[0]);
    add(group[group.length - 1]);
  }

  const totalPoints = groups.reduce(
    (sum, group) => sum + group.length,
    0,
  );

  if (totalPoints <= maxPoints) {
    for (const group of groups) {
      for (const point of group) {
        add(point);
      }
    }

    return Array.from(unique.values());
  }

  // Distribute the remaining samples across routes.
  const samplesPerRoute = Math.max(
    2,
    Math.floor(maxPoints / groups.length),
  );

  for (
    let index = 0;
    index < samplesPerRoute;
    index++
  ) {
    for (const group of groups) {
      const fraction =
        index / (samplesPerRoute - 1);

      const pointIndex = Math.round(
        fraction * (group.length - 1),
      );

      add(group[pointIndex]);
    }
  }

  return Array.from(unique.values());
}
