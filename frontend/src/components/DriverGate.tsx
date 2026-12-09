import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Brand } from "./ui/Brand";
import { driverRequest, type Driver } from "../services/driverAccounts";
import "../pages/LegalPage.css";
import "./DriverGate.css";
import { getNeonAuth, NEON_AUTH } from "../services/neonAuth";

export function DriverGate({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const session = useQuery({
    queryKey: ["driver-session"],
    queryFn: () => driverRequest<{ user: Driver | null }>("accounts/session"),
    retry: false,
    staleTime: 60_000,
  });
  const [register, setRegister] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function googleSignIn() {
    if (busy) return;
    if (register && !ack) {
      setError("Please acknowledge the development preview before continuing.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const auth = await getNeonAuth();
      const result = await auth.signIn.social({
        provider: "google",
        callbackURL: window.location.origin + "/",
      });
      if (result.error) throw new Error(result.error.message || "Google sign-in failed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const result = await driverRequest<{ user: Driver }>(
        register ? "accounts/register" : "accounts/login",
        register ? { name, email, password, preview_acknowledged: ack } : { email, password },
      );
      client.removeQueries({ queryKey: ["journey-vault"] });
      client.setQueryData(["driver-session"], result);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  if (session.data?.user) return <>{children}</>;

  return (
    <main className="driver-auth-page">
      <aside className="driver-auth-intro"><Brand /><p className="section-eyebrow">WEATHER-AWARE ROUTING</p><h2>Smarter routes.<br />Safer journeys.</h2><p>Plan around the weather, compare truck routes and manage your journeys in one place.</p><div className="driver-auth-feature">Route intelligence <span>•</span> 48-hour forecasts <span>•</span> Journey Vault</div></aside>
      <article className="legal-card driver-auth-card">
        <div className="driver-auth-mobile-brand"><Brand /></div>
        <p className="section-eyebrow">DRIVER ACCOUNT</p>
        <h1>{register ? "Your journey starts here." : "Welcome back."}</h1>
        <p className="driver-auth-subtitle">{register ? "Create your driver account to get started." : "Sign in to continue your journey."}</p>
        {session.isPending ? <p>Connecting to GOtru...</p> : session.isError ? (
          <><p role="alert">{session.error.message}</p><button className="vault-button" onClick={() => void session.refetch()}>Retry</button></>
        ) : (
          <form className="driver-auth-form" onSubmit={(event) => void submit(event)}>
            {register && <label className="driver-ack"><input type="checkbox" required checked={ack} onChange={(event) => { setAck(event.target.checked); setError(""); }} /> I acknowledge this development preview and the draft legal documents.</label>}
            {register && NEON_AUTH && <p className="driver-auth-subtitle" style={{ fontSize: 12 }}>Please tick the checkbox above before continuing with Google or email.</p>}
            {error && <p className="vault-error" role="alert">{error}</p>}
            {NEON_AUTH && <>
              <button className="driver-google-button" type="button" disabled={busy} onClick={() => void googleSignIn()}>
                <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
                  <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.2H24v8h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.6c3.9-3.6 6.1-8.8 6.1-15.2z"/>
                  <path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9l-6.6-5.2c-1.8 1.2-4.2 1.9-7 1.9-5.3 0-9.9-3.6-11.5-8.4H5.7v5.3A20 20 0 0 0 24 44z"/>
                  <path fill="#FBBC05" d="M12.5 27.4a12 12 0 0 1 0-6.8v-5.3H5.7a20 20 0 0 0 0 17.4z"/>
                  <path fill="#EA4335" d="M24 12.2c3 0 5.7 1 7.8 3l5.9-5.9A19 19 0 0 0 24 4 20 20 0 0 0 5.7 15.3l6.8 5.3c1.6-4.8 6.2-8.4 11.5-8.4z"/>
                </svg>
                {busy ? "Connecting…" : "Continue with Google"}
              </button>
              <div className="driver-auth-divider">or continue with email</div>
            </>}
            {register && <label>Full name<input required maxLength={150} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></label>}
            <label>Email<input type="email" required maxLength={150} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>Password<input type="password" required minLength={register ? 8 : 1} maxLength={128} autoComplete={register ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            
            <button className="vault-button vault-primary" disabled={busy} type="submit">{busy ? "Please wait..." : register ? "Create account" : "Sign in"}</button>
            <button className="driver-auth-switch" type="button" disabled={busy} onClick={() => {setRegister(!register); setError(""); setPassword("");}}>{register ? "Already registered? Sign in" : "Create an account"}</button>
          </form>
        )}
        <nav className="legal-links" aria-label="Legal information"><a href="#terms">Terms of Service</a><a href="#privacy">Privacy Policy</a></nav>
      </article>
    </main>
  );
}
