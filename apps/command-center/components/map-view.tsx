"use client";

import { useEffect, useRef, useState } from "react";
import { Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { NavigationArrow } from "@phosphor-icons/react/dist/csr/NavigationArrow";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { Cube } from "@phosphor-icons/react/dist/csr/Cube";
import { MapTrifold } from "@phosphor-icons/react/dist/csr/MapTrifold";
import { MapPin } from "@phosphor-icons/react/dist/csr/MapPin";
import {
  AttributionControl,
  ErrorEvent,
  GeoJSONSource,
  Map as MapLibreMap,
  Marker,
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
  BUILDING_EXTRUSION_LAYER,
  BUILDING_EXTRUSION_LAYER_ID,
  getMapConfig,
  getMapCameraPolicy,
  MIN_3D_MAP_WIDTH,
  OPENFREEMAP_ATTRIBUTION,
  type MapViewMode,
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

import { FACILITY_SYMBOLS, facilityMarkerKey, hasFacilityCoordinates, type FacilityKind } from "../lib/facility-symbols";
import { FacilitySymbol, createFacilitySymbol } from "./facility-symbol";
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
  focusRequest?: number;
  facilitySelection?: { category: FacilityKind; selectedKey: string | null; onSelect: (key: string) => void; focusRequest?: number };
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

export function MapLoadingSurface({ mapReady, facilities = false, failed = false }: { mapReady: boolean; facilities?: boolean; failed?: boolean }) {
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
          <MapTrifold size={38} weight="light" />
          <MapPin className={styles.mapLoadingPin} size={18} weight="fill" />
        </span>
        <strong>{failed ? "Map unavailable" : facilities ? "Preparing the facilities map" : "Preparing the operations map"}</strong>
        <p>{failed ? "Street-map data could not load. Facility records remain available; reload to retry the map." : facilities ? "Loading streets, labels and facility locations." : "Loading streets, labels and report locations."}</p>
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

type LayerName = "responders";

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

/** How long a freshly received SOS keeps its arrival treatment (drop-in, shockwave, NEW tag). */
const ARRIVAL_WINDOW_MS = 8000;

/** Stable per-report phase so neighbouring markers do not pulse in lockstep. */
function pulsePhaseMs(id: string): number {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) hash = Math.imul(hash ^ id.charCodeAt(index), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) % 3200;
}

function arrivalElapsed(arrivedAt: number | undefined, now: number): number | null {
  if (arrivedAt === undefined) return null;
  const elapsed = now - arrivedAt;
  return elapsed < ARRIVAL_WINDOW_MS ? elapsed : null;
}

function createAlertMarker(
  alert: OperationsAlert,
  arrivalElapsedMs: number | null,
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
    alert.status === "RECEIVED" && !reducedMotion ? styles.markerAwaiting : "",
    arrivalElapsedMs !== null && !reducedMotion ? styles.markerArrival : "",
  ]
    .filter(Boolean)
    .join(" ");
  const presentation = getAlertMarkerPresentation(alert, semantics);
  element.setAttribute("aria-label", presentation.accessibleName);
  element.title = presentation.title;
  if (!semantics.interactive) element.setAttribute("role", "img");
  appendMarkerText(element, emergencyLabel(alert.emergencyType));
  element.style.setProperty("--pulse-offset", `-${pulsePhaseMs(alert.id)}ms`);
  if (arrivalElapsedMs !== null && !reducedMotion) {
    // A rebuild mid-arrival resumes the animation where it was instead of replaying it.
    element.style.setProperty("--arrival-delay", `-${Math.round(arrivalElapsedMs)}ms`);
    const shockwave = document.createElement("span");
    shockwave.className = styles.markerShockwave;
    shockwave.setAttribute("aria-hidden", "true");
    const tag = document.createElement("span");
    tag.className = styles.markerNewTag;
    tag.setAttribute("aria-hidden", "true");
    tag.textContent = "New SOS";
    element.append(shockwave, tag);
  }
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

export function createFacilityMarker(kind: FacilityKind, id: string, name: string, status: string, onSelect?: (key: string) => void): HTMLElement {
  const element = document.createElement(onSelect ? "button" : "div");
  if (element instanceof HTMLButtonElement) element.type = "button";
  else element.setAttribute("role", "img");
  const label = `${FACILITY_SYMBOLS[kind].label}: ${name} · ${status}`;
  element.className = styles.facilityMarker;
  element.dataset.facilityKey = facilityMarkerKey(kind, id);
  element.setAttribute("aria-label", label);
  element.title = label;
  element.append(createFacilitySymbol(kind));
  if (onSelect) {
    element.setAttribute("aria-pressed", "false");
    element.addEventListener("click", event => { event.stopPropagation(); onSelect(facilityMarkerKey(kind, id)); });
  }
  return element;
}

function syncFacilityMarkers(markers: Map<string, Marker>, selectedKey: string | null) {
  for (const [key, marker] of markers) {
    if (!key.startsWith("hospital:") && !key.startsWith("evacuation-center:")) continue;
    const element = marker.getElement();
    const selected = key === selectedKey;
    element.dataset.selected = String(selected);
    if (element.tagName === "BUTTON") element.setAttribute("aria-pressed", String(selected));
  }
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
  focusRequest = 0,
  facilitySelection,
}: MapViewProps) {
  const facilityCategory = facilitySelection?.category;
  const facilitySelectionRef = useRef(facilitySelection);
  const facilityCameraRef = useRef("");
  const [mapFailed, setMapFailed] = useState(false);
  useEffect(() => { facilitySelectionRef.current = facilitySelection; }, [facilitySelection]);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRefs = useRef<Map<string, Marker>>(new Map());
  const configRef = useRef<ReturnType<typeof getMapConfig> | null>(null);
  const mapReadyRef = useRef(false);
  const cameraSelectionRef = useRef<string | null>(null);
  const initialCameraStateRef = useRef(false);
  const selectedAlertIdRef = useRef<string | null>(selectedAlertId);
  const initialSelectionRef = useRef(alerts.find(alert => alert.id === selectedAlertId));
  const operationalLinksRef = useRef<OperationalLinks>(operationalLinks);
  const [mapReady, setMapReady] = useState(false);
  const [mapDetailLoading, setMapDetailLoading] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [viewMode, setViewMode] = useState<MapViewMode>(
    presentation === "full" && !facilityCategory ? "perspective" : "2d",
  );
  const viewModeRef = useRef(viewMode);
  const arrivedAtRef = useRef<Map<string, number>>(new Map());
  const [mapWidth, setMapWidth] = useState(0);
  const focusRequestRef = useRef(focusRequest);
  const mapSurfaceClassName = [
    styles.mapSurface,
    facilityCategory ? styles.facilitySurface : "",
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
    const configuredStyle = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim();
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

    const previewTarget = presentation === "preview" && initialSelectionRef.current
      ? getSelectionCameraTarget(initialSelectionRef.current, 14)
      : null;
    const map = new MapLibreMap({
      container: mapContainer,
      center: previewTarget?.center ?? config.center,
      zoom: previewTarget?.zoom ?? responsiveQcZoom(mapContainer.clientWidth, config.zoom),
      style: config.style,
      attributionControl: false,
    });
    mapRef.current = map;
    let tileStatusTimer: ReturnType<typeof setTimeout> | undefined;
    const clearTileStatus = () => {
      clearTimeout(tileStatusTimer);
      tileStatusTimer = undefined;
      setMapDetailLoading(false);
    };
    const scheduleTileStatus = () => {
      if (presentation !== "full" || !mapReadyRef.current || tileStatusTimer !== undefined) return;
      tileStatusTimer = setTimeout(() => {
        tileStatusTimer = undefined;
        setMapDetailLoading(mapReadyRef.current && !map.areTilesLoaded());
      }, 180);
    };
    map.on("sourcedataloading", scheduleTileStatus);
    map.on("idle", clearTileStatus);
    const removeMissingStyleImageResolver = installMissingStyleImageResolver(map);
    const reflectCamera = () => {
      mapContainer.dataset.cameraPitch = map.getPitch().toFixed(2);
      mapContainer.dataset.cameraBearing = map.getBearing().toFixed(2);
      mapContainer.dataset.cameraLongitude = map.getCenter().lng.toFixed(6);
      mapContainer.dataset.cameraLatitude = map.getCenter().lat.toFixed(6);
    };
    const markMapBusy = () => { mapContainer.dataset.mapIdle = "false"; };
    const markMapIdle = () => {
      mapContainer.dataset.mapIdle = String(map.areTilesLoaded() && map.isStyleLoaded() && !map.isMoving());
      reflectCamera();
    };
    map.on("moveend", reflectCamera);
    map.on("movestart", markMapBusy);
    map.on("resize", markMapBusy);
    map.on("dataloading", markMapBusy);
    map.on("idle", markMapIdle);
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => {
      setReducedMotion(motionPreference.matches);
      if (motionPreference.matches) setViewMode("2d");
      config.camera.reducedMotion = motionPreference.matches;
    };
    motionPreference.addEventListener("change", updateMotion);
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
          "line-color": "#5AA9FF",
          "line-opacity": 0.32,
          "line-dasharray": [6, 5],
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
          "line-color": "#07090D",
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
          "line-color": "#268CFF",
          "line-opacity": 0.55,
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.7, 16, 2.15],
        },
      });
    };
    const addBuildingExtrusions = () => {
      if (map.getLayer(BUILDING_EXTRUSION_LAYER_ID) || !map.getSource("openmaptiles")) return;
      const firstLabelLayer = map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
      map.addLayer(BUILDING_EXTRUSION_LAYER, firstLabelLayer);
      map.setLayoutProperty(BUILDING_EXTRUSION_LAYER_ID, "visibility", viewModeRef.current === "perspective" ? "visible" : "none");
    };
    const addMapOverlays = () => {
      addQuezonCityBoundary();
      addBuildingExtrusions();
      if (!facilitySelectionRef.current) addOperationalRelationshipLayers();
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
      setMapFailed(false);
      setMapReady(true);
      reflectCamera();
    };
    const reportMapError = (event: ErrorEvent) => {
      console.error("[ResQCity] MapLibre error", event.error);
      if (facilitySelectionRef.current && !mapReadyRef.current) setMapFailed(true);
    };
    map.on("error", reportMapError);
    map.on("style.load", addMapOverlays);
    // Reveal only after tiles, label placement and the initial layout settle.
    // Load/render can fire before the final symbol-placement frame.
    map.on("idle", markReady);
    const markers = markerRefs.current;

    return () => {
      clearTimeout(tileStatusTimer);
      map.off("sourcedataloading", scheduleTileStatus);
      map.off("idle", clearTileStatus);
      map.off("style.load", addMapOverlays);
      map.off("idle", markReady);
      map.off("error", reportMapError);
      map.off("moveend", reflectCamera);
      map.off("movestart", markMapBusy);
      map.off("resize", markMapBusy);
      map.off("dataloading", markMapBusy);
      map.off("idle", markMapIdle);
      motionPreference.removeEventListener("change", updateMotion);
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
      setMapDetailLoading(false);
      setReducedMotion(false);
    };
  }, [presentation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let previousWidth = 0;
    let previousHeight = 0;
    const resizeMap = () => {
      const container = map.getContainer();
      if (container.clientWidth === previousWidth && container.clientHeight === previousHeight) return;
      previousWidth = container.clientWidth;
      previousHeight = container.clientHeight;
      map.resize();
      setMapWidth(previousWidth);
    };
    const observer = new ResizeObserver(resizeMap);
    observer.observe(map.getContainer());
    resizeMap();
    window.addEventListener("resize", resizeMap);
    return () => { observer.disconnect(); window.removeEventListener("resize", resizeMap); };
  }, [presentation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    viewModeRef.current = viewMode;
    const policy = getMapCameraPolicy({ viewportWidth: mapWidth, zoom: map.getZoom(), viewMode, reducedMotion });
    if (map.getLayer(BUILDING_EXTRUSION_LAYER_ID)) {
      map.setLayoutProperty(BUILDING_EXTRUSION_LAYER_ID, "visibility", policy.pitch > 0 ? "visible" : "none");
    }
    if (Math.abs(map.getPitch() - policy.pitch) < 0.1 && (viewMode !== "2d" || map.getBearing() === 0)) return;
    const camera = { pitch: policy.pitch, ...(viewMode === "2d" ? { bearing: 0 } : {}) };
    if (policy.transition === "jump") map.jumpTo(camera);
    else map.easeTo({ ...camera, duration: policy.duration });
  }, [mapReady, mapWidth, reducedMotion, viewMode]);

  useEffect(() => {
    selectedAlertIdRef.current = selectedAlertId;
  }, [selectedAlertId]);

  useEffect(() => {
    operationalLinksRef.current = operationalLinks;
    const map = mapRef.current;
    if (!map) return;

    const source = map.getSource(OPERATIONAL_LINK_SOURCE_ID);
    if (!facilitySelectionRef.current && source instanceof GeoJSONSource) {
      source.setData(operationalLinks);
    }
  }, [operationalLinks]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    markerRefs.current.forEach((marker) => marker.remove());
    markerRefs.current.clear();
    const reducedMotion = configRef.current?.camera.reducedMotion ?? false;
    const duplicateCounts = new Map<string, number>();
    for (const alert of facilityCategory ? [] : alerts) {
      const coordinates = getAlertCoordinates(alert);
      if (validCoordinates(coordinates)) {
        const key = coordinateKey(coordinates);
        duplicateCounts.set(key, (duplicateCounts.get(key) ?? 0) + 1);
      }
    }
    const duplicateRanks = new Map<string, number>();
    const now = performance.now();
    const arrivedAt = arrivedAtRef.current;
    for (const id of newAlertIds) if (!arrivedAt.has(id)) arrivedAt.set(id, now);

    for (const alert of facilityCategory ? [] : alerts) {
      const coordinates = getAlertCoordinates(alert);
      if (!validCoordinates(coordinates)) continue;
      const key = coordinateKey(coordinates);
      const rank = duplicateRanks.get(key) ?? 0;
      duplicateRanks.set(key, rank + 1);
      const marker = new Marker({
        element: createAlertMarker(
          alert,
          arrivalElapsed(arrivedAt.get(alert.id), now),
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

    if (!facilityCategory && layers.responders) {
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

    if (layers.evacuationCenters && (!facilityCategory || facilityCategory === "evacuation-center")) {
      for (const center of evacuationCenters) {
        if (!hasFacilityCoordinates(center.coordinates)) continue;
        const marker = new Marker({
          element: createFacilityMarker("evacuation-center", center.id, center.name || center.code || "Name unavailable", center.statusLabel || center.status || "Status unavailable", facilityCategory ? key => facilitySelectionRef.current?.onSelect(key) : undefined),
          anchor: "center",
        })
          .setLngLat([
            center.coordinates.longitude,
            center.coordinates.latitude,
          ])
          .addTo(map);
        markerRefs.current.set(facilityMarkerKey("evacuation-center", center.id), marker);
      }
    }

    if (layers.hospitals && (!facilityCategory || facilityCategory === "hospital")) {
      for (const hospital of hospitals) {
        if (!hasFacilityCoordinates(hospital.coordinates)) continue;
        const marker = new Marker({
          element: createFacilityMarker("hospital", hospital.id, hospital.name || hospital.code || "Name unavailable", getHospitalStatusLabel(hospital), facilityCategory ? key => facilitySelectionRef.current?.onSelect(key) : undefined),
          anchor: "center",
        })
          .setLngLat([
            hospital.coordinates.longitude,
            hospital.coordinates.latitude,
          ])
          .addTo(map);
        markerRefs.current.set(facilityMarkerKey("hospital", hospital.id), marker);
      }
    }

    syncFacilityMarkers(markerRefs.current, facilitySelectionRef.current?.selectedKey ?? null);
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
    facilityCategory,
  ]);

  useEffect(() => {
    if (!facilitySelection) return;
    if (mapReady) syncFacilityMarkers(markerRefs.current, facilitySelection.selectedKey);
    const map = mapRef.current;
    if (!map) return;
    const records = facilitySelection.category === "hospital" ? hospitals : evacuationCenters;
    const record = records.find(item => facilityMarkerKey(facilitySelection.category, item.id) === facilitySelection.selectedKey);
    if (!record || !hasFacilityCoordinates(record.coordinates)) { facilityCameraRef.current = ""; return; }
    const { latitude, longitude } = record.coordinates;
    const targetKey = `${facilitySelection.selectedKey}:${latitude}:${longitude}:${facilitySelection.focusRequest ?? 0}`;
    if (facilityCameraRef.current === targetKey) return;
    const initial = !facilityCameraRef.current;
    facilityCameraRef.current = targetKey;
    const camera = { center: [longitude, latitude] as [number, number], zoom: Math.max(13, Math.min(map.getZoom(), 14)), padding: { top: 48, right: 48, bottom: 48, left: 48 } };
    if (initial || reducedMotion || !mapReady) map.jumpTo(camera);
    else map.easeTo({ ...camera, duration: 360 });
  }, [mapReady, facilitySelection, hospitals, evacuationCenters, reducedMotion]);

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

    if (facilitySelectionRef.current) return;
    const transition = getSelectionTransition(
      initialCameraStateRef.current,
      cameraSelectionRef.current,
      selectedAlertId,
    );
    const refocus = focusRequestRef.current !== focusRequest;
    focusRequestRef.current = focusRequest;

    const firstSelection = !initialCameraStateRef.current;
    if (firstSelection) {
      initialCameraStateRef.current = true;
      cameraSelectionRef.current = selectedAlertId;
      if (presentation === "full") return;
    }

    if (!selectedAlertId) {
      cameraSelectionRef.current = null;
      if (viewMode === "2d" && map.getPitch() !== 0) {
        if (configRef.current?.camera.reducedMotion) {
          map.jumpTo({ pitch: 0 });
        } else {
          map.easeTo({ pitch: 0, duration: 220 });
        }
      }
      return;
    }

    if (transition !== "animate" && !refocus && !firstSelection) return;

    cameraSelectionRef.current = selectedAlertId;
    const selectedAlert = alerts.find((alert) => alert.id === selectedAlertId);
    if (!selectedAlert) return;

    const target = getSelectionCameraTarget(selectedAlert, map.getZoom());
    if (!target) return;

    const padding = presentation === "preview"
      ? { top: 0, right: 0, bottom: 0, left: 0 }
      : { top: 72, right: 64, bottom: 72, left: 64 };
    if (firstSelection || configRef.current?.camera.reducedMotion) {
      map.jumpTo({ ...target, padding });
    } else {
      map.flyTo({ ...target, padding, duration: 450 });
    }
  }, [alerts, mapReady, selectedAlertId, focusRequest, viewMode, presentation]);

  return (
    <div className={mapSurfaceClassName} data-map-mode={viewMode}>
      <MapLoadingSurface mapReady={mapReady} facilities={Boolean(facilityCategory)} failed={mapFailed} />
      <div
        ref={mapContainerRef}
        className={`${styles.map} ${mapReady ? styles.mapEnhanced : ""}`}
        role="application"
        aria-label={
          facilityCategory ? "Interactive Quezon City facilities map" : presentation === "preview"
            ? "Interactive incident location map preview"
            : "Interactive Quezon City operations map"
        }
        aria-hidden={!mapReady}
      />
      {mapReady && mapDetailLoading && presentation === "full" && (
        <div className={styles.mapTileStatus} role="status">
          <MapTrifold size={14} aria-hidden="true" />
          Loading map detail…
        </div>
      )}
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
                  pitch: getMapCameraPolicy({ viewportWidth: mapWidth, zoom: config.zoom, viewMode, reducedMotion }).pitch,
                };
                if (config.camera.reducedMotion) {
                  map.jumpTo(camera);
                } else {
                  map.flyTo({ ...camera, duration: 420 });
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
            aria-label={viewMode === "2d" ? "Switch to 3D view" : "Switch to 2D view"}
            aria-pressed={viewMode === "perspective"}
            title={reducedMotion ? "3D is disabled with reduced motion" : mapWidth < MIN_3D_MAP_WIDTH ? "3D needs a wider map" : viewMode === "2d" ? "Switch to 3D view" : "Switch to 2D north-up view"}
            disabled={!mapReady || reducedMotion || mapWidth < MIN_3D_MAP_WIDTH}
            onClick={() => setViewMode((mode) => mode === "2d" ? "perspective" : "2d")}
          >
            {viewMode === "2d"
              ? <Cube size={17} weight="regular" aria-hidden="true" />
              : <MapTrifold size={17} weight="regular" aria-hidden="true" />}
          </button>
        </div>
      )}
      {presentation === "full" && (
        <>
          <details open
            className={styles.mapLegendPanel}
            aria-label={legendMode === "facilities" ? "Facility map legend" : "Map legend"}
            inert={!mapReady}
          >
            {legendMode === "facilities" ? (
              <>
                <summary>Facility legend</summary>
                <span><FacilitySymbol kind={facilityCategory ?? "hospital"} /> {FACILITY_SYMBOLS[facilityCategory ?? "hospital"].label}</span>
                <small>Reference locations · not live availability</small>
              </>
            ) : (
              <>
                <summary>Map legend</summary>
                <span><i className={styles.legendSelectedMarker} /> Selected report</span>
                <span><i className={styles.legendReportMarker} /> Report category icon</span>
                <span><i className={styles.legendAwaitingMarker} /> Awaiting acknowledgement</span>
                <span><i className={styles.legendResponderMarker} /> Response asset</span>
                {layers.evacuationCenters && <span><FacilitySymbol kind="evacuation-center" /> Evacuation center</span>}
                {layers.hospitals && <span><FacilitySymbol kind="hospital" /> Hospital</span>}
              </>
            )}
          </details>
        </>
      )}
    </div>
  );
}
