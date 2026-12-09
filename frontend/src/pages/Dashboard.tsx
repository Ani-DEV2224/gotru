import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DriverProfile } from "./DriverProfile";
import { driverInitials } from "../utils/driverIdentity";
import { DRIVER_ACCOUNTS, driverRequest, type Driver } from "../services/driverAccounts";
import { JourneyShareDialog } from "../components/journeys/JourneyShareDialog";
import type { NavigationSection } from "../components/layout/MobileNavigation";
import { listJourneys, transitionJourney, type JourneyInput, type JourneyPlan } from "../services/journeys";
import { JourneyVault } from "../components/journeys/JourneyVault";
import { JourneyAlerts } from "../components/weather/JourneyAlerts";
import { MobileHeader } from "../components/layout/MobileHeader";
import { MobileNavigation } from "../components/layout/MobileNavigation";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTripAnalysis } from "../hooks/useTripAnalysis";

import {
  Clock3,
  History,
  Share2,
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
  const session = useQuery({ queryKey: ["driver-session"], queryFn: () => driverRequest<{ user: Driver | null }>("accounts/session"), enabled: DRIVER_ACCOUNTS, retry: false, staleTime: 60_000 });
  const driver = DRIVER_ACCOUNTS ? session.data?.user : null;
  const initials = driver ? driverInitials(driver.name, driver.email) : undefined;
  const [selectedRouteId, setSelectedRouteId] =
    useState<string | null>(null);

  const [focusedCheckpoint, setFocusedCheckpoint] =
    useState<RouteCheckpoint | null>(null);

  const [mapRevision, setMapRevision] = useState(0);
  const [routeFocus, setRouteFocus] = useState(0);

  const trip = useTripAnalysis();
  const queryClient = useQueryClient();
  const history = useQuery({
    queryKey: ["journey-vault"], queryFn: listJourneys,
    enabled: DRIVER_ACCOUNTS, retry: false,
  });
  const unfinished = history.data?.find(item => item.status === "active" || item.status === "paused");
  const [tripNotice, setTripNotice] = useState("");
  const [transitionBusy, setTransitionBusy] = useState(false);
  const [arrival, setArrival] = useState(false);
  const [locationNotice, setLocationNotice] = useState("");
  const arrivalPending = useRef(false);
  const activeId = unfinished?.status === "active" ? unfinished.id : undefined;
  const destinationLat = unfinished?.destination_latitude;
  const destinationLon = unfinished?.destination_longitude;
  const departureTime = unfinished?.departure_time;
  useEffect(() => {
    if (!activeId || destinationLat == null || destinationLon == null || !departureTime) return;
    if (!navigator.geolocation) return;
    let disposed = false;
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      if (disposed || arrivalPending.current || Date.now() < Date.parse(departureTime) || coords.accuracy > 100) return;
      const rad = Math.PI / 180;
      const a = Math.sin((coords.latitude - destinationLat) * rad / 2) ** 2 + Math.cos(coords.latitude * rad) * Math.cos(destinationLat * rad) * Math.sin((coords.longitude - destinationLon) * rad / 2) ** 2;
      const distance = 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
      setLocationNotice("");
      if (distance + coords.accuracy > 200) return;
      arrivalPending.current = true;
      void transitionJourney(activeId, "complete", { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }).then(updated => {
        queryClient.setQueryData<JourneyPlan[]>(["journey-vault"], old => old?.map(item => item.id === updated.id ? updated : item) ?? [updated]);
        setArrival(true);
        void queryClient.invalidateQueries({ queryKey: ["journey-vault"] });
      }).catch(error => { if (!disposed) setLocationNotice(error instanceof Error ? error.message : "Arrival verification failed."); }).finally(() => { arrivalPending.current = false; });
    }, () => { if (!disposed) setLocationNotice("Enable location access to detect arrival automatically. Your journey will remain active."); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    return () => { disposed = true; navigator.geolocation.clearWatch(watch); };
  }, [activeId, destinationLat, destinationLon, departureTime, queryClient]);

  async function changeTrip(item: JourneyPlan, operation: Parameters<typeof transitionJourney>[1]) {
    if (transitionBusy) return;
    if (operation === "cancel" && !window.confirm("Cancel this journey? It will remain in your journey history.")) return;
    setTransitionBusy(true);
    setTripNotice("");
    try {
      const updated = await transitionJourney(item.id, operation);
      queryClient.setQueryData<JourneyPlan[]>(["journey-vault"], old =>
        old?.map(record => record.id === updated.id ? updated : record) ?? [updated]);
      await queryClient.invalidateQueries({ queryKey: ["journey-vault"] });
    } catch (error) {
      setTripNotice(error instanceof Error ? error.message : "Unable to update journey.");
    } finally {
      setTransitionBusy(false);
    }
  }

  const [navigation, setNavigation] =
    useState<NavigationSection>("plan");

  const [shareJourneyId, setShareJourneyId] =
    useState<string | null>(null);

  const [removedJourneyId, setRemovedJourneyId] =
    useState<string | null>(null);

  const currentJourneyId =
    unfinished?.id ?? (trip.savedJourneyId === removedJourneyId
      ? null
      : trip.savedJourneyId);
  const managedTrip = unfinished ?? history.data?.find(item => item.id === currentJourneyId) ?? history.data?.find(item => item.status === "draft");

  function navigate(section: NavigationSection) {
    setNavigation(section);

    window.requestAnimationFrame(() => {
      const selectors = {
        map: ".map-panel",
        routes: "#mobile-route-comparison",
        risk: ".intelligence-column",
      };

      if (section === "plan" || section === "history" || section === "profile") {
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

  async function handleTripSubmit(
    request: TripRequest,
    journey: JourneyInput,
  ) {
    if (DRIVER_ACCOUNTS) {
      if (transitionBusy) { setTripNotice("A journey update is in progress. Please retry."); return; }
      const latest = await history.refetch();
      if (latest.isError || !latest.data) {
        setTripNotice(`Unable to verify current journey status: ${latest.error?.message ?? "Journey history unavailable"}. Retry after the server issue is resolved.`);
        return;
      }
      const existing = latest.data.find(item => item.status === "active" || item.status === "paused");
      if (existing) {
        setTripNotice(existing.status === "paused" ? "You have a paused journey. Resume and complete it, or cancel it before planning another journey." : "Complete or cancel your current journey before planning another.");
        return;
      }
    }
    setTripNotice("");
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
      <MobileNavigation
        active={navigation}
        initials={initials}
        onNavigate={navigate}
      />
      <aside className="navigation-rail">
        <Brand compact />

        <div className="rail-divider" />

        <button
          type="button"
          className={
            "rail-item vault-rail-item " +
            (navigation !== "history" && navigation !== "profile" ? "active" : "")
          }
          aria-label="Journey planner"
          aria-pressed={navigation !== "history" && navigation !== "profile"}
          title="Journey planner"
          onClick={() => navigate("plan")}
        >
          <Navigation size={22} strokeWidth={1.8} />
          <span>Plan</span>
        </button>

        <button
          type="button"
          className={
            "rail-item vault-rail-item " +
            (navigation === "history" ? "active" : "")
          }
          aria-label="Journey history"
          aria-pressed={navigation === "history"}
          title="Journey History"
          onClick={() => navigate("history")}
        >
          <History size={22} strokeWidth={1.8} />
          <span>History</span>
        </button>

        {driver ? <button type="button" className={`rail-item vault-rail-item profile-rail-button ${navigation === "profile" ? "active" : ""}`} aria-label="Profile" title="My profile" aria-pressed={navigation === "profile"} onClick={() => navigate("profile")}><span className="driver-avatar">{initials}</span><span>Profile</span></button> : <div className="rail-bottom"><ShieldCheck size={20} /></div>}
      </aside>

      <div className="dashboard-workspace">
        <div
          className="planner-workspace"
          hidden={navigation === "history" || navigation === "profile"}
        >
        <div className="dashboard-desktop-heading">
          <Header name={driver?.name} />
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

        {DRIVER_ACCOUNTS && (
          <section className="dashboard-panel" style={{ padding: 16, marginBottom: 16 }} aria-label="Journey controls">
            {history.isError && <p role="alert" className="vault-error">{history.error.message} <button className="vault-button" onClick={() => { setTripNotice(""); void history.refetch(); }}>Retry</button></p>}
            {managedTrip && <>
              <p className="section-eyebrow">CURRENT JOURNEY · {managedTrip.status === "active" ? "IN PROGRESS" : (managedTrip.status ?? "draft").toUpperCase()}</p>
              <h2>{managedTrip.origin} → {managedTrip.destination}</h2>
              {unfinished && <p className="vault-muted">Complete or cancel this trip before planning another. {unfinished.status === "paused" && "Resume the journey when ready."}</p>}
              <div className="vault-actions">
                {managedTrip.status === "active" && <>
                  <button type="button" className="vault-button" disabled={transitionBusy} onClick={() => void changeTrip(managedTrip, "pause")}>Pause Journey</button>
                </>}
                {managedTrip.status === "paused" && <button type="button" className="vault-button vault-primary" disabled={transitionBusy} onClick={() => void changeTrip(managedTrip, "resume")}>Resume Journey</button>}
                {["draft", "active", "paused"].includes(managedTrip.status ?? "draft") && <button type="button" className="vault-button vault-danger" disabled={transitionBusy} onClick={() => void changeTrip(managedTrip, "cancel")}>Cancel Journey</button>}
              </div>
            </>}
            {unfinished && locationNotice && <p role="status" className="vault-muted">{locationNotice}</p>}
            {unfinished && destinationLat == null && <p role="status" className="vault-muted">This older trip has no destination coordinates. Automatic arrival is unavailable.</p>}
            {tripNotice && <p className="vault-error" role="alert">{tripNotice}</p>}
          </section>
        )}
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

        {analysis && (
          <section
            className="current-journey-actions"
            aria-label="Current journey sharing"
          >
            <div>
              <strong>Current journey</strong>

              <p className="vault-muted" role="status">
                {trip.saveStatus === "pending"
                  ? "Saving journey automatically..."
                  : currentJourneyId
                    ? "Journey saved automatically."
                    : trip.saveStatus === "error"
                      ? "Route analyzed, but automatic saving failed."
                      : "No saved journey record."}
              </p>

              {trip.saveError && (
                <p className="vault-error" role="alert">
                  {trip.saveError}
                </p>
              )}
            </div>

            {trip.saveStatus === "success" && currentJourneyId && <button
              type="button"
              className="vault-button current-share-button"
              onClick={() => {
                if (currentJourneyId) {
                  setShareJourneyId(currentJourneyId);
                }
              }}
            >
              <Share2 size={18} />
              Share Journey
            </button>}
          </section>
        )}

        <div className="dashboard-grid">
          <div className="planner-column">
            <TripPlanner
              loading={trip.loading || trip.saveStatus === "pending"}
              error={tripNotice || trip.error}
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
              onSelectRoute={(id) => {
                handleRouteSelect(id);
                setRouteFocus((value) => value + 1);
                navigate("map");
              }}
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
              onCheckpointSelect={(checkpoint) => {
                setFocusedCheckpoint({ ...checkpoint });
                navigate("map");
              }}
              checkpoints={
                selectedRoute?.checkpoints ?? []
              }
            />
          </div>
        </div>

        </div>

        {navigation === "history" && (
          <JourneyVault
            currentJourneyId={currentJourneyId}
            onShare={setShareJourneyId}
            onDeleted={(id) => {
              if (id === currentJourneyId) {
                setRemovedJourneyId(id);
              }
            }}
          />
        )}

        {navigation === "profile" && driver && <DriverProfile key={driver.id} driver={driver} />}

        <footer className="dashboard-footer">
          <nav className="legal-links" aria-label="Legal information">
            <a href="#terms">Terms of Service</a>
            <a href="#privacy">Privacy Policy</a>
          </nav>
          <span>
            GOtru | Smarter routes. Safer journeys.
          </span>

          <span>
            Forecast-based guidance is not a
            guarantee of road safety.
          </span>
        </footer>
      </div>
      {arrival && <div role="dialog" aria-modal="true" aria-label="Journey completed" style={{ position: "fixed", inset: 0, zIndex: 9999, display: "grid", placeItems: "center", background: "#000b", padding: 20 }}><section className="dashboard-panel" style={{ padding: 28, maxWidth: 420 }}><ShieldCheck size={42} /><h2>Congratulations!</h2><p>You have completed your journey. Your journey has been saved to history.</p><button type="button" className="vault-button vault-primary" onClick={() => setArrival(false)}>Continue</button></section></div>}
      {shareJourneyId && (
        <JourneyShareDialog
          key={shareJourneyId}
          journeyId={shareJourneyId}
          onClose={() => setShareJourneyId(null)}
        />
      )}
    </main>
  );
}
