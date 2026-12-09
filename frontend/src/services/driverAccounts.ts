export const DRIVER_ACCOUNTS = import.meta.env.VITE_DRIVER_ACCOUNTS === "true";

export interface Driver {
  id: number;
  name: string;
  email: string;
}

export function csrfHeaders(): Record<string, string> {
  if (!DRIVER_ACCOUNTS || typeof document === "undefined") return {};
  const cookie = document.cookie.split("; ").find((item) => item.startsWith("csrftoken="));
  return cookie ? { "X-CSRFToken": decodeURIComponent(cookie.slice(10)) } : {};
}

export async function driverRequest<T>(path: string, body?: object): Promise<T> {
  const response = await fetch("/api/v1/" + path + "/", {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json", ...(body === undefined ? {} : {
      "Content-Type": "application/json", ...csrfHeaders(),
    }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.detail || "Account request failed. Check the backend connection.");
  return data as T;
}
