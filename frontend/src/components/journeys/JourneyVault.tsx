import { useState } from "react";
import {
  History,
  LockKeyhole,
  Share2,
  Trash2,
  ArrowRight,
} from "lucide-react";

import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  listJourneys,
  deleteJourney,
  revokeShare,
} from "../../services/journeys";

import { DRIVER_ACCOUNTS } from "../../services/driverAccounts";
import type { SharedJourney } from "../../services/journeys";

import "./JourneyVault.css";

interface Props {
  currentJourneyId: string | null;
  onShare: (id: string) => void;
  onDeleted: (id: string) => void;
}

export function JourneyDetails({
  journey,
}: {
  journey: SharedJourney;
}) {
  return (
    <div className="vault-details">
      <div>
        <small>Origin</small>
        <strong>{journey.origin}</strong>
      </div>

      <div>
        <small>Destination</small>
        <strong>{journey.destination}</strong>
      </div>

      <div>
        <small>Departure</small>
        <strong>
          {new Date(journey.departure_time).toLocaleString()}
        </strong>
      </div>

      <div>
        <small>Cargo weight</small>
        <strong>
          {journey.load_weight_lb.toLocaleString()} lb
        </strong>
      </div>

      <div>
        <small>Checkpoint interval</small>
        <strong>
          {journey.checkpoint_interval_miles} miles
        </strong>
      </div>

      <div>
        <small>Saved on</small>
        <strong>
          {new Date(journey.created_at).toLocaleString()}
        </strong>
      </div>

      {journey.notes && (
        <div className="vault-notes">
          <small>Journey notes</small>
          <p>{journey.notes}</p>
        </div>
      )}
    </div>
  );
}

export function JourneyVault({
  currentJourneyId,
  onShare,
  onDeleted,
}: Props) {
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const history = useQuery({
    queryKey: ["journey-vault"],
    queryFn: listJourneys,
    retry: false,
  });

  async function perform(action: () => Promise<void>) {
    if (busy) return;

    setBusy(true);
    setMessage("");
    setError("");

    try {
      await action();

      await queryClient.invalidateQueries({
        queryKey: ["journey-vault"],
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Request failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  function removeJourney(id: string) {
    if (!window.confirm("Permanently delete this journey?")) {
      return;
    }

    void perform(async () => {
      await deleteJourney(id);
      onDeleted(id);
      setMessage("Journey deleted.");
    });
  }

  function revokeJourney(id: string) {
    void perform(async () => {
      await revokeShare(id);
      setMessage("Sharing access revoked.");
    });
  }

  return (
    <section className="vault-section vault-workspace">
      <header className="vault-page-heading">
        <p className="section-eyebrow">
          JOURNEY MANAGEMENT
        </p>

        <h1><History size={30} /> Journey History</h1>

        <p>
          View and share your automatically saved journey plans.
        </p>
      </header>

      <div className="vault-statistics">
        <div className="dashboard-panel">
          <small>Saved journeys</small>
          <strong>{history.data?.length ?? "--"}</strong>
        </div>

        <div className="dashboard-panel">
          <small>Active shared journeys</small>
          <strong>
            {history.data?.filter(
              (item) => item.sharing_active,
            ).length ?? "--"}
          </strong>
        </div>
      </div>

      {history.isPending && <p>Loading journey history...</p>}

      {history.isError && (
        <div className="dashboard-panel">
          <p className="vault-error" role="alert">
            {history.error.message}
          </p>

          <button
            type="button"
            className="vault-button"
            onClick={() => void history.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {message && (
        <p className="vault-success" role="status">{message}</p>
      )}

      {error && (
        <p className="vault-error" role="alert">{error}</p>
      )}

      {history.data?.length === 0 && (
        <div className="dashboard-panel vault-empty">
          <History size={42} />
          <h2>No journeys yet</h2>
          <p>
            Your analyzed journeys will automatically appear here.
          </p>
        </div>
      )}

      <div className="vault-history">
        {history.data?.map((journey) => (
          <article
            className="vault-record"
            key={journey.id}
          >
            <p className="vault-muted">
              {new Date(journey.created_at).toLocaleString()}
            </p>

            <h3 className="vault-route-title">
              {journey.origin}
              <ArrowRight size={17} />
              {journey.destination}
            </h3>

            {DRIVER_ACCOUNTS && <p className="vault-current">Status: {({ draft: "Planned", active: "In progress", paused: "Paused", completed: "Completed", cancelled: "Cancelled" })[journey.status ?? "draft"]}</p>}
            {journey.finished_at && <p className="vault-muted">Ended: {new Date(journey.finished_at).toLocaleString()}</p>}
            {journey.id === currentJourneyId && (
              <p className="vault-current">Current journey</p>
            )}

            <p className="vault-muted">
              {journey.sharing_active
                ? "Sharing enabled"
                : "Private journey"}
            </p>

            <details>
              <summary>View journey details</summary>
              <JourneyDetails journey={journey} />
            </details>

            <div className="vault-actions">
              <button
                type="button"
                className="vault-button"
                disabled={busy}
                onClick={() => onShare(journey.id)}
              >
                <Share2 size={16} /> Share
              </button>

              {journey.sharing_active && (
                <button
                  type="button"
                  className="vault-button"
                  disabled={busy}
                  onClick={() => revokeJourney(journey.id)}
                >
                  <LockKeyhole size={16} /> Revoke
                </button>
              )}

              <button
                type="button"
                className="vault-button vault-danger"
                disabled={busy || journey.status === "active" || journey.status === "paused" || (DRIVER_ACCOUNTS && journey.status === "cancelled")}
                onClick={() => removeJourney(journey.id)}
              >
                <Trash2 size={16} /> Delete
              </button>
            </div>
          </article>
        ))}
      </div>

      <p className="vault-muted">
        {DRIVER_ACCOUNTS ? "Your history is private to your driver account." : "Your history is private to this browser. Clearing site storage may remove your access."} These are saved journey
        plans, not live GPS tracking or historical weather maps.
      </p>
    </section>
  );
}
