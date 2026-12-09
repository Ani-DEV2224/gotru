import { ExpandableMap } from "./ExpandableMap";
import { MapErrorBoundary } from "./MapErrorBoundary";
import {
  CloudDownload,
  Layers3,
  LoaderCircle,
} from "lucide-react";

import { lazy, Suspense, useEffect, useRef } from "react";
import { MapLoadingSkeleton } from "./MapLoadingSkeleton";

const LazyRouteMap = lazy(() =>
  import("./RouteMap").then((module) => ({
    default: module.RouteMap,
  })),
);
import { ForecastSlider } from "../weather/ForecastSlider";
import { useWeatherForecast } from "../../hooks/useWeatherForecast";
import { createWeatherCorridor } from "../../utils/weatherCorridor";
import { getRouteColor } from "../../utils/routeGeometry";

import type {
  RouteAnalysisResponse,
  RouteCheckpoint,
  AnalyzedRoute,
} from "../../types/routes";

const EMPTY_ROUTES: AnalyzedRoute[] = [];

const riskLevels = [
  { name: "Low", color: "#84CC16" },
  { name: "Moderate", color: "#EAB308" },
  { name: "High", color: "#FF7A18" },
  { name: "Severe", color: "#EF4444" },
  { name: "No Travel", color: "#A855F7" },
  { name: "Unknown", color: "#64748B" },
];

interface WeatherMapPanelProps {
  routeFocus?: number;
  analysis?: RouteAnalysisResponse | null;
  selectedRouteId?: string | null;
  focusedCheckpoint?: RouteCheckpoint | null;
  onRouteSelect?: (id: string) => void;
}

