import { getNeonAuth, neonHeaders, NEON_AUTH } from "./neonAuth";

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
  if (NEON_AUTH && path === "accounts/logout") {
    const auth = await getNeonAuth();
    const result = await auth.signOut();
    if (result.error) throw new Error(result.error.message || "Sign out failed.");
  }
  if (NEON_AUTH && path === "accounts/session") {
    const auth = await getNeonAuth();
    const session = await auth.getSession();
    if (session.error) throw new Error(session.error.message || "Unable to restore account.");
    if (session.data?.user) {
      const headers = await neonHeaders();
      const response = await fetch("/api/v1/accounts/session/", { headers, cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error(`Driver session verification failed (${response.status}).`);
      const data = await response.json();
      if (!data.user) throw new Error("Driver identity was not verified.");
      return { user: { ...data.user, name: data.user.name || session.data.user.name, email: data.user.email || session.data.user.email } } as T;
    }
  }
  const response = await fetch("/api/v1/" + path + "/", {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { Accept: "application/json", ...(path === "accounts/profile" ? await neonHeaders() : {}), ...(body === undefined ? {} : {
      "Content-Type": "application/json", ...csrfHeaders(),
    }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.detail || "Account request failed. Check the backend connection.");
  return data as T;
}
