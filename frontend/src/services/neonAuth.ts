const authUrl = import.meta.env.VITE_NEON_AUTH_URL?.trim();
export const NEON_AUTH = import.meta.env.VITE_DRIVER_ACCOUNTS === "true" &&
  import.meta.env.VITE_NEON_DRIVER_AUTH === "true" && Boolean(authUrl);

async function createDriverAuth(url: string) {
  const [{ createAuthClient }, { BetterAuthReactAdapter }] = await Promise.all([
    import("@neon/auth"),
    import("@neon/auth/react/adapters"),
  ]);
  return createAuthClient(url, { adapter: BetterAuthReactAdapter() });
}

let pending: ReturnType<typeof createDriverAuth> | undefined;

export function getNeonAuth() {
  if (!NEON_AUTH || !authUrl) throw new Error("Neon Auth is not configured.");
  pending ??= createDriverAuth(authUrl);
  return pending;
}

export async function neonHeaders(): Promise<Record<string, string>> {
  if (!NEON_AUTH) return {};
  const auth = await getNeonAuth();
  const session = await auth.getSession();
  if (session.error) throw new Error(session.error.message || "Unable to restore your account.");
  if (!session.data?.user) return {};
  const result = await auth.token();
  if (result.error || !result.data?.token) {
    throw new Error(result.error?.message || "Unable to obtain your authentication token.");
  }
  return { Authorization: `Bearer ${result.data.token}` };
}
