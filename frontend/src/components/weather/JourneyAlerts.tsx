import { useState } from "react";

import {
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  MapPin,
  CloudOff,
} from "lucide-react";

import type {
  AnalyzedRoute,
  RouteCheckpoint,
} from "../../types/routes";

import {
  getWeatherAlerts,
  getAlertCounts,
  hasLoadEscalation,
} from "../../utils/weatherAlerts";

import {
  formatDistance,
  formatETA,
  riskLabel,
} from "../../utils/formatters";

interface JourneyAlertsProps {
  route: AnalyzedRoute | null;
  loadWeight: number;
  onCheckpointSelect: (
    checkpoint: RouteCheckpoint,
  ) => void;
}

export function JourneyAlerts({
  route,
  loadWeight,
  onCheckpointSelect,
}: JourneyAlertsProps) {
  const [showAll, setShowAll] = useState(false);

  const checkpoints = route?.checkpoints ?? [];

  const alerts = getWeatherAlerts(checkpoints);
  const counts = getAlertCounts(checkpoints);

  const visibleAlerts = showAll
    ? alerts
    : alerts.slice(0, 3);

  const incomplete =
    !!route &&
    (!route.weather_complete ||
      counts.unknown > 0 ||
      checkpoints.length === 0);

  const blocked =
    counts.no_travel > 0 ||
    route?.travel_allowed === false;

  return (
    <section
      className="dashboard-panel journey-alerts"
      aria-label="Journey safety alerts"
    >
      <div className="panel-title">
        <ShieldAlert size={19} />

        <div>
          <h2>Journey Safety Alerts</h2>
          <p>Forecast-based weather and cargo risk assessment</p>
        </div>
      </div>

      {!route ? (
        <div className="empty-state">
          <ShieldAlert size={30} strokeWidth={1.3} />

          <p>No journey analyzed</p>

          <span>
            Analyze a journey to assess weather at each estimated arrival time and identify hazardous checkpoints.
          </span>
        </div>
      ) : (
        <>
          <p className="recommendation-disclaimer" role="status">
            {checkpoints.length} checkpoints assessed on the selected route · {checkpoints.filter((point) => point.risk.level === "low").length} low · {checkpoints.filter((point) => point.risk.level === "moderate").length} moderate · {counts.unknown} unknown
          </p>
          <div className="alert-counts">
            {[
              {
                label: "No Travel",
                value: counts.no_travel,
                level: "no_travel",
              },
              {
                label: "Severe",
                value: counts.severe,
                level: "severe",
              },
              {
                label: "High",
                value: counts.high,
                level: "high",
              },
            ].map((item) => (
              <div
                key={item.level}
                className={`alert-counter alert-${item.level}`}
              >
                <strong>{item.value}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          {blocked && (
            <div className="journey-blocked" role="alert">
              <ShieldAlert size={21} />

              <div>
                <strong>No Travel conditions detected</strong>

                <p>
                  This route is not recommended
                  under the evaluated conditions.
                  Review another route or departure time.
                </p>
              </div>
            </div>
          )}

          {incomplete && (
            <div
              className="journey-unknown"
              role="status"
            >
              <CloudOff size={19} />

              <div>
                <strong>Incomplete weather coverage</strong>

                <p>
                  Missing forecasts must not
                  be interpreted as safe conditions.
                </p>
              </div>
            </div>
          )}

          {!alerts.length && !incomplete && !blocked && (
            <div className="journey-clear">
              <ShieldCheck size={21} />

              <div>
                <strong>No high-risk alerts detected</strong>

                <p>
                  Evaluated checkpoints are classified
                  as low or moderate risk.
                  Continue to monitor changing conditions.
                </p>
              </div>
            </div>
          )}

          <div className="journey-alert-list">
            {visibleAlerts.map((checkpoint) => {
              const loadEscalated =
                hasLoadEscalation(checkpoint);

              const name =
                checkpoint.kind === "origin"
                  ? "Departure"
                  : checkpoint.kind === "destination"
                    ? "Destination"
                    : `Checkpoint ${checkpoint.sequence}`;

              return (
                <article
                  key={checkpoint.id}
                  className={
                    `journey-alert-card alert-${checkpoint.risk.level}`
                  }
                >
                  <div className="journey-alert-heading">
                    <TriangleAlert size={16} />

                    <strong>
                      {riskLabel(checkpoint.risk.level)}
                    </strong>
                  </div>

                  <h3>
                    {loadEscalated
                      ? "Cargo weight restriction"
                      : `${name} weather assessment`}
                  </h3>

                  <p className="journey-alert-location">
                    {name} |{" "}
                    {formatDistance(checkpoint.distance_miles)}
                  </p>

                  <p className="journey-alert-time">
                    ETA: {formatETA(checkpoint.eta)}
                  </p>

                  {loadEscalated && (
                    <p className="journey-alert-load">
                      Cargo:{" "}
                      {loadWeight.toLocaleString("en-US")} lb
                    </p>
                  )}

                  <ul className="journey-alert-reasons">
                    {checkpoint.risk.reasons.map(
                      (reason, index) => (
                        <li key={index}>{reason}</li>
                      ),
                    )}
                  </ul>

                  <button
                    type="button"
                    className="journey-alert-locate"
                    onClick={() =>
                      onCheckpointSelect(checkpoint)
                    }
                  >
                    <MapPin size={14} />
                    Locate on map
                  </button>
                </article>
              );
            })}
          </div>

          {alerts.length > 3 && (
            <button
              type="button"
              className="journey-alert-toggle"
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}
            >
              {showAll
                ? "Show fewer alerts"
                : `View all ${alerts.length} alerts`}
            </button>
          )}
        </>
      )}

      <p className="recommendation-disclaimer">
        Based on forecast conditions at estimated
        checkpoint arrival times. Re-analyze the journey for updated route safety assessments; this is not continuous live monitoring.
      </p>
    </section>
  );
}
