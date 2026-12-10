import type { FillExtrusionLayerSpecification, StyleSpecification } from "maplibre-gl";

export const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/dark";
export const OPENFREEMAP_TILEJSON_URL = "https://tiles.openfreemap.org/planet";
export const OPENFREEMAP_ATTRIBUTION =
  "© OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors";

/**
 * A small, local MapLibre style definition backed by OpenFreeMap's real
 * OpenMapTiles vector data. The source-layer names and glyph paths are
 * the same public schema documented by OpenFreeMap; only presentation colors
 * and a few label/road widths are tuned for the command-center ink palette.
 *
 * The report overlays remain local DOM/MapLibre markers. No report data is
 * sent to the tile provider.
 */
export const DEFAULT_MAP_STYLE: StyleSpecification = {
  version: 8,
  name: "SANGGA Command · OpenFreeMap dark",
  sources: {
    openmaptiles: {
      type: "vector",
      url: OPENFREEMAP_TILEJSON_URL,
      attribution: OPENFREEMAP_ATTRIBUTION,
    },
  },
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#080c12" },
    },
    {
      id: "landcover",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landcover",
      filter: ["in", ["get", "class"], ["literal", ["wood", "grass", "scrub"]]],
      paint: { "fill-color": "#0c1714", "fill-opacity": 0.55 },
    },
    {
      id: "landuse-residential",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landuse",
      minzoom: 8,
      filter: ["in", ["get", "class"], ["literal", ["residential", "commercial", "industrial"]]],
      paint: { "fill-color": "#0b121b", "fill-opacity": 0.6 },
    },
    {
      id: "landuse-park",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landuse",
      filter: ["in", ["get", "class"], ["literal", ["park", "recreation_ground", "garden", "cemetery"]]],
      paint: { "fill-color": "#0c1714", "fill-opacity": 0.7 },
    },
    {
      id: "water",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "water",
      paint: { "fill-color": "#0b1826", "fill-opacity": 1 },
    },
    {
      id: "waterway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "waterway",
      paint: {
        "line-color": "#1d3a52",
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
        "fill-color": "#111a25",
        "fill-outline-color": "#1a2635",
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0.34, 17, 0.72],
      },
    },
    {
      id: "road-casing",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 9,
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary"]]],
      paint: {
        "line-color": "#070a0f",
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
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service", "track", "path"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": [
          "match",
          ["get", "class"],
          ["motorway", "trunk"],
          "#3e5670",
          ["primary", "secondary"],
          "#2e4560",
          ["tertiary"],
          "#21324a",
          "#1a2838",
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.74, 13, 0.88, 18, 0.94],
        "line-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          9,
          0.35,
          13,
          ["match", ["get", "class"], ["motorway", "trunk"], 2.4, ["primary", "secondary"], 1.5, 0.65],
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
        "line-color": "#2e3845",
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
        "line-color": "#2a3c50",
        "line-opacity": 0.4,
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
        "symbol-placement": "line",
      },
      paint: {
        "text-color": "#5f86a6",
        "text-halo-color": "#080c12",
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
        "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 17, 12],
        "symbol-placement": "line",
        "symbol-spacing": 320,
      },
      paint: {
        "text-color": "#7f8fa2",
        "text-halo-color": "#080c12",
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
        "text-size": ["interpolate", ["linear"], ["zoom"], 10, 11, 13, 14, 16, 17],
        "text-allow-overlap": false,
      },
      paint: {
        "text-color": "#9aa9ba",
        "text-halo-color": "#080c12",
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

export type MapViewMode = "2d" | "perspective";

/** Narrowest map (not window) that still gets the 3D tilt; below this it stays flat. */
export const MIN_3D_MAP_WIDTH = 560;

export function getMapCameraPolicy(options: {
  viewportWidth: number;
  viewMode?: MapViewMode;
  zoom: number;
  reducedMotion: boolean;
}): MapCameraPolicy {
  const isNarrowViewport = options.viewportWidth < MIN_3D_MAP_WIDTH;
  const supportsFocusedPitch = !isNarrowViewport && options.viewMode === "perspective";

  if (options.reducedMotion || !supportsFocusedPitch) {
    return { pitch: 0, transition: "jump", duration: 0 };
  }

  return { pitch: 52, transition: "ease", duration: 700 };
}

export const BUILDING_EXTRUSION_LAYER_ID = "building-3d";

/** Extruded OpenMapTiles buildings, shown only while the map is in 3D. */
export const BUILDING_EXTRUSION_LAYER: FillExtrusionLayerSpecification = {
  id: BUILDING_EXTRUSION_LAYER_ID,
  type: "fill-extrusion",
  source: "openmaptiles",
  "source-layer": "building",
  minzoom: 13,
  layout: { visibility: "none" },
  paint: {
    "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, "#101a26", 40, "#16263a", 120, "#1d3550"],
    "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, ["coalesce", ["get", "render_height"], 6]],
    "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
    "fill-extrusion-opacity": 0.82,
  },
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
