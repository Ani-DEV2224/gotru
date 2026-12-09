import { useTranslation } from "../../utils/language";
import {
  Route,
  Waypoints,
} from "lucide-react";

import type {
  AnalyzedRoute,
} from "../../types/routes";

import { RouteCard } from "./RouteCard";

interface RouteComparisonProps {
  routes: AnalyzedRoute[];
  selectedRouteId: string | null;
  recommendedRouteId: string | null;
  onRouteSelect: (id: string) => void;
}

export function RouteComparison({
  routes,
  selectedRouteId,
  recommendedRouteId,
  onRouteSelect,
}: RouteComparisonProps) {
  const t = useTranslation();
  return (
    <section className="dashboard-panel">
      <div className="panel-title">
        <Waypoints size={19} />

        <div>
          <h2>{t("Route options")}</h2>
          <p>
            {routes.length > 0
              ? `${routes.length} alternatives available`
              : t("Compare alternative journeys")}
          </p>
        </div>
      </div>

      {routes.length === 0 ? (
        <div className="empty-state">
          <Route size={28} strokeWidth={1.3} />
          <p>{t("No routes analyzed yet")}</p>
          <span>
            {t("Your route comparisons will appear here.")}
          </span>
        </div>
      ) : (
        <div className="route-option-list">
          {routes.map((route, index) => (
            <RouteCard
              key={route.id}
              route={route}
              index={index}
              selected={selectedRouteId === route.id}
              recommended={
                recommendedRouteId === route.id
              }
              onSelect={() => onRouteSelect(route.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
