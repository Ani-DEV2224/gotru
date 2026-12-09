import { DRIVER_ACCOUNTS, csrfHeaders } from "./driverAccounts";
import { neonHeaders } from "./neonAuth";

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");

export interface JourneyInput {
  origin: string;
  destination: string;
  destination_latitude?: number | null;
  destination_longitude?: number | null;
  departure_time: string;
  load_weight_lb: number;
  checkpoint_interval_miles: number;
  notes: string;
}

export interface JourneyPlan extends JourneyInput {
  id: string;
  created_at: string;
  status?: "draft" | "active" | "paused" | "completed" | "cancelled";
  started_at?: string | null;
  finished_at?: string | null;
  sharing_active: boolean;
  share_expires_at: string | null;
}

export interface SharedJourney extends JourneyInput {
  status?: JourneyPlan["status"];
  started_at?: string | null;
  finished_at?: string | null;
  created_at: string;
}

export interface ShareResult {
  token: string;
  expires_at: string;
}

export function getOwnerToken(): string {
  const key = "gotru-journey-owner-v1";
  const existing = localStorage.getItem(key);

  if (existing && /^[a-f0-9]{64}$/.test(existing)) {
    return existing;
  }

  const token = Array.from(
    crypto.getRandomValues(new Uint8Array(32)),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");

  localStorage.setItem(key, token);

  return token;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  sharedToken?: string,
): Promise<T> {
  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  if (sharedToken !== undefined) {
    headers.set("X-Journey-Share", sharedToken);
  } else if (!DRIVER_ACCOUNTS) {
    headers.set("X-Journey-Owner", getOwnerToken());
  }

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  const path = endpoint.replace(/^\/+|\/+$/g, "");

  // Vercel uses slashless rewrites; Django local URLs use slashes.
  const suffix = API_BASE.startsWith("/") ? "" : "/";

  if (DRIVER_ACCOUNTS && sharedToken === undefined) {
    for (const [key, value] of Object.entries({ ...csrfHeaders(), ...await neonHeaders() })) headers.set(key, value);
  }

  const response = await fetch(
    DRIVER_ACCOUNTS ? `/api/v1/${path}/` : `${API_BASE}/${path}${suffix}`,
    {
      ...options,
      credentials: "same-origin",
      headers,
      cache: "no-store",
    },
  );

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok || !data) {
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : response.status === 403 ? "Sharing or journey access was denied. Refresh GOtru and sign in again." : response.status === 404 ? "Journey not found. Refresh your journey history." : `Journey request failed (${response.status}).`,
    );
  }

  return data as T;
}

export async function listJourneys() {
  const data = await request<{ results: JourneyPlan[] }>(
    "journeys",
  );

  return data.results;
}

export function saveJourney(input: JourneyInput) {
  return request<JourneyPlan>("journeys", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function deleteJourney(id: string) {
  return request<void>(`journeys/${id}`, {
    method: "DELETE",
  });
}

export function createShare(id: string) {
  return request<ShareResult>(`journeys/${id}/share`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function revokeShare(id: string) {
  return request<void>(`journeys/${id}/share`, {
    method: "DELETE",
  });
}

export function getSharedJourney(token: string) {
  return request<SharedJourney>(
    "shared-journey",
    {},
    token,
  );
}

export function transitionJourney(id: string, operation: "start" | "pause" | "resume" | "complete" | "cancel", arrival?: { latitude: number; longitude: number; accuracy: number }) {
  return request<JourneyPlan>(`journeys/${id}/transition`, {
    method: "POST", body: JSON.stringify({ operation, ...arrival }),
  });
}
