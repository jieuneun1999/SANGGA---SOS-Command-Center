import type { StyleSpecification } from "maplibre-gl";

export const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/dark";
export const OPENFREEMAP_TILEJSON_URL = "https://tiles.openfreemap.org/planet";
export const OPENFREEMAP_ATTRIBUTION =
  "© OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors";

/**
 * A small, local MapLibre style definition backed by OpenFreeMap's real
 * OpenMapTiles vector data. The source-layer names and sprite/glyph paths are
 * the same public schema documented by OpenFreeMap; only presentation colors
 * and a few label/road widths are tuned for the command-center ink palette.
 *
 * The report overlays remain local DOM/MapLibre markers. No report data is
 * sent to the tile provider.
 */
export const DEFAULT_MAP_STYLE: StyleSpecification = {
  version: 8,
  name: "ResQCity · OpenFreeMap dark",
  sources: {
    openmaptiles: {
      type: "vector",
      url: OPENFREEMAP_TILEJSON_URL,
      attribution: OPENFREEMAP_ATTRIBUTION,
    },
  },
  sprite: "https://tiles.openfreemap.org/sprites/ofm_f384/ofm",
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#09131D" },
    },
    {
      id: "landcover",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landcover",
      paint: { "fill-color": "#111F2A", "fill-opacity": 0.72 },
    },
    {
      id: "landuse-residential",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landuse",
      minzoom: 8,
      paint: { "fill-color": "#142530", "fill-opacity": 0.62 },
    },
    {
      id: "landuse-park",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landuse",
      paint: { "fill-color": "#1B2D2B", "fill-opacity": 0.62 },
    },
    {
      id: "water",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "water",
      paint: { "fill-color": "#0E2534", "fill-opacity": 0.94 },
    },
    {
      id: "waterway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "waterway",
      paint: {
        "line-color": "#294756",
        "line-opacity": 0.7,
        "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.5, 16, 2.5],
      },
    },
    {
      id: "building",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 13,
      paint: {
        "fill-color": "#172633",
        "fill-outline-color": "#233744",
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0.26, 17, 0.58],
      },
    },
    {
      id: "road-casing",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 9,
      paint: {
        "line-color": "#0A141D",
        "line-opacity": 0.96,
        "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.2, 13, 3, 18, 13],
      },
    },
    {
      id: "road-network",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 9,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": [
          "match",
          ["get", "class"],
          ["motorway", "trunk"],
          "#536979",
          ["primary", "secondary"],
          "#435A69",
          ["tertiary", "minor"],
          "#334957",
          "#293D4A",
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.74, 13, 0.88, 18, 0.94],
        "line-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          9,
          0.45,
          13,
          ["match", ["get", "class"], ["motorway", "trunk"], 2.4, ["primary", "secondary"], 1.6, 0.9],
          18,
          ["match", ["get", "class"], ["motorway", "trunk"], 7, ["primary", "secondary"], 4.5, 2],
        ],
      },
    },
    {
      id: "railway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["==", ["get", "class"], "rail"],
      paint: {
        "line-color": "#5B5F6A",
        "line-opacity": 0.7,
        "line-dasharray": [2, 2],
        "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1, 18, 3],
      },
    },
    {
      id: "boundary",
      type: "line",
      source: "openmaptiles",
      "source-layer": "boundary",
      paint: {
        "line-color": "#5A93A6",
        "line-opacity": 0.54,
        "line-dasharray": [2, 2],
        "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.7, 14, 1.4, 18, 2.2],
      },
    },
    {
      id: "water-labels",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "water_name",
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Regular"],
        "text-size": 10,
        "text-transform": "uppercase",
        "symbol-placement": "line",
      },
      paint: {
        "text-color": "#718895",
        "text-halo-color": "#09131D",
        "text-halo-width": 1.2,
      },
    },
    {
      id: "road-labels",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "transportation_name",
      minzoom: 13,
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 13, 8, 17, 11],
        "text-transform": "uppercase",
        "symbol-placement": "line",
        "symbol-spacing": 320,
      },
      paint: {
        "text-color": "#8799A5",
        "text-halo-color": "#09131D",
        "text-halo-width": 1.2,
      },
    },
    {
      id: "place-labels",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "place",
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 10, 9, 13, 13, 16, 16],
        "text-transform": "uppercase",
        "text-allow-overlap": false,
      },
      paint: {
        "text-color": "#C3CBD0",
        "text-halo-color": "#09131D",
        "text-halo-width": 1.8,
      },
    },
  ],
};

// Kept as an alias for callers that used the old name. It intentionally holds
// the real vector StyleSpecification object rather than a serialized URL.
export const DEFAULT_MAP_STYLE_URL = DEFAULT_MAP_STYLE;

const QUEZON_CITY_CENTER = [121.0437, 14.676] as const;
const QUEZON_CITY_ZOOM = 12;

export type MapConfig = {
  center: [number, number];
  zoom: number;
  style: string | StyleSpecification;
  theme: "dark";
  camera: {
    mode: "flyTo" | "jump";
    reducedMotion: boolean;
  };
};

export type MapCameraPolicy = {
  pitch: number;
  transition: "ease" | "jump";
  duration: number;
};

export function getMapCameraPolicy(options: {
  viewportWidth: number;
  selectedIncident: boolean;
  zoom: number;
  reducedMotion: boolean;
}): MapCameraPolicy {
  const isNarrowViewport = options.viewportWidth <= 760;
  const supportsFocusedPitch =
    !isNarrowViewport &&
    options.selectedIncident &&
    Number.isFinite(options.zoom) &&
    options.zoom >= 15;

  if (options.reducedMotion || !supportsFocusedPitch) {
    return { pitch: 0, transition: "jump", duration: 0 };
  }

  return { pitch: 26, transition: "ease", duration: 280 };
}

export function getMapConfig(
  styleUrl?: string,
  options: { reducedMotion?: boolean } = {},
): MapConfig {
  const reducedMotion = options.reducedMotion === true;
  return {
    center: [...QUEZON_CITY_CENTER],
    zoom: QUEZON_CITY_ZOOM,
    style: styleUrl?.trim() || DEFAULT_MAP_STYLE_URL,
    theme: "dark",
    camera: {
      mode: reducedMotion ? "jump" : "flyTo",
      reducedMotion,
    },
  };
}
