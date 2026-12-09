import { useJourneyLayers } from "../../hooks/useJourneyLayers";

import type {
  AnalyzedRoute,
  RouteCheckpoint,
} from "../../types/routes";

const EMPTY_ROUTES: AnalyzedRoute[] = [];

import { useEffect, useRef, useState } from "react";

import * as maplibregl from "maplibre-gl";

import type {
  Map as MapInstance,
  GeoJSONSource,
} from "maplibre-gl";

import type { FeatureCollection } from "geojson";

import {
  CircleAlert,
  LoaderCircle,
} from "lucide-react";

import type {
  ForecastFrame,
  WeatherGeoJSON,
} from "../../types/weather";

import "maplibre-gl/dist/maplibre-gl.css";


maplibregl.setWorkerUrl(
  new URL(
    "/maplibre/maplibre-gl-worker.mjs",
    window.location.origin,
  ).href,
);

const MAP_STYLE =
  "https://tiles.openfreemap.org/styles/dark";

const SOURCE_ID = "gotru-weather";
const HEATMAP_ID = "gotru-weather-heatmap";
const POINTS_ID = "gotru-weather-points";
const LOW_HEATMAP_ID = "gotru-weather-low-heatmap";

const EMPTY_DATA: FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

interface RouteMapProps {
  routeFocus?: number;
  routes?: AnalyzedRoute[];
  selectedRouteId?: string | null;
  recommendedRouteId?: string | null;
  focusedCheckpoint?: RouteCheckpoint | null;
  onRouteSelect?: (id: string) => void;
  frame?: ForecastFrame;
  weatherVisible?: boolean;
  allWeatherPoints?: WeatherGeoJSON;
}

