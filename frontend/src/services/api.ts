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

  const response = await fetch(
    `${API_BASE_URL}/${normalizedEndpoint}`,
    {
      ...options,
      headers,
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

export function getHealth(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("health/", {
    method: "GET",
    signal,
  });
}
