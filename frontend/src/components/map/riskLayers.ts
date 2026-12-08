import type {
  Map as MapInstance,
  GeoJSONSource,
} from "maplibre-gl";

import type {
  FeatureCollection,
  LineString,
} from "geojson";

export const RISK_SOURCE = "gotru-risk-segments";
export const RISK_LAYER = "gotru-risk-lines";

const EMPTY_DATA: FeatureCollection<LineString> = {
  type: "FeatureCollection",
  features: [],
};

export function updateRiskLayers(
  map: MapInstance,
  data?: FeatureCollection<LineString>,
) {
  if (!map.getSource(RISK_SOURCE)) {
    map.addSource(RISK_SOURCE, {
      type: "geojson",
      data: EMPTY_DATA,
    });

    map.addLayer(
      {
        id: RISK_LAYER,
        type: "line",
        source: RISK_SOURCE,

        layout: {
          "line-cap": "butt",
          "line-join": "round",
        },

        paint: {
          "line-color": [
            "match",
            ["get", "risk_level"],
            "low", "#84CC16",
            "moderate", "#EAB308",
            "high", "#FF7A18",
            "severe", "#EF4444",
            "no_travel", "#A855F7",
            "#64748B",
          ],

          "line-width": 4,
          "line-opacity": 1,
        },
      },
      map.getLayer("gotru-checkpoint-layer")
        ? "gotru-checkpoint-layer"
        : undefined,
    );
  }

  const source = map.getSource(
    RISK_SOURCE,
  ) as GeoJSONSource;

  source.setData(data ?? EMPTY_DATA);
}
