import { DRIVER_ACCOUNTS, csrfHeaders } from "./driverAccounts";
import { neonHeaders } from "./neonAuth";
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
    `${DRIVER_ACCOUNTS ? "/api/v1" : API_BASE_URL}/weather/heatmap/`,
    {
      method: "POST",
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(DRIVER_ACCOUNTS ? { ...csrfHeaders(), ...await neonHeaders() } : {}),
      },
      body: JSON.stringify(request),
      signal,
    },
  ).catch((error: unknown) => {
    if (signal?.aborted) throw error;
    throw new Error("Unable to reach the GOtru weather API. Check the backend connection and retry.");
  });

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