export function RouteMap({
  routeFocus = 0,
  frame,
  weatherVisible = true,
  allWeatherPoints,
  routes = EMPTY_ROUTES,
  selectedRouteId = null,
  recommendedRouteId = null,
  focusedCheckpoint = null,
  onRouteSelect,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const mapRef = useRef<MapInstance | null>(null);

  const popupRef = useRef<maplibregl.Popup | null>(null);

  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mapError, setMapError] = useState("");

  useJourneyLayers({
    mapRef,
    loaded,
    routes,
    selectedRouteId,
    recommendedRouteId,
    routeFocus,
    focusedCheckpoint,
    onRouteSelect,
  });

  useEffect(() => {
    const container = containerRef.current;

    if (!container || mapRef.current) {
      return;
    }

    const map = new maplibregl.Map({
      container,
      style: MAP_STYLE,
      center: [0, 20],
      zoom: 1.5,
      pitch: 0,
      bearing: 0,
      attributionControl: {
        compact: true,
      },
    });

    mapRef.current = map;

    map.addControl(
      new maplibregl.NavigationControl({
        visualizePitch: true,
      }),
      "top-right",
    );

    map.addControl(
      new maplibregl.ScaleControl({
        unit: "imperial",
      }),
      "bottom-left",
    );

    const handleLoad = () => {
      map.addSource(SOURCE_ID, {
        type: "geojson",
        data: EMPTY_DATA,
      });

      map.addLayer({
        id: LOW_HEATMAP_ID,
        type: "heatmap",
        source: SOURCE_ID,

        filter: [
          "all",
          ["==", ["get", "available"], true],
          ["==", ["get", "risk_level"], "low"],
        ],

        paint: {
          "heatmap-weight": 0.35,
          "heatmap-intensity": 1,

          "heatmap-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            3, 18,
            7, 40,
            12, 75,
          ],

          "heatmap-opacity": 0.65,

          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0, "rgba(132,204,22,0)",
            0.25, "rgba(132,204,22,0.2)",
            0.5, "rgba(132,204,22,0.4)",
            1, "rgba(132,204,22,0.65)",
          ],
        },
      });

      map.addLayer({
        id: HEATMAP_ID,
        type: "heatmap",
        source: SOURCE_ID,

        filter: [
          "==",
          ["get", "available"],
          true,
        ],

        paint: {
          "heatmap-weight": [
            "coalesce",
            ["get", "weight"],
            0,
          ],

          "heatmap-intensity": 1.2,

          "heatmap-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            3, 18,
            7, 36,
            12, 70,
          ],

          "heatmap-opacity": 0.75,

          "heatmap-color": [
            "interpolate",
            ["linear"],
            ["heatmap-density"],
            0, "rgba(0,0,0,0)",
            0.2, "rgba(234,179,8,0.25)",
            0.4, "rgba(255,122,24,0.45)",
            0.6, "rgba(239,68,68,0.65)",
            0.8, "rgba(168,85,247,0.75)",
            1, "rgba(168,85,247,0.95)",
          ],
        },
      });

      map.addLayer({
        id: POINTS_ID,
        type: "circle",
        source: SOURCE_ID,

        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            3, 5,
            7, 7,
            12, 10,
          ],

          "circle-color": [
            "match",
            ["get", "risk_level"],
            "low", "#84CC16",
            "moderate", "#EAB308",
            "high", "#FF7A18",
            "severe", "#EF4444",
            "no_travel", "#A855F7",
            "#64748B",
          ],

          "circle-stroke-color": "#080D15",
          "circle-stroke-width": 2,
          "circle-opacity": 0.95,
        },
      });

      map.on("mouseenter", POINTS_ID, () => {
        map.getCanvas().style.cursor = "pointer";
      });

      map.on("mouseleave", POINTS_ID, () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("click", POINTS_ID, (event) => {
        const feature = event.features?.[0];

        if (
          !feature ||
          feature.geometry.type !== "Point"
        ) {
          return;
        }

        const properties = feature.properties;

        const coordinates =
          feature.geometry.coordinates;

        const content =
          document.createElement("div");

        content.className = "weather-popup";

        const title =
          document.createElement("strong");

        title.textContent = String(
          properties.risk_level ?? "unknown",
        ).replace(/_/g, " ").toUpperCase();

        content.appendChild(title);

        const details = [
          [
            "Wind",
            properties.wind_mph,
            "mph",
          ],
          [
            "Rain",
            properties.rain_in_per_hour,
            "in/hr",
          ],
          [
            "Snow",
            properties.snow_in_per_hour,
            "in/hr",
          ],
        ];

        for (const [label, value, unit] of details) {
          const row = document.createElement("p");

          row.textContent =
            value === null || value === undefined
              ? `${label}: Unavailable`
              : `${label}: ${value} ${unit}`;

          content.appendChild(row);
        }

        popupRef.current?.remove();

        popupRef.current = new maplibregl.Popup({
          offset: 14,
          closeButton: true,
        })
          .setLngLat([
            coordinates[0],
            coordinates[1],
          ])
          .setDOMContent(content)
          .addTo(map);
      });

      setLoaded(true);
      setFailed(false); setMapError("");
    };

    const handleError = (event: maplibregl.ErrorEvent) => {
      console.error("[GOtru Map Error]", event.error);

      setMapError(
        event.error?.message ||
        String(event.error || "Unknown map error")
      );
      if (!map.isStyleLoaded()) {
        setFailed(true);
      }
    };

    map.on("load", handleLoad);
    map.on("error", handleError);

    const observer = new ResizeObserver(() => {
      map.resize();
    });

    observer.observe(container);

    return () => {
      observer.disconnect();

      popupRef.current?.remove();

      map.off("load", handleLoad);
      map.off("error", handleError);

      map.remove();

      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !loaded) {
      return;
    }

    const source = map.getSource(
      SOURCE_ID,
    ) as GeoJSONSource | undefined;

    if (!source) {
      return;
    }

    popupRef.current?.remove();

    source.setData(frame?.geojson ?? EMPTY_DATA);
  }, [frame, loaded]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !loaded) {
      return;
    }

    const visibility = weatherVisible
      ? "visible"
      : "none";

    for (const layer of [LOW_HEATMAP_ID, HEATMAP_ID, POINTS_ID]) {
      if (map.getLayer(layer)) {
        map.setLayoutProperty(
          layer,
          "visibility",
          visibility,
        );
      }
    }

    if (!weatherVisible) {
      popupRef.current?.remove();
    }
  }, [weatherVisible, loaded]);

  useEffect(() => {
    const map = mapRef.current;

    if (
      !map ||
      !loaded ||
      routes.length > 0 || !allWeatherPoints?.features.length
    ) {
      return;
    }

    const bounds = new maplibregl.LngLatBounds();

    for (const feature of allWeatherPoints.features) {
      const [longitude, latitude] =
        feature.geometry.coordinates;

      bounds.extend([longitude, latitude]);
    }

    map.fitBounds(bounds, {
      padding: 65,
      maxZoom: 9,
      duration: 900,
    });
  }, [allWeatherPoints, loaded, routes]);

  return (
    <div className="route-map">
      <div
        ref={containerRef}
        className="map-canvas"
        aria-label="Interactive geographic route map"
      />

      {!loaded && !failed && (
        <div className="map-message">
          <LoaderCircle
            size={22}
            className="spin"
          />
          Loading geographic map...
        </div>
      )}

      {failed && !loaded && (
        <div className="map-message">
          <CircleAlert size={22} />
          <div>
            <strong>Unable to initialize the geographic map</strong>
            <p className="map-error-detail">
              {mapError || "Waiting for map service response."}
            </p>
          </div>
        </div>
      )}

      {loaded && frame && weatherVisible && (
        <div className="map-weather-status">
          <span className="weather-live-dot" />
          Open-Meteo forecast
          <strong>+{frame.hour}h</strong>
        </div>
      )}
    </div>
  );
}