export function WeatherMapPanel({
  routeFocus = 0,
  analysis = null,
  selectedRouteId = null,
  focusedCheckpoint = null,
  onRouteSelect,
}: WeatherMapPanelProps) {
  const weather = useWeatherForecast();

  const lastForecastAnalysis =
    useRef<RouteAnalysisResponse | null>(null);

  const requestForecast = weather.loadForecast;

  useEffect(() => {
    if (
      !analysis ||
      !analysis.routes.length ||
      lastForecastAnalysis.current === analysis
    ) {
      return;
    }

    const coordinates = createWeatherCorridor(
      analysis.routes,
    );

    if (!coordinates.length) {
      return;
    }

    lastForecastAnalysis.current = analysis;

    requestForecast({
      coordinates,
      load_weight_lb: analysis.load_weight_lb,
    });

  }, [analysis, requestForecast]);

  const routes = analysis?.routes ?? EMPTY_ROUTES;

  const recommendedRouteId =
    analysis?.recommendation.recommended_route_id ??
    null;

  function loadForecast() {
    if (analysis && routes.length > 0) {
      const coordinates = createWeatherCorridor(routes);

      if (!coordinates.length) {
        return;
      }

      weather.loadForecast({
        coordinates,
        load_weight_lb: analysis.load_weight_lb,
      });

      return;
    }

    if (import.meta.env.DEV) {
      weather.loadForecast({
        coordinates: [
          {
            latitude: 41.8781,
            longitude: -87.6298,
          },
          {
            latitude: 41.6764,
            longitude: -86.2520,
          },
          {
            latitude: 42.3314,
            longitude: -83.0458,
          },
        ],
        load_weight_lb: 35000,
      });
    }
  }

  const canLoadWeather =
    routes.length > 0 || import.meta.env.DEV;

  return (
    <section className="dashboard-panel map-panel">
      <div className="map-panel-header">
        <div className="panel-title">
          <Layers3 size={19} />

          <div>
            <h2>Route intelligence</h2>

            <p>
              {routes.length
                ? `${routes.length} analyzed routes`
                : "Interactive geographic map"}
            </p>
          </div>
        </div>

        {canLoadWeather && (
          <button
            type="button"
            className="weather-preview-button"
            disabled={weather.loading}
            onClick={loadForecast}
          >
            {weather.loading ? (
              <LoaderCircle
                size={15}
                className="spin"
              />
            ) : (
              <CloudDownload size={15} />
            )}

            {weather.loading
              ? "Loading..."
              : routes.length
                ? weather.error ? "Retry weather" : weather.forecast ? "Refresh weather" : "Load weather corridor"
                : "Check live weather"}
          </button>
        )}
      </div>

      {!analysis && !weather.forecast && canLoadWeather && (
        <p className="map-layer-description">Preview real forecasts for Chicago, South Bend and Detroit. Analyze a journey to load weather along your own route.</p>
      )}

      {weather.error && (
        <div className="weather-error" role="alert">
          {weather.error}
        </div>
      )}

      {!analysis && weather.forecast && (
        <div className="weather-preview-notice">
          Live forecast test:
          Chicago, South Bend and Detroit.
          Not a verified route.
          Load assumption: 35,000 lb.
        </div>
      )}

      {routes.length > 0 && (
        <div className="map-route-legend">
          {routes.map((route, index) => (
            <button
              key={route.id}
              type="button"
              aria-pressed={
                selectedRouteId === route.id
              }
              className={[
                "map-route-option",
                selectedRouteId === route.id
                  ? "active"
                  : "",
              ].join(" ")}
              onClick={() => onRouteSelect?.(route.id)}
            >
              <i
                style={{
                  background: getRouteColor(
                    route.id,
                    index,
                    recommendedRouteId,
                  ),
                }}
              />

              Route {index + 1}

              {route.id === recommendedRouteId &&
                " - Recommended"}
            </button>
          ))}
        </div>
      )}

      <ExpandableMap
        forecastControls={
          <ForecastSlider
            hour={weather.hour}
            maxHour={weather.maxHour}
            timestamp={weather.frame?.timestamp}
            playing={weather.playing}
            visible={weather.visible}
            disabled={
              !weather.forecast || weather.loading
            }
            unavailablePoints={
              weather.frame?.unavailable_points
            }
            onHourChange={weather.changeHour}
            onPlayingChange={weather.setPlaying}
            onVisibilityChange={weather.setVisible}
          />
        }
      >
<MapErrorBoundary>
      <Suspense fallback={<MapLoadingSkeleton />}>
        <LazyRouteMap
        routes={routes}
        routeFocus={routeFocus}
        selectedRouteId={selectedRouteId}
        recommendedRouteId={recommendedRouteId}
        focusedCheckpoint={focusedCheckpoint}
        onRouteSelect={onRouteSelect}
        frame={weather.frame}
        weatherVisible={weather.visible}
        allWeatherPoints={
          weather.forecast?.frames[0]?.geojson
        }
      />
      </Suspense>
      </MapErrorBoundary>
</ExpandableMap>

      <div className="map-risk-caption">
        Weather risk classification
      </div>

      <div className="risk-legend">
        {riskLevels.map((risk) => (
          <span key={risk.name}>
            <i style={{ background: risk.color }} />
            {risk.name}
          </span>
        ))}
      </div>

      {routes.length > 0 && (
        <p className="map-layer-description">
          Risk-coloured road segments and checkpoint markers represent weather at
          estimated arrival times. The heatmap
          represents weather at the selected
          forecast hour, within the next 48 hours from forecast loading.
        </p>
      )}

      <ForecastSlider
        hour={weather.hour}
        maxHour={weather.maxHour}
        timestamp={weather.frame?.timestamp}
        playing={weather.playing}
        visible={weather.visible}
        disabled={
          !weather.forecast || weather.loading
        }
        unavailablePoints={
          weather.frame?.unavailable_points
        }
        onHourChange={weather.changeHour}
        onPlayingChange={weather.setPlaying}
        onVisibilityChange={weather.setVisible}
      />

      {weather.forecast && (
        <div className="weather-source">
          Forecast data:{" "}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noreferrer"
          >
            Open-Meteo
          </a>

          {" | "}
          {weather.forecast.point_count} sampled locations
        </div>
      )}
    </section>
  );
}





