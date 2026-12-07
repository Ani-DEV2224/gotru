import type {
  HeatmapRequest,
  HeatmapResponse,
} from "../types/weather";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

export async function getWeatherHeatmap(
  request: HeatmapRequest,
  signal?: AbortSignal,
): Promise<HeatmapResponse> {
  const response = await fetch(
    `${API_BASE_URL}/weather/heatmap/`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
      signal,
    },
  );

  if (!response.ok) {
    const body = await response.json().catch(() => null);

    throw new Error(
      typeof body?.detail === "string"
        ? body.detail
        : `Weather request failed (${response.status}).`,
    );
  }

  const data: HeatmapResponse = await response.json();

  if (
    !Array.isArray(data.frames) ||
    data.frames.length !== 49
  ) {
    throw new Error("Incomplete forecast response.");
  }

  return data;
}
