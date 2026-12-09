import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Brand } from "./ui/Brand";
import { driverRequest, type Driver } from "../services/driverAccounts";
import "../pages/LegalPage.css";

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

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await driverRequest("accounts/logout", {});
      client.clear();
      client.setQueryData(["driver-session"], { user: null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign out.");
    } finally {
      setBusy(false);
    }
  }

  if (session.data?.user) return (
    <>
      <header className="driver-session-bar">
        <span>Signed in as {session.data.user.name}</span>
        <button className="vault-button" disabled={busy} onClick={() => void signOut()}>Sign out</button>
        {error && <p role="alert">{error}</p>}
      </header>
      {children}
    </>
  );

  return (
    <main className="legal-page">
      <article className="legal-card driver-auth-card">
        <Brand />
        <h1>{register ? "Your journey starts here." : "Welcome back."}</h1>
        <p className="legal-draft">Driver account preview · Email registration. Google, Facebook and WhatsApp are not connected yet.</p>
        {session.isPending ? <p>Connecting to GOtru...</p> : session.isError ? (
          <><p role="alert">{session.error.message}</p><button className="vault-button" onClick={() => void session.refetch()}>Retry</button></>
        ) : (
          <form className="driver-auth-form" onSubmit={(event) => void submit(event)}>
            {register && <label>Full name<input required maxLength={150} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></label>}
            <label>Email<input type="email" required maxLength={150} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>Password<input type="password" required minLength={register ? 8 : 1} maxLength={128} autoComplete={register ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            {register && <label className="driver-ack"><input type="checkbox" required checked={ack} onChange={(event) => setAck(event.target.checked)} /> I understand this is a development preview and have read the draft legal documents.</label>}
            {error && <p className="vault-error" role="alert">{error}</p>}
            <button className="vault-button vault-primary" disabled={busy} type="submit">{busy ? "Please wait..." : register ? "Create account" : "Sign in"}</button>
            <button className="vault-button" type="button" disabled={busy} onClick={() => {setRegister(!register); setError(""); setPassword("");}}>{register ? "Already registered? Sign in" : "Create an account"}</button>
          </form>
        )}
        <nav className="legal-links" aria-label="Legal information"><a href="#terms">Terms of Service</a><a href="#privacy">Privacy Policy</a></nav>
      </article>
    </main>
  );
}
