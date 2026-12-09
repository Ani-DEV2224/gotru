import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { driverRequest, type Driver } from "../services/driverAccounts";
import { driverInitials } from "../utils/driverIdentity";
import { listJourneys } from "../services/journeys";
import "./DriverProfile.css";

export function DriverProfile({ driver }: { driver: Driver }) {
  const client = useQueryClient();
  const [name, setName] = useState(driver.name);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const history = useQuery({ queryKey: ["journey-vault"], queryFn: listJourneys, retry: false });
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await driverRequest<{ user: Driver }>("accounts/profile", { name });
      client.setQueryData(["driver-session"], result);
      setMessage("Profile updated.");
    } catch (err) { setError(err instanceof Error ? err.message : "Update failed."); }
    finally { setBusy(false); }
  }
  async function signOut() {
    setBusy(true); setError("");
    try {
      await driverRequest("accounts/logout", {});
      await client.cancelQueries();
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== "driver-session" });
      client.setQueryData(["driver-session"], { user: null });
    } catch (err) { setError(err instanceof Error ? err.message : "Sign out failed."); }
    finally { setBusy(false); }
  }
  return <section className="driver-profile">
    <header><p className="section-eyebrow">DRIVER ACCOUNT</p><h1>My profile</h1><p>Manage your identity and journey preferences.</p></header>
    <div className="profile-hero dashboard-panel">
      <span className="driver-avatar profile-avatar">{driverInitials(driver.name, driver.email)}</span>
      <div><p className="section-eyebrow">GOtru driver</p><h2>{driver.name}</h2><p>{driver.email}</p></div>
    </div>
    <div className="profile-metrics">
      {[["Saved plans", history.data?.length], ["Completed", history.data?.filter(j => j.status === "completed").length], ["Cancelled", history.data?.filter(j => j.status === "cancelled").length]].map(([label, value]) => <div className="dashboard-panel" key={label}><small>{label}</small><strong>{value ?? "—"}</strong></div>)}
    </div>
    <div className="profile-grid">
      <form className="dashboard-panel profile-card driver-auth-form" onSubmit={event => void save(event)}>
        <h2>Personal information</h2>
        <label>Full name<input required maxLength={150} value={name} onChange={event => setName(event.target.value)} autoComplete="name" /></label>
        <label>Email address<input value={driver.email} readOnly /></label>
        <button className="vault-button vault-primary" disabled={busy}>Save changes</button>
        {message && <p role="status">{message}</p>}
      </form>
      <section className="dashboard-panel profile-card">
        <h2>Account & privacy</h2>
        <p>Your saved journeys belong to your driver account.</p>
        <a href="#terms">Terms of Service</a><a href="#privacy">Privacy Policy</a>
        <button className="vault-button vault-danger" disabled={busy} onClick={() => void signOut()}>Sign out</button>
        {error && <p role="alert" className="vault-error">{error}</p>}
      </section>
    </div>
  </section>;
}
