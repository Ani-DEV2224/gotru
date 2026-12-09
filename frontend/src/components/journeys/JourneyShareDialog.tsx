import { useEffect, useRef, useState } from "react";
import {
  Copy,
  LockKeyhole,
  Share2,
  X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import { createShare } from "../../services/journeys";
import type { ShareResult } from "../../services/journeys";

interface Props {
  journeyId: string;
  onClose: () => void;
}

export function JourneyShareDialog({
  journeyId,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const queryClient = useQueryClient();

  const [result, setResult] = useState<ShareResult | null>(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const element = dialog.current;

    element?.showModal();

    return () => {
      if (element?.open) element.close();
    };
  }, []);

  async function generateLink() {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const data = await createShare(journeyId);
      setResult(data);

      void queryClient.invalidateQueries({
        queryKey: ["journey-vault"],
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Sharing failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  const publicOrigin = (import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin).replace(/\/+$/, "");
  const url = result
    ? `${publicOrigin}/#journey=${result.token}`
    : "";

  const text = encodeURIComponent(
    `View my GOtru journey: ${url}`,
  );

  const number = phone.replace(/[\s()-]/g, "");
  const validPhone = /^\+[1-9]\d{7,14}$/.test(number);

  const smsSeparator =
    /iPhone|iPad|iPod/i.test(navigator.userAgent)
      ? "&"
      : "?";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Journey link copied.");
    } catch {
      setMessage("Select and copy the link manually.");
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({
        title: "GOtru Journey",
        text: "View my read-only journey.",
        url,
      });
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setError("Device sharing is unavailable.");
      }
    }
  }

  return (
    <dialog
      ref={dialog}
      className="vault-share-dialog"
      aria-label="Share journey"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="vault-dialog-header">
        <h2><Share2 size={21} /> Share Journey</h2>

        <button
          type="button"
          className="vault-button"
          disabled={busy}
          aria-label="Close sharing dialog"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <div className="vault-read-only">
        <LockKeyhole size={17} />
        Read-only access
      </div>

      <p className="vault-muted">
        Anyone with the active link can view your journey details and status, but cannot modify or delete your record.
      </p>

      {/localhost|127\\.0\\.0\\.1/.test(publicOrigin) && <p className="vault-muted">This development link only works on your own device. Set VITE_PUBLIC_APP_URL to the deployed GOtru website to share externally.</p>}
      {!result ? (
        <>
          <p className="vault-muted">
            Your link expires after seven days. Generating a new
            link invalidates any previous link for this journey.
          </p>

          <button
            type="button"
            className="vault-button vault-primary"
            disabled={busy}
            onClick={() => void generateLink()}
          >
            {busy ? "Generating..." : "Generate sharing link"}
          </button>
        </>
      ) : (
        <>
          <input
            aria-label="Journey sharing link"
            value={url}
            readOnly
            onFocus={(event) => event.target.select()}
          />

          <p className="vault-muted">
            Expires {new Date(result.expires_at).toLocaleString()}
          </p>

          <div className="vault-sharing-grid">
            <button
              type="button"
              className="vault-button"
              onClick={() => void copyLink()}
            >
              <Copy size={16} /> Copy link
            </button>

            <a
              className="vault-button vault-facebook"
              target="_blank"
              rel="noopener noreferrer"
              href={
                "https://www.facebook.com/sharer/sharer.php?u=" +
                encodeURIComponent(url)
              }
            >
              Facebook
            </a>

            <a
              className="vault-button vault-whatsapp"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://wa.me/?text=${text}`}
            >
              WhatsApp
            </a>

            <a
              className="vault-button"
              href={`mailto:?subject=GOtru%20Journey&body=${text}`}
            >
              Email
            </a>

            {typeof navigator.share === "function" && (
              <button
                type="button"
                className="vault-button"
                onClick={() => void nativeShare()}
              >
                More options
              </button>
            )}
          </div>

          <label>
            Share to a phone number
            <input
              type="tel"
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
              <a
                className="vault-button"
                href={`sms:${number}${smsSeparator}body=${text}`}
              >
                Send SMS
              </a>

              <a
                className="vault-button vault-whatsapp"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://wa.me/${number.slice(1)}?text=${text}`}
              >
                Send WhatsApp
              </a>
            </div>
          )}
        </>
      )}

      {message && (
        <p className="vault-success" role="status">{message}</p>
      )}

      {error && (
        <p className="vault-error" role="alert">{error}</p>
      )}
    </dialog>
  );
}
