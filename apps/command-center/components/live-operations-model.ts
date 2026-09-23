import { getAlertCoordinates } from "../lib/operations-state";
import type { OperationsAlert } from "../lib/operations-types";

export type IncidentSurfaceContext = {
  priorityCode?: string | null;
  statusCode?: string | null;
  teamCode?: string | null;
  unitCode?: string | null;
  vehicleCode?: string | null;
};

export type IncidentSurfaceModel = {
  reference: string;
  type: string;
  severity: string;
  location: string;
  status: string;
  assignedTeam: string;
  assignedUnit: string;
  vehicle: string;
  eta: "—";
  primaryAction: "OPEN OPERATIONS";
  secondaryActions: readonly string[];
};

function present(value: string | null | undefined): string {
  const normalized = value?.trim();
  return normalized || "—";
}

function humanize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (character) => character.toUpperCase());
}

export function getIncidentLocationLabel(alert: OperationsAlert): string {
  if (alert.barangayDisplayName && alert.districtNo) {
    return `${alert.barangayDisplayName} · District ${alert.districtNo}`;
  }
  if (alert.barangayDisplayName) return alert.barangayDisplayName;
  if (alert.districtNo) return `District ${alert.districtNo}`;

  const coordinates = getAlertCoordinates(alert);
  return coordinates.latitude !== null && coordinates.longitude !== null
    ? `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`
    : "Location not recorded";
}

export function buildIncidentSurfaceModel(
  alert: OperationsAlert,
  context: IncidentSurfaceContext = {},
): IncidentSurfaceModel {
  return {
    reference: alert.reference,
    type: present(alert.emergencyType),
    severity: present(context.priorityCode),
    location: getIncidentLocationLabel(alert),
    status: humanize(present(context.statusCode ?? alert.status)),
    assignedTeam: present(context.teamCode),
    assignedUnit: present(context.unitCode),
    vehicle: present(context.vehicleCode),
    eta: "—",
    primaryAction: "OPEN OPERATIONS",
    secondaryActions: [],
  };
}
