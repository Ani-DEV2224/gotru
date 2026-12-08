import { useState } from "react";

import {
  History,
  LockKeyhole,
  Share2,
  Trash2,
  X,
} from "lucide-react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  listJourneys,
  deleteJourney,
  createShare,
  revokeShare,
} from "../../services/journeys";

import type {
  JourneyPlan,
  SharedJourney,
} from "../../services/journeys";


import "./JourneyVault.css";

interface Props {
  saveStatus: "idle" | "pending" | "success" | "error";
  saveError: string | null;
  currentJourneyId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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
        <strong>{journey.checkpoint_interval_miles} miles</strong>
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
  saveStatus,
  saveError,
  currentJourneyId,
  open,
  onOpenChange,
}: Props) {
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [share, setShare] = useState<{
    id: string;
    url: string;
    expires: string;
  } | null>(null);

  const [phone, setPhone] = useState("");

  const history = useQuery({
    queryKey: ["journey-vault"],
    queryFn: listJourneys,
    enabled: open,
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

  function handleShare(journey: JourneyPlan) {
    if (journey.sharing_active &&
        !window.confirm(
          "Generate a new link? The previous link will stop working.",
        )) {
      return;
    }

    void perform(async () => {
      const result = await createShare(journey.id);

      setShare({
        id: journey.id,
        url: `${window.location.origin}/#journey=${result.token}`,
        expires: result.expires_at,
      });

      setPhone("");
      setMessage("Read-only sharing link created.");
    });
  }

  function handleRevoke(id: string) {
    void perform(async () => {
      await revokeShare(id);

      if (share?.id === id) {
        setShare(null);
      }

      setMessage("Sharing access revoked.");
    });
  }

  function handleDelete(id: string) {
    if (!window.confirm("Permanently delete this saved journey?")) {
      return;
    }

    void perform(async () => {
      await deleteJourney(id);

      if (share?.id === id) {
        setShare(null);
      }

      setMessage("Journey deleted.");
    });
  }

  async function copyLink() {
    if (!share) return;

    try {
      await navigator.clipboard.writeText(share.url);
      setMessage("Link copied.");
    } catch {
      setMessage("Select and copy the link manually.");
    }
  }

  async function nativeShare() {
    if (!share || !navigator.share) return;

    try {
      await navigator.share({
        title: "GOtru Journey Plan",
        text: "View my read-only journey plan.",
        url: share.url,
      });
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setError("Device sharing is unavailable. Copy the link instead.");
      }
    }
  }

  const normalizedPhone = phone.replace(/[\s()-]/g, "");

  const validPhone = /^\+[1-9]\d{7,14}$/.test(normalizedPhone);

  const sharingText = share
    ? encodeURIComponent(`View my GOtru journey plan: ${share.url}`)
    : "";

  const smsSeparator = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    ? "&"
    : "?";

  return (
    <section id="journey-vault" className="vault-section">
      <button
        type="button"
        className="vault-toggle"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        <History size={20} />
        <span>Journey Vault</span>
        {open && <X size={18} />}
      </button>

      {saveStatus === "pending" && (
        <p className="vault-muted" role="status">
          Saving journey automatically...
        </p>
      )}

      {saveStatus === "success" && (
        <p className="vault-success" role="status">
          Journey saved automatically.
        </p>
      )}

      {saveStatus === "error" && (
        <p className="vault-error" role="alert">
          Route analysis succeeded, but saving failed: {saveError}
        </p>
      )}

      {open && (
        <div className="dashboard-panel vault-panel">
          <div className="vault-heading">
            <h2>Your journey history</h2>
            <p>
              Save and share your journey plans.
              Records are private until you create a link.
            </p>
          </div>

          <p className="vault-muted">
            Your successfully analyzed journey plans appear here
            automatically. Open a record to view its details or
            generate a read-only sharing link.
          </p>

          {message && <p className="vault-success" role="status">{message}</p>}
          {error && <p className="vault-error" role="alert">{error}</p>}

          {history.isPending && <p>Loading journey history...</p>}

          {history.isError && (
            <p className="vault-error" role="alert">
              {history.error.message}
            </p>
          )}

          {history.data?.length === 0 && (
            <p className="vault-muted">No journeys saved yet.</p>
          )}

          <div className="vault-history">
            {history.data?.map((journey) => (
              <article className="vault-record" key={journey.id}>
                <h3>{journey.origin} &rarr; {journey.destination}</h3>

                {journey.id === currentJourneyId && (
                  <p className="vault-current">
                    Current journey
                  </p>
                )}

                <p className="vault-muted">
                  {journey.sharing_active ? "Sharing enabled" : "Private journey"}
                </p>

                <details>
                  <summary>View journey details</summary>
                  <JourneyDetails journey={journey} />
                </details>

                <div className="vault-actions">
                  <button type="button" className="vault-button"
                    disabled={busy}
                    onClick={() => handleShare(journey)}>
                    <Share2 size={16} /> Share journey
                  </button>

                  {journey.sharing_active && (
                    <button type="button" className="vault-button"
                      disabled={busy}
                      onClick={() => handleRevoke(journey.id)}>
                      <LockKeyhole size={16} /> Revoke
                    </button>
                  )}

                  <button type="button" className="vault-button vault-danger"
                    disabled={busy}
                    onClick={() => handleDelete(journey.id)}>
                    <Trash2 size={16} /> Delete
                  </button>
                </div>

                {share?.id === journey.id && (
                  <div className="vault-share">
                    <h4>Share read-only journey</h4>

                    <p className="vault-muted">
                      Anyone with this active link can see the saved locations,
                      cargo details, departure time and notes.
                    </p>

                    <input
                      aria-label="Shareable journey link"
                      value={share.url}
                      readOnly
                      onFocus={(event) => event.target.select()}
                    />

                    <p className="vault-muted">
                      Expires {new Date(share.expires).toLocaleString()}
                    </p>

                    <div className="vault-actions">
                      <button type="button" className="vault-button"
                        onClick={() => void copyLink()}>
                        Copy link
                      </button>

                      <a className="vault-button vault-facebook"
                        target="_blank" rel="noopener noreferrer"
                        href={
                          "https://www.facebook.com/sharer/sharer.php?u=" +
                          encodeURIComponent(share.url)
                        }>
                        Facebook
                      </a>

                      <a className="vault-button vault-whatsapp"
                        target="_blank" rel="noopener noreferrer"
                        href={`https://wa.me/?text=${sharingText}`}>
                        WhatsApp
                      </a>

                      <a className="vault-button"
                        href={`mailto:?subject=GOtru%20Journey&body=${sharingText}`}>
                        Email
                      </a>

                      {typeof navigator.share === "function" && (
                        <button type="button" className="vault-button"
                          onClick={() => void nativeShare()}>
                          More options
                        </button>
                      )}
                    </div>

                    <label>
                      Share to phone number
                      <input type="tel"
                        placeholder="+234..."
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                      />
                    </label>

                    <p className="vault-muted">
                      Include the international country code.
                    </p>

                    {validPhone && (
                      <div className="vault-actions">
                        <a className="vault-button"
                          href={`sms:${normalizedPhone}${smsSeparator}body=${sharingText}`}>
                          Send SMS
                        </a>

                        <a className="vault-button vault-whatsapp"
                          target="_blank" rel="noopener noreferrer"
                          href={`https://wa.me/${normalizedPhone.slice(1)}?text=${sharingText}`}>
                          Send WhatsApp
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>

          <p className="vault-muted">
            Your private history is linked to this browser.
            Clearing its site storage can remove your access.
          </p>
        </div>
      )}
    </section>
  );
}
