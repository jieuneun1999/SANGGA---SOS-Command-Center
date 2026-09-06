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
      paint: { "background-color": "#030D15" },
    },
    {
      id: "landcover",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landcover",
      paint: { "fill-color": "#071923", "fill-opacity": 0.72 },
    },
    {
      id: "landuse-residential",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landuse",
      minzoom: 8,
      paint: { "fill-color": "#081A26", "fill-opacity": 0.62 },
    },
    {
      id: "landuse-park",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landuse",
      paint: { "fill-color": "#0A2730", "fill-opacity": 0.62 },
    },
    {
      id: "water",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "water",
      paint: { "fill-color": "#061F31", "fill-opacity": 0.94 },
    },
    {
      id: "waterway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "waterway",
      paint: {
        "line-color": "#0D506C",
        "line-opacity": 0.76,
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
        "fill-color": "#0B202C",
        "fill-outline-color": "#123544",
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0.3, 17, 0.76],
      },
    },
    {
      id: "road-casing",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 9,
      paint: {
        "line-color": "#06121B",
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
          "#3BADD1",
          ["primary", "secondary"],
          "#2B7695",
          ["tertiary", "minor"],
          "#24566B",
          "#1A4355",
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
        "line-color": "#7E647B",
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
        "line-color": "#20728D",
        "line-opacity": 0.72,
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
        "text-color": "#3D93AC",
        "text-halo-color": "#03111B",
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
        "text-color": "#6E9DAA",
        "text-halo-color": "#03111B",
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
        "text-color": "#B4D8DF",
        "text-halo-color": "#03111B",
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
