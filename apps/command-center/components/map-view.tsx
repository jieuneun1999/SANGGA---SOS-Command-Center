"use client";

import { useEffect, useRef, useState } from "react";
import { Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { NavigationArrow } from "@phosphor-icons/react/dist/csr/NavigationArrow";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { StackSimple } from "@phosphor-icons/react/dist/csr/StackSimple";
import { Cube } from "@phosphor-icons/react/dist/csr/Cube";
import {
  AttributionControl,
  ErrorEvent,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl";

import {
  getAlertCoordinates,
  type OperationsAlert,
} from "../lib/operations-state";
import type {
  OperationsCoordinates,
  OperationsEvacuationCenter,
  OperationsHospital,
  OperationsResponder,
} from "../lib/operations-types";
import {
  getMapConfig,
  OPENFREEMAP_ATTRIBUTION,
  OPENFREEMAP_STYLE_URL,
} from "../lib/map-config";
import {
  QUEZON_CITY_BOUNDARY,
  QUEZON_CITY_BOUNDARY_FILL_LAYER_ID,
  QUEZON_CITY_BOUNDARY_LINE_LAYER_ID,
  QUEZON_CITY_BOUNDARY_METADATA,
  QUEZON_CITY_BOUNDARY_SOURCE_ID,
} from "../lib/quezon-city-boundary";

import styles from "./map-view.module.css";

export const SVG_MAP_WIDTH = 1000;
export const SVG_MAP_HEIGHT = 720;

/**
 * A deliberately fixed context window for the local fallback schematic.
 * Report coordinates remain unchanged; this box only controls their visual
 * projection when the real vector basemap cannot initialise.
 */
export const QC_MAP_BOUNDS = {
  minLongitude: 120.947,
  maxLongitude: 121.133,
  minLatitude: 14.602,
  maxLatitude: 14.788,
} as const;

export type ProjectedQcCoordinate = {
  x: number;
  y: number;
  inBounds: boolean;
};

export type FallbackMarkerKind =
  | "alert"
  | "responder"
  | "evacuation-center"
  | "hospital";

export type FallbackMarker = ProjectedQcCoordinate & {
  id: string;
  kind: FallbackMarkerKind;
  latitude: number;
  longitude: number;
};

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function projectQcCoordinate(coordinates: {
  latitude: number;
  longitude: number;
}): ProjectedQcCoordinate {
  const { latitude, longitude } = coordinates;
  const valid = Number.isFinite(latitude) && Number.isFinite(longitude);
  const safeLatitude = valid ? latitude : QC_MAP_BOUNDS.minLatitude;
  const safeLongitude = valid ? longitude : QC_MAP_BOUNDS.minLongitude;
  const longitudeRatio =
    (safeLongitude - QC_MAP_BOUNDS.minLongitude) /
    (QC_MAP_BOUNDS.maxLongitude - QC_MAP_BOUNDS.minLongitude);
  const latitudeRatio =
    (QC_MAP_BOUNDS.maxLatitude - safeLatitude) /
    (QC_MAP_BOUNDS.maxLatitude - QC_MAP_BOUNDS.minLatitude);

  return {
    x: clamp(longitudeRatio, 0, 1) * SVG_MAP_WIDTH,
    y: clamp(latitudeRatio, 0, 1) * SVG_MAP_HEIGHT,
    inBounds:
      valid &&
      longitude >= QC_MAP_BOUNDS.minLongitude &&
      longitude <= QC_MAP_BOUNDS.maxLongitude &&
      latitude >= QC_MAP_BOUNDS.minLatitude &&
      latitude <= QC_MAP_BOUNDS.maxLatitude,
  };
}

type LocalPoint = readonly [longitude: number, latitude: number];

const FALLBACK_WATER: readonly LocalPoint[] = [
  [120.947, 14.721],
  [120.985, 14.716],
  [121.018, 14.728],
  [121.056, 14.721],
  [121.093, 14.732],
  [121.133, 14.719],
  [121.133, 14.757],
  [121.094, 14.788],
  [120.947, 14.788],
];

const LOCAL_GRID_LONGITUDES = [
  120.957, 120.971, 120.985, 120.999, 121.013, 121.027, 121.041,
  121.055, 121.069, 121.083, 121.097, 121.111, 121.125,
];

const LOCAL_GRID_LATITUDES = [
  14.614, 14.628, 14.642, 14.656, 14.67, 14.684, 14.698, 14.712,
  14.726, 14.74, 14.754, 14.768, 14.782,
];

const LOCAL_DISTRICT_LINES: readonly (readonly LocalPoint[])[] = [
  [
    [120.947, 14.654],
    [121.133, 14.654],
  ],
  [
    [120.947, 14.702],
    [121.133, 14.702],
  ],
  [
    [120.987, 14.602],
    [120.989, 14.788],
  ],
  [
    [121.044, 14.602],
    [121.048, 14.788],
  ],
  [
    [121.088, 14.602],
    [121.084, 14.788],
  ],
];

const LOCAL_MAJOR_ROADS: readonly (readonly LocalPoint[])[] = [
  [
    [120.948, 14.674],
    [120.984, 14.672],
    [121.031, 14.681],
    [121.081, 14.687],
    [121.132, 14.689],
  ],
  [
    [120.958, 14.603],
    [120.978, 14.646],
    [121.016, 14.706],
    [121.017, 14.787],
  ],
  [
    [121.004, 14.603],
    [121.029, 14.657],
    [121.076, 14.717],
    [121.11, 14.787],
  ],
  [
    [121.069, 14.603],
    [121.069, 14.65],
    [121.081, 14.704],
    [121.106, 14.787],
  ],
  [
    [120.948, 14.718],
    [120.99, 14.718],
    [121.039, 14.699],
    [121.092, 14.71],
    [121.132, 14.716],
  ],
  [
    [120.95, 14.63],
    [120.997, 14.651],
    [121.054, 14.646],
    [121.132, 14.661],
  ],
  [
    [120.947, 14.754],
    [120.986, 14.748],
    [121.035, 14.756],
    [121.087, 14.748],
    [121.133, 14.759],
  ],
];

const LOCAL_MINOR_ROADS: readonly (readonly LocalPoint[])[] = [
  ...Array.from({ length: 16 }, (_, index): LocalPoint[] => {
    const longitude = 120.953 + index * 0.0115;
    return [
      [longitude, 14.606],
      [longitude + 0.004, 14.642],
      [longitude - 0.002, 14.681],
      [longitude + 0.005, 14.724],
      [longitude, 14.784],
    ];
  }),
  ...Array.from({ length: 13 }, (_, index): LocalPoint[] => {
    const latitude = 14.61 + index * 0.0135;
    return [
      [120.95, latitude],
      [120.982, latitude + 0.004],
      [121.017, latitude - 0.002],
      [121.054, latitude + 0.003],
      [121.092, latitude - 0.003],
      [121.13, latitude + 0.002],
    ];
  }),
];

const LOCAL_DISTRICT_LABELS: readonly {
  label: string;
  point: LocalPoint;
  city?: boolean;
}[] = [
  { label: "NOVALICHES", point: [120.975, 14.748] },
  { label: "BAGBAG", point: [121.001, 14.706] },
  { label: "BATASAN HILLS", point: [121.098, 14.727] },
  { label: "COMMONWEALTH", point: [121.116, 14.681] },
  { label: "DILIMAN", point: [121.054, 14.665] },
  { label: "KAMUNING", point: [121.041, 14.626] },
  { label: "CUBAO", point: [121.071, 14.619] },
  { label: "QUEZON CITY", point: [121.041, 14.694], city: true },
];

function projectLocalPoint(point: LocalPoint): ProjectedQcCoordinate {
  return projectQcCoordinate({ latitude: point[1], longitude: point[0] });
}

function svgPoint(point: LocalPoint): string {
  const projected = projectLocalPoint(point);
  return `${projected.x.toFixed(2)},${projected.y.toFixed(2)}`;
}

function svgPath(points: readonly LocalPoint[]): string {
  return points.map(svgPoint).join(" ");
}

function markerStyle(position: ProjectedQcCoordinate): {
  left: string;
  top: string;
} {
  return {
    left: `${(position.x / SVG_MAP_WIDTH) * 100}%`,
    top: `${(position.y / SVG_MAP_HEIGHT) * 100}%`,
  };
}

export function prepareFallbackMarker(
  id: string,
  kind: FallbackMarkerKind,
  coordinates: OperationsCoordinates | undefined,
): FallbackMarker | null {
  if (!validCoordinates(coordinates)) return null;
  return {
    id,
    kind,
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    ...projectQcCoordinate(coordinates),
  };
}

export type MapViewProps = {
  alerts: OperationsAlert[];
  responders: OperationsResponder[];
  evacuationCenters: OperationsEvacuationCenter[];
  hospitals: OperationsHospital[];
  selectedAlertId: string | null;
  newAlertIds: string[];
  layers: {
    responders: boolean;
    evacuationCenters: boolean;
    hospitals: boolean;
  };
  onSelectAlert: (alertId: string) => void;
};

const REFERENCE_MAP_WIDTH = 970;

function responsiveQcZoom(containerWidth: number, baseZoom: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= REFERENCE_MAP_WIDTH) {
    return baseZoom;
  }
  return Math.min(baseZoom + 2.25, baseZoom + Math.log2(containerWidth / REFERENCE_MAP_WIDTH));
}

type LayerName = "responders" | "evacuationCenters" | "hospitals";

function validCoordinates(
  coordinates: OperationsCoordinates | undefined,
): coordinates is { latitude: number; longitude: number } {
  return (
    coordinates?.latitude !== null &&
    coordinates?.latitude !== undefined &&
    coordinates?.longitude !== null &&
    coordinates?.longitude !== undefined &&
    Number.isFinite(coordinates.latitude) &&
    Number.isFinite(coordinates.longitude)
  );
}

export type SelectionTransition = "initialize" | "animate" | "none";

export function getSelectionTransition(
  hasInitializedMapView: boolean,
  previousSelectedAlertId: string | null,
  nextSelectedAlertId: string | null,
): SelectionTransition {
  if (!hasInitializedMapView) return "initialize";
  if (!nextSelectedAlertId || previousSelectedAlertId === nextSelectedAlertId) {
    return "none";
  }
  return "animate";
}

export type SelectionCameraTarget = {
  center: [number, number];
  zoom: number;
};

export function getSelectionCameraTarget(
  alert: OperationsAlert,
  currentZoom: number,
): SelectionCameraTarget | null {
  const coordinates = getAlertCoordinates(alert);
  if (!validCoordinates(coordinates)) return null;
  return {
    center: [coordinates.longitude, coordinates.latitude],
    zoom: Math.min(16, Math.max(currentZoom, 14)),
  };
}

type MarkerOffset = [number, number];

function coordinateKey(coordinates: { latitude: number; longitude: number }): string {
  return `${coordinates.latitude.toFixed(5)}:${coordinates.longitude.toFixed(5)}`;
}

function duplicateMarkerOffset(rank: number, total: number): MarkerOffset {
  if (total < 2) return [0, 0];
  const offsets: MarkerOffset[] = [
    [0, 0],
    [-9, -6],
    [9, -6],
    [-9, 6],
    [9, 6],
    [0, 12],
    [0, -12],
    [-15, 0],
    [15, 0],
  ];
  return offsets[rank % offsets.length];
}

function emergencyLabel(type: string): string {
  const labels: Record<string, string> = {
    FIRE: "FIRE",
    FLOOD: "FLOOD",
    MEDICAL: "MED",
    TRAPPED: "TRAPPED",
    SUPPLIES: "SUPPLY",
    OTHER: "OTHER",
  };
  return labels[type.toUpperCase()] ?? "SOS";
}

function markerGlyphMarkup(label: string): string {
  const glyphs: Record<string, string> = {
    FIRE: '<path d="M12 2.7c.5 2.3-.8 3.5-2.1 4.8-1.5 1.4-2.9 2.9-2.9 5.5A5 5 0 0 0 12 18a5 5 0 0 0 5-5c0-1.8-.8-3.5-2.6-5.2.1 2.1-.7 3.1-1.5 3.8.3-2.8-.4-5.8-.9-8.9Z" fill="currentColor"/><path d="M9.6 17.6c.1-1.9 1.2-2.9 2.3-4.1.8 1.1 1.2 2.2.9 3.5-.2.8-.6 1.4-1.2 1.8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.2"/>',
    FLOOD: '<path d="M3 8c1.6 1.4 3.1 1.4 4.7 0 1.6-1.4 3.1-1.4 4.7 0 1.6 1.4 3.1 1.4 4.7 0 1.6-1.4 3.1-1.4 4.7 0" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"/><path d="M3 14c1.6 1.4 3.1 1.4 4.7 0 1.6-1.4 3.1-1.4 4.7 0 1.6 1.4 3.1 1.4 4.7 0 1.6-1.4 3.1-1.4 4.7 0" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"/>',
    MED: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3"/>',
    TRAPPED: '<path d="m12 4 8 15H4L12 4Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2"/><path d="M12 9v4" stroke="currentColor" stroke-linecap="round" stroke-width="2"/><circle cx="12" cy="16" fill="currentColor" r="1"/>',
    SUPPLY: '<path d="m5 8 7-4 7 4v9l-7 3-7-3V8Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"/><path d="m5 8 7 4 7-4M12 12v8" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5"/>',
    OTHER: '<circle cx="12" cy="12" fill="currentColor" r="3"/>',
    R: '<path d="M5 18 18 5M9 5h9v9" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/>',
    E: '<path d="m4 10 8-6 8 6v9H4v-9Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/><path d="M9 19v-5h6v5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    H: '<path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.8"/>',
  };
  return glyphs[label] ?? glyphs.OTHER;
}

function appendMarkerText(element: HTMLElement, label: string): void {
  const glyph = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  glyph.setAttribute("class", styles.markerGlyph);
  glyph.setAttribute("viewBox", "0 0 24 24");
  glyph.setAttribute("aria-hidden", "true");
  glyph.setAttribute("focusable", "false");
  glyph.innerHTML = markerGlyphMarkup(label);
  element.appendChild(glyph);

  const text = document.createElement("span");
  text.className = styles.markerLabel;
  text.setAttribute("aria-hidden", "true");
  text.textContent = label;
  element.appendChild(text);
}

function MarkerGlyph({ label }: { label: string }) {
  return (
    <svg
      className={styles.markerGlyph}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: markerGlyphMarkup(label) }}
    />
  );
}

