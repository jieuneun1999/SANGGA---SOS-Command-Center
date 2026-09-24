"use client";

import { useEffect, useRef, useState } from "react";
import { Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { NavigationArrow } from "@phosphor-icons/react/dist/csr/NavigationArrow";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { StackSimple } from "@phosphor-icons/react/dist/csr/StackSimple";
import {
  AttributionControl,
  ErrorEvent,
  GeoJSONSource,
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
import { getHospitalStatusLabel } from "../lib/facilities-workspace-model";
import {
  getMapConfig,
  getMapCameraPolicy,
  OPENFREEMAP_ATTRIBUTION,
  OPENFREEMAP_STYLE_URL,
} from "../lib/map-config";
import {
  EMPTY_OPERATIONAL_LINKS,
  type OperationalLinks,
} from "../lib/operational-links";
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
  operationalLinks?: OperationalLinks;
  onSelectAlert?: (alertId: string) => void;
  markerSemantics?: AlertMarkerSemantics;
  legendMode?: MapLegendMode;
  presentation?: "full" | "preview";
};

type AttributionDisclosureElement = Pick<HTMLElement, "removeAttribute"> & {
  classList: Pick<DOMTokenList, "remove">;
};

export function collapseCompactAttributionDisclosure(
  container: AttributionDisclosureElement,
): void {
  container.classList.remove("maplibregl-compact-show");
  container.removeAttribute("open");
}

class PreviewAttributionControl extends AttributionControl {
  override onAdd(map: MapLibreMap): HTMLElement {
    const container = super.onAdd(map);
    collapseCompactAttributionDisclosure(container);
    return container;
  }
}

export type AlertMarkerSemantics = {
  noun: "SOS" | "incident";
  interactive: boolean;
};

export type MapLegendMode = "operations" | "facilities";

export const DEFAULT_ALERT_MARKER_SEMANTICS: AlertMarkerSemantics = {
  noun: "SOS",
  interactive: true,
};

export const OPERATIONAL_LINK_SOURCE_ID = "resqcity-operational-links";
export const OPERATIONAL_LINK_HALO_LAYER_ID = "resqcity-operational-links-halo";
export const OPERATIONAL_LINK_LAYER_ID = "resqcity-operational-links-assigned";

export function MapLoadingSurface({ mapReady }: { mapReady: boolean }) {
  return (
    <div
      className={`${styles.mapLoadingSurface} ${mapReady ? styles.mapLoadingSurfaceReady : ""}`}
      role="status"
      aria-live="polite"
      aria-hidden={mapReady}
      data-map-loading-state={mapReady ? "ready" : "initializing"}
    >
      <div className={styles.mapLoadingContent}>
        <span className={styles.mapLoadingSignal} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <strong>INITIALIZING LIVE MAP</strong>
        <p>Loading verified map context and response layers.</p>
      </div>
    </div>
  );
}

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

export const WOOD_PATTERN_IMAGE_ID = "wood-pattern";

type MissingStyleImageMap = {
  addImage: (
    id: string,
    image: { width: number; height: number; data: Uint8Array },
  ) => unknown;
  hasImage: (id: string) => boolean;
  setMissingStyleImageResolver: (
    resolver: ((id: string) => void | Promise<void>) | null,
  ) => unknown;
};

export function installMissingStyleImageResolver(
  map: MissingStyleImageMap,
): () => void {
  const resolver = (id: string) => {
    if (id !== WOOD_PATTERN_IMAGE_ID || map.hasImage(id)) return;
    map.addImage(id, {
      width: 1,
      height: 1,
      data: new Uint8Array(4),
    });
  };
  map.setMissingStyleImageResolver(resolver);
  return () => map.setMissingStyleImageResolver(null);
}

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

export type AlertMarkerPresentation = {
  noun: AlertMarkerSemantics["noun"];
  accessibleName: string;
  title: string;
  interactive: boolean;
};

export function getAlertMarkerPresentation(
  alert: OperationsAlert,
  semantics: AlertMarkerSemantics = DEFAULT_ALERT_MARKER_SEMANTICS,
): AlertMarkerPresentation {
  const label = emergencyLabel(alert.emergencyType);
  return {
    noun: semantics.noun,
    accessibleName: `${label} ${semantics.noun} ${alert.reference}; ${alert.status.toLowerCase()}`,
    title: semantics.noun === "SOS"
      ? `${label} · ${alert.reference}`
      : `${label} ${semantics.noun} · ${alert.reference}`,
    interactive: semantics.interactive,
  };
}

function createAlertMarker(
  alert: OperationsAlert,
  isNew: boolean,
  reducedMotion: boolean,
  onSelectAlert: ((alertId: string) => void) | undefined,
  semantics: AlertMarkerSemantics,
): HTMLElement {
  const element = document.createElement(semantics.interactive ? "button" : "div");
  if (semantics.interactive) (element as HTMLButtonElement).type = "button";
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
  const presentation = getAlertMarkerPresentation(alert, semantics);
  element.setAttribute("aria-label", presentation.accessibleName);
  element.title = presentation.title;
  if (!semantics.interactive) element.setAttribute("role", "img");
  appendMarkerText(element, emergencyLabel(alert.emergencyType));
  if (semantics.interactive && onSelectAlert) {
    const button = element as HTMLButtonElement;
    const activate = () => onSelectAlert(alert.id);
    button.addEventListener("click", activate);
    button.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        activate();
      }
    });
  }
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

