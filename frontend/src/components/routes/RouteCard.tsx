import { useTranslation } from "../../utils/language";
import {
  CheckCircle2,
  Clock3,
  Route,
  ShieldCheck,
} from "lucide-react";

import type {
  AnalyzedRoute,
} from "../../types/routes";

import {
  formatDistance,
  formatDuration,
} from "../../utils/formatters";

interface RouteCardProps {
  route: AnalyzedRoute;
  index: number;
  selected: boolean;
  recommended: boolean;
  onSelect: () => void;
}

export function RouteCard({
  route,
  index,
  selected,
  recommended,
  onSelect,
}: RouteCardProps) {
  const t = useTranslation();
  const summary = route.risk_summary;

  const breakdown = summary
    ? [
        {
          key: "low",
          miles: summary.low_miles,
        },
        {
          key: "moderate",
          miles: summary.moderate_miles,
        },
        {
          key: "high",
          miles: summary.high_miles,
        },
        {
          key: "severe",
          miles: summary.severe_miles,
        },
        {
          key: "no_travel",
          miles: summary.no_travel_miles,
        },
      ]
    : [];

  const total = breakdown.reduce(
    (sum, item) => sum + item.miles,
    0,
  );

  return (
    <button
      type="button"
      className={[
        "route-option-card",
        selected ? "route-selected" : "",
        recommended ? "route-recommended" : "",
      ].join(" ")}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <div className="route-option-heading">
        <div className="route-option-icon">
          <Route size={18} />
        </div>

        <div className="route-option-title">
          <strong>Route {index + 1}</strong>

          {recommended && (
            <span className="recommended-label">
              <ShieldCheck size={12} />
              Recommended
            </span>
          )}
        </div>

        {selected && (
          <CheckCircle2
            className="route-selected-icon"
            size={17}
          />
        )}
      </div>

      <div className="route-option-stats">
        <span>
          <Route size={13} />
          {formatDistance(route.distance_miles)}
        </span>

        <span>
          <Clock3 size={13} />
          {formatDuration(route.duration_seconds)}
        </span>
      </div>

      <div className="route-average-risk">
        <span>Average weather risk</span>

        <strong>
          {summary
            ? `${summary.average_risk.toFixed(2)}/5`
            : "Unavailable"}
        </strong>
      </div>

      {summary && total > 0 && (
        <>
          <div
            className="route-risk-track"
            aria-label="Risk mileage distribution"
          >
            {breakdown.map((item) => (
              <div
                key={item.key}
                className={`risk-segment risk-${item.key}`}
                style={{
                  width: `${item.miles / total * 100}%`,
                }}
                title={`${item.key.replaceAll("_", " ")}: ${formatDistance(item.miles)}`}
              />
            ))}
          </div>

          <div className="route-risk-mileage">
            <span>
              Severe: {formatDistance(summary.severe_miles)}
            </span>

            <span>
              High: {formatDistance(summary.high_miles)}
            </span>
          </div>
        </>
      )}

      {route.travel_allowed === false && (
        <span className="route-restriction">
          {t("No Travel conditions detected")}
        </span>
      )}

      {!route.weather_complete && (
        <span className="route-restriction unknown">
          Incomplete weather forecast
        </span>
      )}

      {route.notices.length > 0 && (
        <span className="route-restriction unknown">
          Routing provider notices available
        </span>
      )}
    </button>
  );
}