function createAlertMarker(
  alert: OperationsAlert,
  isNew: boolean,
  reducedMotion: boolean,
  onSelectAlert: (alertId: string) => void,
): HTMLElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = [
    styles.alertMarker,
    styles[`marker${alert.emergencyType.toUpperCase()}`],
    alert.status === "RECEIVED"
      ? styles.markerStatusReceived
      : styles.markerStatusVerified,
    isNew && !reducedMotion ? styles.markerPulse : "",
  ]
    .filter(Boolean)
    .join(" ");
  const label = emergencyLabel(alert.emergencyType);
  element.setAttribute(
    "aria-label",
    `${label} SOS ${alert.reference}; ${alert.status.toLowerCase()}`,
  );
  element.title = `${label} · ${alert.reference}`;
  appendMarkerText(element, label);
  const activate = () => onSelectAlert(alert.id);
  element.addEventListener("click", activate);
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate();
    }
  });
  return element;
}

export function syncSelectedAlertMarker(
  markers: ReadonlyMap<string, Pick<Marker, "getElement">>,
  selectedAlertId: string | null,
  selectedClassName: string,
): void {
  for (const [key, marker] of markers) {
    if (!key.startsWith("alert:")) continue;

    const element = marker.getElement();
    const isSelected =
      selectedAlertId !== null && key === `alert:${selectedAlertId}`;
    element.classList.toggle(selectedClassName, isSelected);
    if (isSelected) {
      element.setAttribute("aria-current", "true");
    } else {
      element.removeAttribute("aria-current");
    }
  }
}

