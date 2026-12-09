import { DRIVER_ACCOUNTS, csrfHeaders } from "./driverAccounts";
import { neonHeaders } from "./neonAuth";
import type {
  LocationResult,
  TripRequest,
  RouteAnalysisResponse,
} from "../types/routes";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

async function readResponse<T>(
  response: Response,
): Promise<T> {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof data?.detail === "string"
        ? data.detail
        : data && typeof data === "object"
          ? Object.entries(data)
              .map(([key, value]) =>
                `${key}: ${JSON.stringify(value)}`,
              )
              .join("; ")
          : `Request failed (${response.status}).`;

    throw new Error(message);
  }

  if (!data) {
    throw new Error("Invalid server response.");
  }

  return data as T;
}

export async function searchLocations(
  query: string,
  signal?: AbortSignal,
): Promise<LocationResult[]> {
  const params = new URLSearchParams({
    q: query,
    limit: "5",
  });

  const response = await fetch(
    `${DRIVER_ACCOUNTS ? "/api/v1" : API_BASE_URL}/locations/search/?${params}`,
    {
      headers: {
        Accept: "application/json",
        ...(DRIVER_ACCOUNTS ? await neonHeaders() : {}),
      },
      credentials: "same-origin",
      signal,
    },
  );

  const result = await readResponse<{
    results: LocationResult[];
  }>(response);

  return result.results;
}

export async function analyzeTrip(
  request: TripRequest,
  signal?: AbortSignal,
): Promise<RouteAnalysisResponse> {
  const response = await fetch(
    `${DRIVER_ACCOUNTS ? "/api/v1" : API_BASE_URL}/routes/analyze/`,
    {
      method: "POST",
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...csrfHeaders(),
        ...(DRIVER_ACCOUNTS ? await neonHeaders() : {}),
      },
      body: JSON.stringify(request),
      signal,
    },
  );

  return readResponse<RouteAnalysisResponse>(
    response,
  );
}
