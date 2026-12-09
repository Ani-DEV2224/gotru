import { updateRiskLayers } from "../components/map/riskLayers";
import { useEffect } from "react";

import * as maplibregl from "maplibre-gl";

import type {
  RefObject,
} from "react";

import type {
  AnalyzedRoute,
  RouteCheckpoint,
} from "../types/routes";

import {
  createRouteGeoJSON,
  createCheckpointGeoJSON,
} from "../utils/routeGeometry";

import {
  installJourneyLayers,
  updateJourneySource,
  JOURNEY_SOURCE,
  CHECKPOINT_SOURCE,
  JOURNEY_LINE,
  CHECKPOINT_LAYER,
} from "../components/map/journeyLayers";

interface JourneyLayerOptions {
  routeFocus?: number;
  mapRef: RefObject<maplibregl.Map | null>;
  loaded: boolean;
  routes: AnalyzedRoute[];
  selectedRouteId: string | null;
  recommendedRouteId: string | null;
  focusedCheckpoint?: RouteCheckpoint | null;
  onRouteSelect?: (id: string) => void;
}

export function useJourneyLayers({
  mapRef,
  loaded,
  routes,
  selectedRouteId,
  recommendedRouteId,
  focusedCheckpoint,
  routeFocus = 0,
  onRouteSelect,
}: JourneyLayerOptions) {
  useEffect(() => {
    const map = mapRef.current;

    if (!map || !loaded) {
      return;
    }

    installJourneyLayers(map);

    updateJourneySource(
      map,
      JOURNEY_SOURCE,
      createRouteGeoJSON(
        routes,
        selectedRouteId,
        recommendedRouteId,
      ),
    );

    const selectedRoute =
      routes.find(
        (route) => route.id === selectedRouteId,
      ) ?? null;

    updateJourneySource(
      map,
      CHECKPOINT_SOURCE,
      createCheckpointGeoJSON(selectedRoute),
    );

    updateRiskLayers(
      map,
      selectedRoute?.risk_geometry,
    );
  }, [
    mapRef,
    loaded,
    routes,
    selectedRouteId,
    recommendedRouteId,
  ]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !loaded || !routes.length) {
      return;
    }

    const bounds = new maplibregl.LngLatBounds();

    const selected = routeFocus > 0 ? routes.find((route) => route.id === selectedRouteId) : undefined;
    for (const route of selected ? [selected] : routes) {
      for (const position of route.geometry.coordinates) {
        bounds.extend([
          position[0],
          position[1],
        ]);
      }
    }

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, {
        padding: 65,
        maxZoom: 12,
        duration: 1000,
      });
    }
  }, [mapRef, loaded, routes, routeFocus, selectedRouteId]);

  useEffect(() => {
    const map = mapRef.current;

    if (
      !map ||
      !loaded ||
      !focusedCheckpoint
    ) {
      return;
    }

    map.easeTo({
      center: [
        focusedCheckpoint.longitude,
        focusedCheckpoint.latitude,
      ],
      zoom: Math.max(map.getZoom(), 10),
      duration: 800,
    });
  }, [
    mapRef,
    loaded,
    focusedCheckpoint,
  ]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !loaded) {
      return;
    }

    let popup: maplibregl.Popup | null = null;

    function selectRoute(
      event: maplibregl.MapLayerMouseEvent,
    ) {
      const routeId =
        event.features?.[0]?.properties?.route_id;

      if (typeof routeId === "string") {
        onRouteSelect?.(routeId);
      }
    }

    function showCheckpoint(
      event: maplibregl.MapLayerMouseEvent,
    ) {
      if (!map) {
        return;
      }

      const feature = event.features?.[0];

      if (
        !feature ||
        feature.geometry.type !== "Point"
      ) {
        return;
      }

      const properties = feature.properties;
      const coordinates = feature.geometry.coordinates;

      const content =
        document.createElement("div");

      content.className = "weather-popup";

      const title =
        document.createElement("strong");

      title.textContent =
        properties.kind === "origin"
          ? "Departure"
          : properties.kind === "destination"
            ? "Destination"
            : `Checkpoint ${properties.sequence}`;

      content.appendChild(title);

      const details = [
        [
          "Risk",
          String(
            properties.risk_level ?? "unknown",
          ).replaceAll("_", " ").toUpperCase(),
        ],
        [
          "Distance",
          `${properties.distance_miles} mi`,
        ],
        [
          "ETA",
          new Date(
            properties.eta,
          ).toUTCString(),
        ],
        [
          "Wind",
          properties.wind_mph == null
            ? "Unavailable"
            : `${properties.wind_mph} mph`,
        ],
        [
          "Rain",
          properties.rain_in_per_hour == null
            ? "Unavailable"
            : `${properties.rain_in_per_hour} in/hr`,
        ],
        [
          "Snow",
          properties.snow_in_per_hour == null
            ? "Unavailable"
            : `${properties.snow_in_per_hour} in/hr`,
        ],
      ];

      for (const [label, value] of details) {
        const paragraph =
          document.createElement("p");

        paragraph.textContent =
          `${label}: ${value}`;

        content.appendChild(paragraph);
      }

      popup?.remove();

      popup = new maplibregl.Popup({
        offset: 15,
        closeButton: true,
      })
        .setLngLat([
          coordinates[0],
          coordinates[1],
        ])
        .setDOMContent(content)
        .addTo(map);
    }

    map.on(
      "click",
      JOURNEY_LINE,
      selectRoute,
    );

    map.on(
      "click",
      CHECKPOINT_LAYER,
      showCheckpoint,
    );

    return () => {
      popup?.remove();

      map.off(
        "click",
        JOURNEY_LINE,
        selectRoute,
      );

      map.off(
        "click",
        CHECKPOINT_LAYER,
        showCheckpoint,
      );
    };
  }, [
    mapRef,
    loaded,
    onRouteSelect,
    selectedRouteId,
    routes,
  ]);
}