function createOverlayMarker(
  kind: LayerName,
  label: string,
  description: string,
): HTMLElement {
  const element = document.createElement("div");
  element.className = `${styles.overlayMarker} ${styles[`overlay${kind}`]}`;
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", description);
  element.title = description;
  appendMarkerText(element, label);
  return element;
}

type LocalSchematicMapProps = Pick<
  MapViewProps,
  | "alerts"
  | "responders"
  | "evacuationCenters"
  | "hospitals"
  | "selectedAlertId"
  | "newAlertIds"
  | "layers"
  | "onSelectAlert"
> & {
  reducedMotion: boolean;
  mapReady: boolean;
};

/**
 * This is an explicitly labelled local fallback for browsers that cannot load
 * the real OpenFreeMap vector basemap. It is never rendered over a ready map.
 */
function FallbackSchematicMap({
  alerts,
  responders,
  evacuationCenters,
  hospitals,
  selectedAlertId,
  newAlertIds,
  layers,
  onSelectAlert,
  reducedMotion,
  mapReady,
}: LocalSchematicMapProps) {
  return (
    <div
      className={styles.fallbackMap}
      role="region"
      aria-label="Quezon City operations map"
      aria-hidden={mapReady}
    >
      <svg
        className={styles.fallbackSvg}
        viewBox={`0 0 ${SVG_MAP_WIDTH} ${SVG_MAP_HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Quezon City operations street map with districts and road network"
      >
        <title>Quezon City operations street-map context</title>
        <rect
          className={styles.fallbackBackground}
          x="0"
          y="0"
          width={SVG_MAP_WIDTH}
          height={SVG_MAP_HEIGHT}
        />
        <g className={styles.fallbackGrid} aria-hidden="true">
          {LOCAL_GRID_LONGITUDES.map((longitude) => {
            const top = projectQcCoordinate({
              latitude: QC_MAP_BOUNDS.maxLatitude,
              longitude,
            });
            const bottom = projectQcCoordinate({
              latitude: QC_MAP_BOUNDS.minLatitude,
              longitude,
            });
            return (
              <line
                key={`grid-longitude-${longitude}`}
                x1={top.x}
                y1={top.y}
                x2={bottom.x}
                y2={bottom.y}
              />
            );
          })}
          {LOCAL_GRID_LATITUDES.map((latitude) => {
            const left = projectQcCoordinate({
              latitude,
              longitude: QC_MAP_BOUNDS.minLongitude,
            });
            const right = projectQcCoordinate({
              latitude,
              longitude: QC_MAP_BOUNDS.maxLongitude,
            });
            return (
              <line
                key={`grid-latitude-${latitude}`}
                x1={left.x}
                y1={left.y}
                x2={right.x}
                y2={right.y}
              />
            );
          })}
        </g>
        <polygon
          className={styles.fallbackWater}
           points={svgPath(FALLBACK_WATER)}
          aria-hidden="true"
        />
        <g className={styles.fallbackDistricts} aria-hidden="true">
          {LOCAL_DISTRICT_LINES.map((line, index) => (
            <polyline
              key={`district-line-${index}`}
              className={styles.fallbackDistrict}
              points={svgPath(line)}
            />
          ))}
        </g>
        <g className={styles.fallbackMinorRoads} aria-hidden="true">
          {LOCAL_MINOR_ROADS.map((road, index) => (
            <polyline
              key={`minor-road-${index}`}
              className={styles.fallbackMinorRoad}
              points={svgPath(road)}
            />
          ))}
        </g>
        <g className={styles.fallbackMajorRoads} aria-hidden="true">
          {LOCAL_MAJOR_ROADS.map((road, index) => (
            <polyline
              key={`major-road-${index}`}
              className={styles.fallbackMajorRoad}
              points={svgPath(road)}
            />
          ))}
        </g>
        <g className={styles.fallbackLabels} aria-hidden="true">
          {LOCAL_DISTRICT_LABELS.map(({ label, point, city }) => {
            const position = projectLocalPoint(point);
            return (
              <text
                key={label}
                className={city ? styles.fallbackCityLabel : styles.fallbackLabel}
                x={position.x}
                y={position.y}
                dominantBaseline="middle"
              >
                {label}
              </text>
            );
          })}
          <text
            className={styles.fallbackCoordinateLabel}
            x="18"
            y="22"
            dominantBaseline="middle"
          >
            14.78°N / 120.95°E
          </text>
          <text
            className={styles.fallbackCoordinateLabel}
            x={SVG_MAP_WIDTH - 18}
            y={SVG_MAP_HEIGHT - 18}
            dominantBaseline="middle"
            textAnchor="end"
          >
            14.60°N / 121.13°E
          </text>
        </g>
      </svg>

      <div
        className={styles.fallbackMarkerLayer}
        role="group"
         aria-label="Map markers and exact report locations"
      >
        {alerts.map((alert) => {
          const coordinates = getAlertCoordinates(alert);
          const marker = prepareFallbackMarker(alert.id, "alert", coordinates);
          if (!marker) return null;
          const position = marker;
          const label = emergencyLabel(alert.emergencyType);
          const selected = alert.id === selectedAlertId;
          const isNew =
            newAlertIds.includes(alert.id) || alert.status === "RECEIVED";
          const markerType = alert.emergencyType.toUpperCase();
          return (
            <button
              key={`fallback-alert-${alert.id}`}
              type="button"
              className={[
                styles.alertMarker,
                styles.fallbackMarker,
                styles[`marker${markerType}`],
                alert.status === "RECEIVED"
                  ? styles.markerStatusReceived
                  : styles.markerStatusVerified,
                selected ? styles.markerSelected : "",
                isNew && !reducedMotion ? styles.markerPulse : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={markerStyle(position)}
              data-map-marker="alert"
              data-alert-id={alert.id}
              data-latitude={String(coordinates.latitude)}
              data-longitude={String(coordinates.longitude)}
              data-in-bounds={String(position.inBounds)}
              aria-label={`${label} SOS ${alert.reference}; ${alert.status.toLowerCase()}; exact coordinates ${coordinates.latitude}, ${coordinates.longitude}`}
              title={`${label} · ${alert.reference} · ${alert.status}`}
              onClick={() => onSelectAlert(alert.id)}
            >
              <MarkerGlyph label={label} />
              <span className={styles.markerLabel}>{label}</span>
            </button>
          );
        })}

        {layers.responders &&
          responders.map((responder) => {
            const marker = prepareFallbackMarker(
              responder.id,
              "responder",
              responder.coordinates,
            );
            if (!marker) return null;
            const position = marker;
            const label = responder.vehicleCode?.slice(-2) || "R";
            const description = `${responder.teamName || responder.teamCode || "Response asset"} · ${responder.status.toLowerCase()}`;
            return (
              <div
                key={`fallback-responder-${responder.id}`}
                className={`${styles.overlayMarker} ${styles.fallbackOverlayMarker} ${styles.overlayresponders}`}
                style={markerStyle(position)}
                role="img"
                aria-label={`${description}; exact coordinates ${responder.coordinates.latitude}, ${responder.coordinates.longitude}`}
                title={description}
                data-map-marker="responder"
                data-latitude={String(responder.coordinates.latitude)}
                data-longitude={String(responder.coordinates.longitude)}
                data-in-bounds={String(position.inBounds)}
              >
                <MarkerGlyph label="R" />
                <span className={styles.markerLabel}>{label}</span>
              </div>
            );
          })}

        {layers.evacuationCenters &&
          evacuationCenters.map((center) => {
            const marker = prepareFallbackMarker(
              center.id,
              "evacuation-center",
              center.coordinates,
            );
            if (!marker) return null;
            const position = marker;
            const description = `${center.name || center.code || "Evacuation site"} · ${center.statusLabel || center.status || "status unknown"}`;
            return (
              <div
                key={`fallback-center-${center.id}`}
                className={`${styles.overlayMarker} ${styles.fallbackOverlayMarker} ${styles.overlayevacuationCenters}`}
                style={markerStyle(position)}
                role="img"
                aria-label={`${description}; exact coordinates ${center.coordinates.latitude}, ${center.coordinates.longitude}`}
                title={description}
                data-map-marker="evacuation-center"
                data-latitude={String(center.coordinates.latitude)}
                data-longitude={String(center.coordinates.longitude)}
                data-in-bounds={String(position.inBounds)}
              >
                <MarkerGlyph label="E" />
                <span className={styles.markerLabel}>E</span>
              </div>
            );
          })}

        {layers.hospitals &&
          hospitals.map((hospital) => {
            const marker = prepareFallbackMarker(
              hospital.id,
              "hospital",
              hospital.coordinates,
            );
            if (!marker) return null;
            const position = marker;
            const description = `${hospital.name || hospital.code || "Hospital"} · ${hospital.status || "status unknown"}`;
            return (
              <div
                key={`fallback-hospital-${hospital.id}`}
                className={`${styles.overlayMarker} ${styles.fallbackOverlayMarker} ${styles.overlayhospitals}`}
                style={markerStyle(position)}
                role="img"
                aria-label={`${description}; exact coordinates ${hospital.coordinates.latitude}, ${hospital.coordinates.longitude}`}
                title={description}
                data-map-marker="hospital"
                data-latitude={String(hospital.coordinates.latitude)}
                data-longitude={String(hospital.coordinates.longitude)}
                data-in-bounds={String(position.inBounds)}
              >
                <MarkerGlyph label="H" />
                <span className={styles.markerLabel}>H</span>
              </div>
            );
          })}
      </div>

    </div>
  );
}

export default function MapView({
  alerts,
  responders,
  evacuationCenters,
  hospitals,
  selectedAlertId,
  newAlertIds,
  layers,
  onSelectAlert,
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRefs = useRef<Map<string, Marker>>(new Map());
  const configRef = useRef<ReturnType<typeof getMapConfig> | null>(null);
  const mapReadyRef = useRef(false);
  const cameraSelectionRef = useRef<string | null>(null);
  const initialCameraStateRef = useRef(false);
  const selectedAlertIdRef = useRef<string | null>(selectedAlertId);
  const [mapReady, setMapReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [is3d, setIs3d] = useState(false);

  useEffect(() => {
    const mapContainer = mapContainerRef.current;
    if (!mapContainer) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setReducedMotion(prefersReducedMotion);
    // OpenFreeMap's maintained dark style is the runtime default. The local
    // StyleSpecification remains available from map-config for deterministic
    // consumers/tests, but the hosted style keeps source/layer/font metadata
    // in lockstep with the public vector tiles so MapLibre can finish loading.
    const configuredStyle =
      process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim() || OPENFREEMAP_STYLE_URL;
    const config = getMapConfig(configuredStyle, {
      reducedMotion: prefersReducedMotion,
    });
    configRef.current = config;

    // Next's client bundle does not publish MapLibre's sibling worker module
    // at the URL inferred from import.meta.url. Point MapLibre at the matching
    // versioned worker artifact so vector tiles can be parsed in a real worker
    // while keeping the immediate local schematic underneath during startup.
    const mapLibreWorkerFile =
      process.env.NODE_ENV === "production"
        ? "maplibre-gl-worker.mjs"
        : "maplibre-gl-worker-dev.mjs";
    setWorkerUrl(
      `https://unpkg.com/maplibre-gl@6.6.0/dist/${mapLibreWorkerFile}`,
    );

    const map = new MapLibreMap({
      container: mapContainer,
      center: config.center,
      zoom: responsiveQcZoom(mapContainer.clientWidth, config.zoom),
      style: config.style,
      attributionControl: false,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: true }), "top-right");
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: OPENFREEMAP_ATTRIBUTION,
      }),
      "bottom-right",
    );
    const addQuezonCityBoundary = () => {
      if (map.getSource(QUEZON_CITY_BOUNDARY_SOURCE_ID)) return;

      map.addSource(QUEZON_CITY_BOUNDARY_SOURCE_ID, {
        type: "geojson",
        data: QUEZON_CITY_BOUNDARY,
        attribution: QUEZON_CITY_BOUNDARY_METADATA.attribution,
      });
      map.addLayer({
        id: QUEZON_CITY_BOUNDARY_FILL_LAYER_ID,
        type: "fill",
        source: QUEZON_CITY_BOUNDARY_SOURCE_ID,
        paint: {
          "fill-color": "#0b273d",
          "fill-opacity": 0.045,
        },
      });
      map.addLayer({
        id: QUEZON_CITY_BOUNDARY_LINE_LAYER_ID,
        type: "line",
        source: QUEZON_CITY_BOUNDARY_SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": "#20728d",
          "line-opacity": 0.72,
          "line-dasharray": [2, 1.5],
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            8,
            1,
            13,
            1.6,
            18,
            3.2,
          ],
        },
      });
    };
    const markReady = () => {
      if (mapReadyRef.current) return;
      const canvas = map.getCanvas();
      const hasRenderedStreetMap =
        map.isStyleLoaded() && map.areTilesLoaded() && map.loaded();
      if (
        !hasRenderedStreetMap ||
        canvas.width === 0 ||
        canvas.height === 0
      )
        return;
      mapReadyRef.current = true;
      setMapReady(true);
      map.resize();
    };
    const reportMapError = (event: ErrorEvent) => {
      console.error("[ResQCity] MapLibre error", event.error);
    };
    map.on("error", reportMapError);
    map.on("style.load", addQuezonCityBoundary);
    map.on("load", markReady);
    // `idle` is the reliable readiness signal when a style is fetched from a
    // URL. A final render check covers browsers where the initial load event
    // races the worker's first completed frame without exposing a blank map.
    map.on("idle", markReady);
    map.on("render", markReady);
    const markers = markerRefs.current;

    return () => {
      map.off("load", markReady);
      map.off("style.load", addQuezonCityBoundary);
      map.off("idle", markReady);
      map.off("render", markReady);
      map.off("error", reportMapError);
      markers.forEach((marker) => marker.remove());
      markers.clear();
      map.remove();
      mapRef.current = null;
      configRef.current = null;
      mapReadyRef.current = false;
      cameraSelectionRef.current = null;
      initialCameraStateRef.current = false;
      setMapReady(false);
      setReducedMotion(false);
      setIs3d(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const resizeMap = () => {
      map.resize();
      const config = configRef.current;
      if (!config || map.isMoving()) return;
      const zoom = responsiveQcZoom(map.getContainer().clientWidth, config.zoom);
      if (Math.abs(map.getZoom() - zoom) > 0.15) {
        map.jumpTo({ zoom });
      }
    };
    window.addEventListener("resize", resizeMap);
    return () => window.removeEventListener("resize", resizeMap);
  }, [mapReady]);

  useEffect(() => {
    selectedAlertIdRef.current = selectedAlertId;
  }, [selectedAlertId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markerRefs.current.forEach((marker) => marker.remove());
    markerRefs.current.clear();
    const reducedMotion = configRef.current?.camera.reducedMotion ?? false;
    const duplicateCounts = new Map<string, number>();
    for (const alert of alerts) {
      const coordinates = getAlertCoordinates(alert);
      if (validCoordinates(coordinates)) {
        const key = coordinateKey(coordinates);
        duplicateCounts.set(key, (duplicateCounts.get(key) ?? 0) + 1);
      }
    }
    const duplicateRanks = new Map<string, number>();

    for (const alert of alerts) {
      const coordinates = getAlertCoordinates(alert);
      if (!validCoordinates(coordinates)) continue;
      const key = coordinateKey(coordinates);
      const rank = duplicateRanks.get(key) ?? 0;
      duplicateRanks.set(key, rank + 1);
      const marker = new Marker({
        element: createAlertMarker(
          alert,
          newAlertIds.includes(alert.id) || alert.status === "RECEIVED",
          reducedMotion,
          onSelectAlert,
        ),
        anchor: "center",
        offset: duplicateMarkerOffset(rank, duplicateCounts.get(key) ?? 0),
      })
        .setLngLat([coordinates.longitude, coordinates.latitude])
        .addTo(map);
      markerRefs.current.set(`alert:${alert.id}`, marker);
    }

    if (layers.responders) {
      for (const responder of responders) {
        if (!validCoordinates(responder.coordinates)) continue;
        const label = responder.vehicleCode?.slice(-2) || "R";
        const marker = new Marker({
          element: createOverlayMarker(
            "responders",
            label,
            `${responder.teamName || responder.teamCode || "Response asset"} · ${responder.status.toLowerCase()}`,
          ),
          anchor: "center",
        })
          .setLngLat([
            responder.coordinates.longitude,
            responder.coordinates.latitude,
          ])
          .addTo(map);
        markerRefs.current.set(`responder:${responder.id}`, marker);
      }
    }

    if (layers.evacuationCenters) {
      for (const center of evacuationCenters) {
        if (!validCoordinates(center.coordinates)) continue;
        const marker = new Marker({
          element: createOverlayMarker(
            "evacuationCenters",
            "E",
            `${center.name || center.code || "Evacuation site"} · ${center.statusLabel || center.status || "status unknown"}`,
          ),
          anchor: "center",
        })
          .setLngLat([
            center.coordinates.longitude,
            center.coordinates.latitude,
          ])
          .addTo(map);
        markerRefs.current.set(`center:${center.id}`, marker);
      }
    }

    if (layers.hospitals) {
      for (const hospital of hospitals) {
        if (!validCoordinates(hospital.coordinates)) continue;
        const marker = new Marker({
          element: createOverlayMarker(
            "hospitals",
            "H",
            `${hospital.name || hospital.code || "Hospital"} · ${hospital.status || "status unknown"}`,
          ),
          anchor: "center",
        })
          .setLngLat([
            hospital.coordinates.longitude,
            hospital.coordinates.latitude,
          ])
          .addTo(map);
        markerRefs.current.set(`hospital:${hospital.id}`, marker);
      }
    }

    // A snapshot/layer refresh can rebuild the marker set while the selected
    // report remains unchanged. Apply the current class to the new elements
    // here without making selectedAlertId a marker-building dependency.
    syncSelectedAlertMarker(
      markerRefs.current,
      selectedAlertIdRef.current,
      styles.markerSelected,
    );
  }, [
    alerts,
    evacuationCenters,
    hospitals,
    layers,
    mapReady,
    newAlertIds,
    onSelectAlert,
    responders,
  ]);

  useEffect(() => {
    if (!mapReady) return;

    syncSelectedAlertMarker(
      markerRefs.current,
      selectedAlertId,
      styles.markerSelected,
    );
  }, [mapReady, selectedAlertId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const transition = getSelectionTransition(
      initialCameraStateRef.current,
      cameraSelectionRef.current,
      selectedAlertId,
    );

    if (!initialCameraStateRef.current) {
      initialCameraStateRef.current = true;
      cameraSelectionRef.current = selectedAlertId;
      return;
    }

    if (!selectedAlertId) {
      cameraSelectionRef.current = null;
      return;
    }

    if (transition !== "animate") return;

    cameraSelectionRef.current = selectedAlertId;
    const selectedAlert = alerts.find((alert) => alert.id === selectedAlertId);
    if (!selectedAlert) return;

    const target = getSelectionCameraTarget(selectedAlert, map.getZoom());
    if (!target) return;

    if (configRef.current?.camera.reducedMotion) {
      map.jumpTo(target);
    } else {
      map.flyTo({ ...target, duration: 450, essential: true });
    }
  }, [alerts, mapReady, selectedAlertId]);

  return (
    <div className={styles.mapSurface}>
      <FallbackSchematicMap
        alerts={alerts}
        responders={responders}
        evacuationCenters={evacuationCenters}
        hospitals={hospitals}
        selectedAlertId={selectedAlertId}
        newAlertIds={newAlertIds}
        layers={layers}
        onSelectAlert={onSelectAlert}
        reducedMotion={reducedMotion}
        mapReady={mapReady}
      />
      <div
        ref={mapContainerRef}
        className={`${styles.map} ${mapReady ? styles.mapEnhanced : ""}`}
        role="application"
        aria-label="Interactive Quezon City operations map"
        aria-hidden={!mapReady}
      />
      <div className={styles.mapControls} role="group" aria-label="Map controls">
        <button
          type="button"
          aria-label="Toggle 3D map view"
          title="Toggle 3D map view"
          aria-pressed={is3d}
          onClick={() => {
            const map = mapRef.current;
            if (!map) return;
            const pitch = map.getPitch() > 5 ? 0 : 38;
            setIs3d(pitch > 5);
            if (configRef.current?.camera.reducedMotion) {
              map.jumpTo({ pitch });
            } else {
              map.easeTo({ pitch, duration: 280 });
            }
          }}
        >
          <Cube size={15} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() => mapRef.current?.zoomIn({ duration: reducedMotion ? 0 : 260 })}
        >
          <Plus size={16} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() => mapRef.current?.zoomOut({ duration: reducedMotion ? 0 : 260 })}
        >
          <Minus size={16} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Recenter Quezon City map"
          title="Recenter Quezon City map"
          onClick={() => {
            const map = mapRef.current;
            const config = configRef.current;
            if (!map) return;
            if (config) {
              const camera = {
                center: config.center,
                zoom: responsiveQcZoom(map.getContainer().clientWidth, config.zoom),
                bearing: 0,
                pitch: 0,
              };
              setIs3d(false);
              if (config.camera.reducedMotion) {
                map.jumpTo(camera);
              } else {
                map.flyTo({ ...camera, duration: 420, essential: true });
              }
              return;
            }
            map.resetNorth({ duration: reducedMotion ? 0 : 260 });
          }}
        >
          <NavigationArrow size={15} weight="bold" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Layer filters are shown below" title="Layer filters are shown below" disabled>
          <StackSimple size={15} weight="bold" aria-hidden="true" />
        </button>
      </div>
      <div className={styles.mapLegendPanel} aria-label="Map legend">
        <strong>MAP LEGEND</strong>
        <span><i className={styles.legendIncidentMarker} /> Active incident</span>
        <span><i className={styles.legendIncomingMarker} /> Incoming report</span>
        <span><i className={styles.legendMedicalMarker} /> Medical emergency</span>
        <span><i className={styles.legendFacilityMarker} /> Response facility</span>
      </div>
      <div className={styles.mapStatus} role="status" aria-live="polite">
        <span>
          QUEZON CITY OPERATIONS · EXACT REPORT COORDINATES
        </span>
        <span className={styles.mapStatusDetail}>
          {mapReady
            ? "OpenStreetMap vector data · response overlays"
            : "Response overlays · city map context"}
        </span>
      </div>
    </div>
  );
}
