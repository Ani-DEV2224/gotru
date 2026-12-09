import { useTranslation } from "../../utils/language";
import {
  ShieldCheck,
  ShieldAlert,
  Clock3,
  Route,
} from "lucide-react";

import type {
  AnalyzedRoute,
  Recommendation,
} from "../../types/routes";

import {
  formatDistance,
  formatDuration,
} from "../../utils/formatters";

interface RecommendationPanelProps {
  recommendation: Recommendation | null;
  routes: AnalyzedRoute[];
  onSelectRoute: (id: string) => void;
}

export function RecommendationPanel({
  recommendation,
  routes,
  onSelectRoute,
}: RecommendationPanelProps) {
  const t = useTranslation();
  const recommendedRoute = routes.find(
    (route) =>
      route.id === recommendation?.recommended_route_id,
  );

  const routeIndex = recommendedRoute
    ? routes.findIndex(
        (route) => route.id === recommendedRoute.id,
      )
    : -1;

  return (
    <section className="dashboard-panel recommendation-panel">
      <div className="panel-title">
        <ShieldCheck size={19} />

        <div>
          <h2>{t("Recommendation")}</h2>
          <p>{t("Weather-aware route selection")}</p>
        </div>
      </div>

      {!recommendation ? (
        <div className="empty-state">
          <ShieldCheck size={32} strokeWidth={1.3} />
          <p>{t("No recommendation available")}</p>

          <span>
            {t("Routes must be analyzed before a recommendation can be made.")}
          </span>
        </div>
      ) : recommendedRoute ? (
        <div className="recommendation-result">
          <div className="recommendation-heading">
            <ShieldCheck size={28} />

            <div>
              <span>RECOMMENDED JOURNEY</span>
              <h3>Route {routeIndex + 1}</h3>
            </div>
          </div>

          <div className="recommendation-stats">
            <span>
              <Route size={14} />

              {formatDistance(
                recommendedRoute.distance_miles,
              )}
            </span>

            <span>
              <Clock3 size={14} />

              {formatDuration(
                recommendedRoute.duration_seconds,
              )}
            </span>
          </div>

          <p className="recommendation-explanation">
            {recommendation.explanation}
          </p>

          {recommendedRoute.notices.length > 0 && (
            <div className="route-notices">
              <strong>Routing provider notices</strong>

              <ul>
                {recommendedRoute.notices.map(
                  (notice, index) => (
                    <li key={index}>{notice}</li>
                  ),
                )}
              </ul>
            </div>
          )}

          <button
            type="button"
            className="recommendation-select"
            onClick={() =>
              onSelectRoute(recommendedRoute.id)
            }
          >
            {t("View recommended route")}
          </button>
        </div>
      ) : (
        <div className="recommendation-unavailable">
          <ShieldAlert size={30} />

          <strong>{t("No eligible route identified")}</strong>

          <p>
            {recommendation.explanation}
          </p>
        </div>
      )}

      {recommendation && (
        <p className="recommendation-disclaimer">
          Forecast-based guidance does not guarantee
          road safety or legal travel eligibility.
        </p>
      )}
    </section>
  );
}
