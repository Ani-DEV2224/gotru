import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, LogOut } from "lucide-react";

import { Brand } from "../components/ui/Brand";
import { JourneyDetails } from "../components/journeys/JourneyVault";
import { getSharedJourney } from "../services/journeys";

export function SharedJourneyPage({
  token,
}: {
  token: string;
}) {
  const client = useQueryClient();
  const journey = useQuery({
    queryKey: ["shared-journey", token],
    queryFn: () => getSharedJourney(token),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 30000,
  });

  async function stopViewing() {
    await client.cancelQueries({ queryKey: ["shared-journey", token] });
    client.removeQueries({ queryKey: ["shared-journey", token] });
    sessionStorage.setItem("gotru-intro-seen", "true");
    window.location.replace(window.location.origin + "/?register=1");
  }

  return (
    <main className="vault-shared-page">
      <article className="vault-shared-card">
        <Brand />

        <div className="vault-read-only">
          <LockKeyhole size={17} />
          Read-only journey
        </div>

        {journey.isPending && (
          <p>Retrieving shared journey...</p>
        )}

        {journey.isError && (
          <>
            <h1>Journey unavailable</h1>

            <p className="vault-muted">
              This link may be invalid, expired, revoked,
              or temporarily unavailable.
            </p>
          </>
        )}

        {journey.isSuccess && (
          <>
            <h1>
              {journey.data.origin} &rarr; {journey.data.destination}
            </h1>

            <p className="vault-current" role="status">Status: {({ draft: "Planned", active: "In progress", paused: "Paused", completed: "Completed", cancelled: "Cancelled" })[journey.data.status ?? "draft"]}</p>
            <JourneyDetails journey={journey.data} />

            <p className="vault-muted">
              This is a saved journey plan, not a live tracking
              location or current weather assessment.
              You cannot modify the original record.
            </p>
          </>
        )}

        <div className="vault-actions">
          <button type="button" className="vault-button vault-primary" onClick={() => void stopViewing()}>
            <LogOut size={16} /> Stop seeing this journey
          </button>
        </div>
      </article>
    </main>
  );
}