export function getHospitalMarkerLabel(hospital: OperationsHospital): string {
  const name = hospital.name?.trim() || hospital.code?.trim() || "Hospital";
  return `${name} · ${getHospitalStatusLabel(hospital)}`;
}

export default function MapView({
  alerts,
  responders,
  evacuationCenters,
  hospitals,
  selectedAlertId,
  newAlertIds,
  layers,
  operationalLinks = EMPTY_OPERATIONAL_LINKS,
  onSelectAlert,
  markerSemantics = DEFAULT_ALERT_MARKER_SEMANTICS,
  legendMode = "operations",
  presentation = "full",
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRefs = useRef<Map<string, Marker>>(new Map());
  const configRef = useRef<ReturnType<typeof getMapConfig> | null>(null);
  const mapReadyRef = useRef(false);
  const cameraSelectionRef = useRef<string | null>(null);
  const initialCameraStateRef = useRef(false);
  const selectedAlertIdRef = useRef<string | null>(selectedAlertId);
  const operationalLinksRef = useRef<OperationalLinks>(operationalLinks);
  const [mapReady, setMapReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const mapSurfaceClassName = [
    styles.mapSurface,
    presentation === "preview" ? styles.mapSurfacePreview : "",
    mapReady ? styles.mapSurfaceReady : styles.mapSurfaceLoading,
  ].join(" ");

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
    // while keeping the MapLibre surface mounted during startup.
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
    const removeMissingStyleImageResolver = installMissingStyleImageResolver(map);
    map.addControl(new NavigationControl({ showCompass: true }), "top-right");
    const attributionOptions = {
      compact: true,
      customAttribution: OPENFREEMAP_ATTRIBUTION,
    };
    map.addControl(
      presentation === "preview"
        ? new PreviewAttributionControl(attributionOptions)
        : new AttributionControl(attributionOptions),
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
          "line-color": "#216B9B",
          "line-opacity": 0.5,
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
    const addOperationalRelationshipLayers = () => {
      if (map.getSource(OPERATIONAL_LINK_SOURCE_ID)) return;

      map.addSource(OPERATIONAL_LINK_SOURCE_ID, {
        type: "geojson",
        data: operationalLinksRef.current,
      });
      map.addLayer({
        id: OPERATIONAL_LINK_HALO_LAYER_ID,
        type: "line",
        source: OPERATIONAL_LINK_SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": "#06111B",
          "line-opacity": 0.9,
          "line-blur": 1.1,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 4.5, 16, 6.2],
        },
      });
      map.addLayer({
        id: OPERATIONAL_LINK_LAYER_ID,
        type: "line",
        source: OPERATIONAL_LINK_SOURCE_ID,
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": "#216B9B",
          "line-opacity": 0.68,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.7, 16, 2.15],
        },
      });
    };
    const addMapOverlays = () => {
      addQuezonCityBoundary();
      addOperationalRelationshipLayers();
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
    map.on("style.load", addMapOverlays);
    map.on("load", markReady);
    // `idle` is the reliable readiness signal when a style is fetched from a
    // URL. A final render check covers browsers where the initial load event
    // races the worker's first completed frame without exposing a blank map.
    map.on("idle", markReady);
    map.on("render", markReady);
    const markers = markerRefs.current;

    return () => {
      map.off("load", markReady);
      map.off("style.load", addMapOverlays);
      map.off("idle", markReady);
      map.off("render", markReady);
      map.off("error", reportMapError);
      removeMissingStyleImageResolver();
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
    };
  }, [presentation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const resizeMap = () => {
      map.resize();
      const config = configRef.current;
      if (!config || map.isMoving()) return;
      const viewportWidth = map.getContainer().clientWidth;
      const zoom = responsiveQcZoom(viewportWidth, config.zoom);
      if (Math.abs(map.getZoom() - zoom) > 0.15) {
        map.jumpTo({ zoom });
      }
      const cameraPolicy = getMapCameraPolicy({
        viewportWidth,
        selectedIncident: selectedAlertIdRef.current !== null,
        zoom: map.getZoom(),
        reducedMotion: config.camera.reducedMotion,
      });
      if (cameraPolicy.pitch === 0 && map.getPitch() !== 0) {
        map.jumpTo({ pitch: 0 });
      }
    };
    window.addEventListener("resize", resizeMap);
    return () => window.removeEventListener("resize", resizeMap);
  }, [mapReady]);

  useEffect(() => {
    selectedAlertIdRef.current = selectedAlertId;
  }, [selectedAlertId]);

  useEffect(() => {
    operationalLinksRef.current = operationalLinks;
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const source = map.getSource(OPERATIONAL_LINK_SOURCE_ID);
    if (source instanceof GeoJSONSource) {
      source.setData(operationalLinks);
    }
  }, [mapReady, operationalLinks]);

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
          markerSemantics,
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
            getHospitalMarkerLabel(hospital),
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
    markerSemantics,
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
      if (map.getPitch() !== 0) {
        if (configRef.current?.camera.reducedMotion) {
          map.jumpTo({ pitch: 0 });
        } else {
          map.easeTo({ pitch: 0, duration: 220 });
        }
      }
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
    <div className={mapSurfaceClassName}>
      <MapLoadingSurface mapReady={mapReady} />
      <div
        ref={mapContainerRef}
        className={`${styles.map} ${mapReady ? styles.mapEnhanced : ""}`}
        role="application"
        aria-label={
          presentation === "preview"
            ? "Interactive incident location map preview"
            : "Interactive Quezon City operations map"
        }
        aria-hidden={!mapReady}
      />
      {presentation === "full" && (
        <div
          className={styles.mapControls}
          role="group"
          aria-label="Map controls"
          aria-hidden={!mapReady}
        >
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            disabled={!mapReady}
            onClick={() => mapRef.current?.zoomIn({ duration: reducedMotion ? 0 : 260 })}
          >
            <Plus size={16} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            disabled={!mapReady}
            onClick={() => mapRef.current?.zoomOut({ duration: reducedMotion ? 0 : 260 })}
          >
            <Minus size={16} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Recenter Quezon City map"
            title="Recenter Quezon City map"
            disabled={!mapReady}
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
          <button
            type="button"
            aria-label="Layer filters are shown below"
            title="Layer filters are shown below"
            disabled
          >
            <StackSimple size={15} weight="bold" aria-hidden="true" />
          </button>
        </div>
      )}
      {presentation === "full" && (
        <>
          <div
            className={styles.mapLegendPanel}
            aria-label={legendMode === "facilities" ? "Facility map legend" : "Map legend"}
            aria-hidden={!mapReady}
          >
            {legendMode === "facilities" ? (
              <>
                <strong>FACILITY LEGEND</strong>
                <span><i className={styles.legendFacilityMarker} /> Facility location</span>
              </>
            ) : (
              <>
                <strong>MAP LEGEND</strong>
                <span><i className={styles.legendIncidentMarker} /> Active incident</span>
                <span><i className={styles.legendIncomingMarker} /> Incoming report</span>
                <span><i className={styles.legendMedicalMarker} /> Medical emergency</span>
                <span><i className={styles.legendFacilityMarker} /> Response facility</span>
              </>
            )}
          </div>
          <div
            className={styles.mapStatus}
            role="status"
            aria-live="polite"
            aria-hidden={!mapReady}
          >
            <span>
              {legendMode === "facilities"
                ? "QUEZON CITY FACILITIES · PUBLIC COORDINATES"
                : "QUEZON CITY OPERATIONS · EXACT REPORT COORDINATES"}
            </span>
            <span className={styles.mapStatusDetail}>
              {mapReady
                ? legendMode === "facilities"
                  ? "OpenStreetMap vector data · facility locations"
                  : "OpenStreetMap vector data · response overlays"
                : legendMode === "facilities"
                  ? "Public facility records · city map context"
                  : "Response overlays · city map context"}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
