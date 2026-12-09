import { useTranslation } from "../utils/language";
import type { NavigationSection } from "../components/layout/MobileNavigation";
import { JourneyAlerts } from "../components/weather/JourneyAlerts";
import { MobileHeader } from "../components/layout/MobileHeader";
import { MobileNavigation } from "../components/layout/MobileNavigation";

import { useCallback, useState } from "react";
import { useTripAnalysis } from "../hooks/useTripAnalysis";

import {
  Clock3,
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
  const t = useTranslation();
  const [selectedRouteId, setSelectedRouteId] =
    useState<string | null>(null);

  const [focusedCheckpoint, setFocusedCheckpoint] =
    useState<RouteCheckpoint | null>(null);

  const [mapRevision, setMapRevision] = useState(0);
  const [routeFocus, setRouteFocus] = useState(0);

  const trip = useTripAnalysis();

  const [navigation, setNavigation] =
    useState<NavigationSection>("plan");

  function navigate(section: NavigationSection) {
    setNavigation(section);

    window.requestAnimationFrame(() => {
      const selectors = {
        map: ".map-panel",
        routes: "#mobile-route-comparison",
        risk: ".intelligence-column",
      };

      if (section === "plan") {
        window.scrollTo({ top: 0, behavior: "auto" });
        return;
      }

      document.querySelector(selectors[section])
        ?.scrollIntoView({
          behavior: window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches ? "instant" : "smooth",
          block: "start",
        });
    });
  }



  const handleRouteSelect = useCallback((id: string) => {
    setFocusedCheckpoint(null);
    setSelectedRouteId(id);
  }, []);

  const analysis = trip.analysis;

  function handleTripSubmit(
    request: TripRequest,
  ) {
    setFocusedCheckpoint(null);
    setMapRevision((current) => current + 1);
    setSelectedRouteId(null);
    trip.reset();
    trip.submitTrip(request);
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
      <MobileNavigation
        active={navigation}
        onNavigate={navigate}
      />
      <aside className="navigation-rail">
        <Brand compact />

        <div className="rail-divider" />

        <button
          type="button"
          className={
            "rail-item vault-rail-item " +
            (navigation === "plan" ? "active" : "")
          }
          aria-label={t("Journey planner")}
          aria-pressed={navigation === "plan"}
          title={t("Journey planner")}
          onClick={() => navigate("plan")}
        >
          <Navigation size={22} strokeWidth={1.8} />
          <span>{t("Plan")}</span>
        </button>

        <div className="rail-bottom">
          <ShieldCheck size={20} />
        </div>
      </aside>

      <div className="dashboard-workspace">
        <div
          className="planner-workspace"
        >
        <div className="dashboard-desktop-heading">
          <Header />
        </div>

        <div className="dashboard-mobile-heading">
          <p className="section-eyebrow">
            {t("Route intelligence platform")}
          </p>
          <h1>{t("Journey Planner")}</h1>
          <p className="mobile-heading-description">
            {t("Smarter routes. Safer journeys.")}
          </p>
        </div>

        <section
          className="metrics-grid"
          aria-label="Journey statistics"
        >
          <MetricCard
            icon={Route}
            label={t("Route distance")}
            value={
              selectedRoute
                ? formatDistance(
                    selectedRoute.distance_miles,
                  )
                : "--"
            }
            description={
              selectedRoute
                ? t("Selected route distance")
                : t("Awaiting route analysis")
            }
          />

          <MetricCard
            icon={Clock3}
            label={t("Travel duration")}
            value={
              selectedRoute
                ? formatDuration(
                    selectedRoute.duration_seconds,
                  )
                : "--"
            }
            description={t("Estimated journey time")}
            accent="orange"
          />

          <MetricCard
            icon={ShieldCheck}
            label={t("Weather risk")}
            value={
              summary
                ? `${summary.average_risk.toFixed(2)}/5`
                : "--"
            }
            description={
              selectedRoute &&
              !selectedRoute.weather_complete
                ? t("Incomplete forecast")
                : t("Forecast-based risk score")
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
            label={t("Checkpoints")}
            value={
              selectedRoute
                ? String(
                    selectedRoute.checkpoints.length,
                  )
                : "--"
            }
            description={t("Weather sampling locations")}
            accent="purple"
          />
        </section>

        <div className="dashboard-grid">
          <div className="planner-column">
            <TripPlanner
              loading={trip.loading}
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
            routeFocus={routeFocus}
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
              onSelectRoute={(id) => { handleRouteSelect(id); setRouteFocus(value => value + 1); navigate("map"); }}
            />

            <JourneyAlerts
              key={selectedRoute?.id ?? "alerts-empty"}
              route={selectedRoute}
              loadWeight={analysis?.load_weight_lb ?? 0}
              onCheckpointSelect={(checkpoint) => {
                setFocusedCheckpoint({ ...checkpoint });
                navigate("map");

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

        </div>

        <footer className="dashboard-footer">
          <span>
            GOtru | Smarter routes. Safer journeys.
          </span>

          <span>
            {t("Forecast-based guidance is not a guarantee of road safety.")}
          </span>
        </footer>
      </div>
    </main>
  );
}
