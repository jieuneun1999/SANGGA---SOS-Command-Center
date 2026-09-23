import { getAlertCoordinates } from "./operations-state";
import type { OperationsAlert, OperationsCoordinates, OperationsResponder } from "./operations-types";
import type { OperationalDispatch, OperationalIncident } from "./operational-types";

export const MAX_NORMAL_OPERATIONAL_LINKS = 3;
export const MAX_OPERATIONAL_LINKS = 5;

export type OperationalLinkKind = "assigned" | "candidate" | "reference";

export type OperationalLinkProperties = {
  kind: OperationalLinkKind;
  association: "assigned-asset" | "candidate-asset" | "report-reference";
  sourceId: string;
  targetId: string;
  dispatchId?: number;
  incidentId?: number;
};

export type OperationalLinkContext = {
  selectedAlert: OperationsAlert | null;
  incidents: readonly OperationalIncident[];
  dispatches: readonly OperationalDispatch[];
  visibleResponders: readonly OperationsResponder[];
};

type CoordinatePair = [number, number];
type LineString = {
  type: "LineString";
  coordinates: CoordinatePair[];
};
type OperationalFeature<Properties> = {
  type: "Feature";
  id: string;
  properties: Properties;
  geometry: LineString;
};
type OperationalFeatureCollection<Properties> = {
  type: "FeatureCollection";
  features: Array<OperationalFeature<Properties>>;
};

export type OperationalLinkFeature = OperationalFeature<OperationalLinkProperties>;

export type OperationalLinks = OperationalFeatureCollection<OperationalLinkProperties>;

export const EMPTY_OPERATIONAL_LINKS: OperationalLinks = {
  type: "FeatureCollection",
  features: [],
};

function clean(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  return normalized || null;
}

function toCoordinatePair(
  coordinates: OperationsCoordinates | null | undefined,
): CoordinatePair | null {
  if (
    coordinates?.latitude === null ||
    coordinates?.latitude === undefined ||
    coordinates.longitude === null ||
    coordinates.longitude === undefined ||
    !Number.isFinite(coordinates.latitude) ||
    !Number.isFinite(coordinates.longitude)
  ) {
    return null;
  }

  return [coordinates.longitude, coordinates.latitude];
}

/**
 * Incident titles currently end with `· ${sosReference}`.  Keeping the
 * delimiter check exact prevents an unrelated reference that merely shares a
 * prefix from becoming a visible association.
 */
function containsExactReference(value: string | null | undefined, reference: string): boolean {
  const normalizedValue = clean(value);
  const normalizedReference = clean(reference);
  if (!normalizedValue || !normalizedReference) return false;
  if (normalizedValue === normalizedReference) return true;

  return ["·", "-", ":"].some((delimiter) =>
    normalizedValue.endsWith(`${delimiter} ${normalizedReference}`),
  );
}

function incidentMatchesAlert(
  incident: OperationalIncident,
  alertReference: string,
): boolean {
  return (
    containsExactReference(incident.incidentReference, alertReference) ||
    containsExactReference(incident.title, alertReference) ||
    containsExactReference(incident.summary, alertReference)
  );
}

export function findIncidentForAlert(
  selectedAlert: OperationsAlert | null,
  incidents: readonly OperationalIncident[],
): OperationalIncident | null {
  const alertReference = clean(selectedAlert?.reference);
  if (!selectedAlert || !alertReference) return null;
  return incidents.find((candidate) =>
    incidentMatchesAlert(candidate, alertReference),
  ) ?? null;
}

function sampleQuadraticAssociation(
  source: CoordinatePair,
  target: CoordinatePair,
): LineString["coordinates"] {
  const dx = target[0] - source[0];
  const dy = target[1] - source[1];
  const distance = Math.hypot(dx, dy);
  const midpoint: CoordinatePair = [
    (source[0] + target[0]) / 2,
    (source[1] + target[1]) / 2,
  ];
  const bend = Math.min(0.025, Math.max(0.0015, distance * 0.22));
  const control: CoordinatePair = [
    midpoint[0] - dy * (bend / Math.max(distance, 0.000001)),
    midpoint[1] + dx * (bend / Math.max(distance, 0.000001)),
  ];
  const samples = 12;

  return Array.from({ length: samples + 1 }, (_, index) => {
    const t = index / samples;
    const inverse = 1 - t;
    const longitude =
      inverse * inverse * source[0] +
      2 * inverse * t * control[0] +
      t * t * target[0];
    const latitude =
      inverse * inverse * source[1] +
      2 * inverse * t * control[1] +
      t * t * target[1];

    if (index === 0) return source;
    if (index === samples) return target;
    return [longitude, latitude] as CoordinatePair;
  });
}

