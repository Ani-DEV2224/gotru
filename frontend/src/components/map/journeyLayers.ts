import type {
  Map as MapInstance,
  GeoJSONSource,
} from "maplibre-gl";

import type {
  FeatureCollection,
} from "geojson";

export const JOURNEY_SOURCE = "gotru-journeys";
export const CHECKPOINT_SOURCE = "gotru-checkpoints";

export const JOURNEY_GLOW = "gotru-journey-glow";
export const JOURNEY_LINE = "gotru-journey-line";
export const CHECKPOINT_LAYER = "gotru-checkpoint-layer";
export const ENDPOINT_LAYER = "gotru-endpoint-layer";

const EMPTY_DATA: FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

export function installJourneyLayers(
  map: MapInstance,
) {
  if (map.getSource(JOURNEY_SOURCE)) {
    return;
  }

  map.addSource(JOURNEY_SOURCE, {
    type: "geojson",
    data: EMPTY_DATA,
  });

  map.addSource(CHECKPOINT_SOURCE, {
    type: "geojson",
    data: EMPTY_DATA,
  });

  map.addLayer({
    id: JOURNEY_GLOW,
    type: "line",
    source: JOURNEY_SOURCE,

    layout: {
      "line-cap": "round",
      "line-join": "round",

      "line-sort-key": [
        "case",
        ["get", "selected"],
        1,
        0,
      ],
    },

    paint: {
      "line-color": ["get", "color"],

      "line-width": [
        "case",
        ["get", "selected"],
        16,
        8,
      ],

      "line-opacity": [
        "case",
        ["get", "selected"],
        0.5,
        0.15,
      ],

      "line-blur": 7,
    },
  });

  map.addLayer({
    id: JOURNEY_LINE,
    type: "line",
    source: JOURNEY_SOURCE,

    layout: {
      "line-cap": "round",
      "line-join": "round",

      "line-sort-key": [
        "case",
        ["get", "selected"],
        1,
        0,
      ],
    },

    paint: {
      "line-color": ["get", "color"],

      "line-width": [
        "case",
        ["get", "selected"],
        5,
        3,
      ],

      "line-opacity": [
        "case",
        ["get", "selected"],
        1,
        0.55,
      ],
    },
  });

  map.addLayer({
    id: CHECKPOINT_LAYER,
    type: "circle",
    source: CHECKPOINT_SOURCE,

    paint: {
      "circle-radius": [
        "interpolate",
        ["linear"],
        ["zoom"],
        3, 4,
        7, 6,
        12, 9,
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
      "circle-opacity": 1,
    },
  });

  map.addLayer({
    id: ENDPOINT_LAYER,
    type: "circle",
    source: CHECKPOINT_SOURCE,

    filter: [
      "any",
      ["==", ["get", "kind"], "origin"],
      ["==", ["get", "kind"], "destination"],
    ],

    paint: {
      "circle-radius": 11,
      "circle-color": "rgba(0,0,0,0)",

      "circle-stroke-color": [
        "match",
        ["get", "kind"],
        "origin", "#35D8F5",
        "destination", "#FF7A18",
        "#FFFFFF",
      ],

      "circle-stroke-width": 3,
    },
  });
}

export function updateJourneySource(
  map: MapInstance,
  sourceId: string,
  data: FeatureCollection,
) {
  const source = map.getSource(
    sourceId,
  ) as GeoJSONSource | undefined;

  source?.setData(data);
}
