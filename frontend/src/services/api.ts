import { DRIVER_ACCOUNTS, csrfHeaders } from "./driverAccounts";
import { neonHeaders } from "./neonAuth";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const normalizedEndpoint = endpoint.replace(/^\/+/, "");

  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (DRIVER_ACCOUNTS && normalizedEndpoint !== "health/") {
    for (const [key, value] of Object.entries({ ...csrfHeaders(), ...await neonHeaders() })) headers.set(key, value);
  }
  const response = await fetch(
    DRIVER_ACCOUNTS ? `/api/v1/${normalizedEndpoint.replace(/\/+$/, "")}/` : `${API_BASE_URL}/${normalizedEndpoint}`,
    {
      ...options,
      headers,
      credentials: "same-origin",
    },
  );

  if (!response.ok) {
    throw new ApiError(
      `API request failed with status ${response.status}`,
      response.status,
    );
  }

  return response.json() as Promise<T>;
}

export interface HealthResponse {
  status: "ok";
  service: string;
  version: string;
}

export const HEALTH_TIMEOUT_MS = 5000;

export async function getHealth(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });

  const timeout = setTimeout(() => {
    controller.abort(new DOMException("API connection timed out.", "TimeoutError"));
  }, HEALTH_TIMEOUT_MS);

  try {
    const result = await apiRequest<HealthResponse>("health/", {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });
    if (result.status !== "ok") {
      throw new ApiError("Invalid API health response.", 502);
    }
    return result;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
