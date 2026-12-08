import type { JourneyInput } from "../services/journeys";
import { JourneyVault } from "../components/journeys/JourneyVault";
import { JourneyAlerts } from "../components/weather/JourneyAlerts";
import { MobileHeader } from "../components/layout/MobileHeader";
import { MobileNavigation } from "../components/layout/MobileNavigation";

import { useCallback, useState } from "react";
import { useTripAnalysis } from "../hooks/useTripAnalysis";

import {
  Clock3,
  History,
  MapPin,
  Navigation,
  Route,
  ShieldCheck,
} from "lucide-react";

import { Brand } from "../components/ui/Brand";
import { Header } from "../components/layout/Header";
import { TripPlanner } from "../components/planner/TripPlanner";
import { WeatherMapPanel } from "../components/map/WeatherMapPanel";
import { MetricCard } from "../components/ui/MetricCard";
import { RouteComparison } from "../components/routes/RouteComparison";
import { RecommendationPanel } from "../components/routes/RecommendationPanel";
import { CheckpointTimeline } from "../components/weather/CheckpointTimeline";

import type { TripRequest, RouteCheckpoint } from "../types/routes";

import {
  formatDistance,
  formatDuration,
} from "../utils/formatters";

export function Dashboard() {
  const [selectedRouteId, setSelectedRouteId] =
    useState<string | null>(null);

  const [focusedCheckpoint, setFocusedCheckpoint] =
    useState<RouteCheckpoint | null>(null);

  const [mapRevision, setMapRevision] = useState(0);

  const trip = useTripAnalysis();

  const [vaultOpen, setVaultOpen] = useState(false);



  const handleRouteSelect = useCallback((id: string) => {
    setFocusedCheckpoint(null);
    setSelectedRouteId(id);
  }, []);

  const analysis = trip.analysis;

  function handleTripSubmit(
    request: TripRequest,
    journey: JourneyInput,
  ) {
    setFocusedCheckpoint(null);
    setMapRevision((current) => current + 1);
    setSelectedRouteId(null);
    trip.reset();
    trip.submitTrip(request, journey);
  }

  const routes = analysis?.routes ?? [];

  const recommendedRouteId =
    analysis?.recommendation.recommended_route_id ??
    null;

  const selectedRoute =
    routes.find(
      (route) => route.id === selectedRouteId,
    ) ??
    routes.find(
      (route) => route.id === recommendedRouteId,
    ) ??
    routes[0] ??
    null;

  const summary = selectedRoute?.risk_summary;

  return (
    <main className="dashboard">
      <MobileHeader />
      <MobileNavigation />
      <aside className="navigation-rail">
        <Brand compact />

        <div className="rail-divider" />

        <div
          className="rail-item active"
          title="Journey planner"
          aria-label="Journey planner"
        >
          <Navigation size={21} />
        </div>

        <button
          type="button"
          className="rail-item"
          title="Journey Vault"
          aria-label="Open journey history"
          onClick={() => {
            setVaultOpen(true);
            document.getElementById("journey-vault")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          <History size={21} />
        </button>

        <div className="rail-bottom">
          <ShieldCheck size={20} />
        </div>
      </aside>

      <div className="dashboard-workspace">
        <div className="dashboard-desktop-heading">
          <Header />
        </div>

        <div className="dashboard-mobile-heading">
          <p className="section-eyebrow">
            Route intelligence platform
          </p>
          <h1>Journey Planner</h1>
          <p className="mobile-heading-description">
            Smarter routes. Safer journeys.
          </p>
        </div>

        <JourneyVault
          saveStatus={trip.saveStatus}
          saveError={trip.saveError}
          currentJourneyId={trip.savedJourneyId}
          open={vaultOpen}
          onOpenChange={setVaultOpen}
        />

        <section
          className="metrics-grid"
          aria-label="Journey statistics"
        >
          <MetricCard
            icon={Route}
            label="Route distance"
            value={
              selectedRoute
                ? formatDistance(
                    selectedRoute.distance_miles,
                  )
                : "--"
            }
            description={
              selectedRoute
                ? "Selected route distance"
                : "Awaiting route analysis"
            }
          />

          <MetricCard
            icon={Clock3}
            label="Travel duration"
            value={
              selectedRoute
                ? formatDuration(
                    selectedRoute.duration_seconds,
                  )
                : "--"
            }
            description="Estimated journey time"
            accent="orange"
          />

          <MetricCard
            icon={ShieldCheck}
            label="Weather risk"
            value={
              summary
                ? `${summary.average_risk.toFixed(2)}/5`
                : "--"
            }
            description={
              selectedRoute &&
              !selectedRoute.weather_complete
                ? "Incomplete forecast"
                : "Forecast-based risk score"
            }
            accent={
              !summary
                ? "neutral"
                : selectedRoute?.travel_allowed === false
                  ? "purple"
                  : summary.severe_miles > 0
                    ? "red"
                    : summary.high_miles > 0
                      ? "orange"
                      : summary.moderate_miles > 0
                        ? "yellow"
                        : "green"
            }
          />

          <MetricCard
            icon={MapPin}
            label="Checkpoints"
            value={
              selectedRoute
                ? String(
                    selectedRoute.checkpoints.length,
                  )
                : "--"
            }
            description="Weather sampling locations"
            accent="purple"
          />
        </section>

        <div className="dashboard-grid">
          <div className="planner-column">
            <TripPlanner
              loading={trip.loading || trip.saveStatus === "pending"}
              error={trip.error}
              onSubmit={handleTripSubmit}
            />

            <div id="mobile-route-comparison">
<RouteComparison
              routes={routes}
              selectedRouteId={
                selectedRoute?.id ?? null
              }
              recommendedRouteId={recommendedRouteId}
              onRouteSelect={handleRouteSelect}
            />
</div>
          </div>

          <WeatherMapPanel
            key={mapRevision}
            analysis={analysis}
            selectedRouteId={selectedRoute?.id ?? null}
            focusedCheckpoint={focusedCheckpoint}
            onRouteSelect={handleRouteSelect}
          />

          <div className="intelligence-column">
            <RecommendationPanel
              recommendation={
                analysis?.recommendation ?? null
              }
              routes={routes}
              onSelectRoute={handleRouteSelect}
            />

            <JourneyAlerts
              key={selectedRoute?.id ?? "alerts-empty"}
              route={selectedRoute}
              loadWeight={analysis?.load_weight_lb ?? 0}
              onCheckpointSelect={(checkpoint) => {
                setFocusedCheckpoint(checkpoint);

                if (window.innerWidth <= 720) {
                  document
                    .querySelector<HTMLButtonElement>(
                      ".map-open-overlay"
                    )
                    ?.click();
                }
              }}
            />

            <CheckpointTimeline
              key={selectedRoute?.id ?? "empty"}
              onCheckpointSelect={setFocusedCheckpoint}
              checkpoints={
                selectedRoute?.checkpoints ?? []
              }
            />
          </div>
        </div>

        <footer className="dashboard-footer">
          <span>
            GOtru | Smarter routes. Safer journeys.
          </span>

          <span>
            Forecast-based guidance is not a
            guarantee of road safety.
          </span>
        </footer>
      </div>
    </main>
  );
}