function dispatchMatchesIncident(
  dispatch: OperationalDispatch,
  incident: OperationalIncident,
): boolean {
  return dispatch.incidentId === incident.incidentId;
}

function assetMatchesDispatch(
  asset: OperationsResponder,
  dispatch: OperationalDispatch,
): boolean {
  const assetVehicle = clean(asset.vehicleCode);
  const dispatchVehicle = clean(dispatch.vehicleCode);
  const assetTeam = clean(asset.teamCode);
  const dispatchTeam = clean(dispatch.teamCode);

  if (dispatchVehicle !== null) return assetVehicle === dispatchVehicle;
  return dispatchTeam !== null && assetTeam === dispatchTeam;
}

function assetMatchScore(
  asset: OperationsResponder,
  dispatch: OperationalDispatch,
): number {
  const vehicleMatches =
    clean(asset.vehicleCode) !== null &&
    clean(asset.vehicleCode) === clean(dispatch.vehicleCode);
  const teamMatches =
    clean(dispatch.vehicleCode) === null &&
    clean(asset.teamCode) !== null &&
    clean(asset.teamCode) === clean(dispatch.teamCode);
  return (vehicleMatches ? 2 : 0) + (teamMatches ? 1 : 0);
}

function createAssignedFeature(
  asset: OperationsResponder,
  dispatch: OperationalDispatch,
  incident: OperationalIncident,
  source: CoordinatePair,
  target: CoordinatePair,
): OperationalLinkFeature {
  return {
    type: "Feature",
    id: `association:${dispatch.dispatchId}:${asset.id}`,
    properties: {
      kind: "assigned",
      association: "assigned-asset",
      sourceId: asset.id,
      targetId: `incident:${incident.incidentId}`,
      dispatchId: dispatch.dispatchId,
      incidentId: incident.incidentId,
    },
    geometry: {
      type: "LineString",
      coordinates: sampleQuadraticAssociation(source, target),
    },
  };
}

/**
 * Build display-only association geometry from already-proven operational
 * relationships.  This deliberately returns no feature for a default map or
 * for incomplete evidence; proximity never establishes an association.
 */
export function buildOperationalLinks(
  context: OperationalLinkContext,
): OperationalLinks {
  const selectedAlert = context.selectedAlert;
  const alertReference = clean(selectedAlert?.reference);
  if (!selectedAlert || !alertReference) return EMPTY_OPERATIONAL_LINKS;

  const incident = findIncidentForAlert(selectedAlert, context.incidents);
  if (!incident) return EMPTY_OPERATIONAL_LINKS;

  const target =
    toCoordinatePair(incident.coordinates) ??
    toCoordinatePair(getAlertCoordinates(selectedAlert));
  if (!target) return EMPTY_OPERATIONAL_LINKS;

  const linkedDispatches = context.dispatches.filter((dispatch) =>
    dispatchMatchesIncident(dispatch, incident),
  );
  if (linkedDispatches.length === 0) return EMPTY_OPERATIONAL_LINKS;

  const candidates: Array<{
    asset: OperationsResponder;
    dispatch: OperationalDispatch;
    score: number;
  }> = [];
  for (const dispatch of linkedDispatches) {
    for (const asset of context.visibleResponders) {
      if (!assetMatchesDispatch(asset, dispatch)) continue;
      const source = toCoordinatePair(asset.coordinates);
      if (!source) continue;
      candidates.push({ asset, dispatch, score: assetMatchScore(asset, dispatch) });
    }
  }

  const seenAssetIds = new Set<string>();
  const features = candidates
    .sort((left, right) => right.score - left.score)
    .filter(({ asset }) => {
      if (seenAssetIds.has(asset.id)) return false;
      seenAssetIds.add(asset.id);
      return true;
    })
    .slice(0, MAX_NORMAL_OPERATIONAL_LINKS)
    .map(({ asset, dispatch }) => {
      const source = toCoordinatePair(asset.coordinates) as CoordinatePair;
      return createAssignedFeature(asset, dispatch, incident, source, target);
    });

  return {
    type: "FeatureCollection",
    features: features.slice(0, MAX_OPERATIONAL_LINKS),
  };
}
