import type {
  OperationalDispatch,
  OperationalIncident,
  OperationalIncidentDetail,
  OperationalLinkedReport,
} from "./operational-types";

export const INCIDENT_LIFECYCLE_CODES = [
  "OPEN",
  "ACKNOWLEDGED",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
] as const;

export const INCIDENT_PRIORITY_CODES = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
] as const;

export type IncidentLifecycleCode = (typeof INCIDENT_LIFECYCLE_CODES)[number];
export type IncidentLifecycleState = "complete" | "current" | "upcoming";

const INCIDENT_TIME_FORMATS = {
  time: new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }),
  date: new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric" }),
  full: new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
};

export function formatIncidentTimestamp(value: string | null | undefined, format: keyof typeof INCIDENT_TIME_FORMATS = "full"): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "Time unavailable";
  const text = INCIDENT_TIME_FORMATS[format].format(new Date(value));
  return format === "full" ? `${text} PHT` : text;
}

export function incidentCoordinates(incident: OperationalIncident): string {
  const { latitude, longitude } = incident.coordinates;
  return latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude)
    ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}` : "Location unavailable";
}

export type IncidentFilters = {
  search: string;
  type: string;
  priority: string;
  status: string;
};

export const DEFAULT_INCIDENT_FILTERS: IncidentFilters = {
  search: "",
  type: "ALL",
  priority: "ALL",
  status: "ALL",
};

export type IncidentFilterOptions = {
  types: readonly string[];
  priorities: readonly string[];
  statuses: readonly string[];
};

export type IncidentLifecycleStep = {
  code: IncidentLifecycleCode;
  label: string;
  state: IncidentLifecycleState;
};

export type IncidentUnitProjection = {
  dispatchId: number;
  dispatchReference: string;
  team: string;
  unit: string;
  vehicle: string;
  status: string;
  updatedAt: string | null;
};

export type IncidentsWorkspaceModel = {
  filteredIncidents: readonly OperationalIncident[];
  selectedIncidentId: number | null;
  selectedIncident: OperationalIncident | null;
  lifecycle: readonly IncidentLifecycleStep[];
  units: readonly IncidentUnitProjection[];
};

export type IncidentsWorkspaceInput = {
  incidents: readonly OperationalIncident[];
  dispatches: readonly OperationalDispatch[];
  filters: IncidentFilters;
  selectedIncidentId: number | null;
};

const LIFECYCLE_LABELS: Readonly<Record<IncidentLifecycleCode, string>> = {
  OPEN: "Open",
  ACKNOWLEDGED: "Acknowledged",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

function normalized(value: string | null | undefined): string {
  return value?.trim().toUpperCase() ?? "";
}

export function humanizeIncidentCode(value: string | null | undefined): string {
  const text = value?.trim().toLowerCase().replace(/_/g, " ") ?? "";
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : "—";
}

function firstText(
  values: readonly (string | null | undefined)[],
  fallback: string,
): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return fallback;
}

function timestampValue(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function compareIncidents(
  left: OperationalIncident,
  right: OperationalIncident,
): number {
  return (
    timestampValue(right.latestStatusChangeAt) -
      timestampValue(left.latestStatusChangeAt) ||
    left.incidentReference.localeCompare(right.incidentReference) ||
    left.incidentId - right.incidentId
  );
}

function searchableIncidentText(incident: OperationalIncident): string {
  return [
    incident.incidentReference,
    incident.title,
    incident.summary,
    incident.incidentTypeCode,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function filterIncidents(
  incidents: readonly OperationalIncident[],
  filters: IncidentFilters,
): readonly OperationalIncident[] {
  const search = filters.search.trim().toLowerCase();
  const type = normalized(filters.type);
  const priority = normalized(filters.priority);
  const status = normalized(filters.status);

  return incidents
    .filter((incident) => {
      if (search && !searchableIncidentText(incident).includes(search)) return false;
      if (type && type !== "ALL" && normalized(incident.incidentTypeCode) !== type) {
        return false;
      }
      if (priority && priority !== "ALL" && normalized(incident.priorityCode) !== priority) {
        return false;
      }
      if (status && status !== "ALL" && normalized(incident.statusCode) !== status) {
        return false;
      }
      return true;
    })
    .sort(compareIncidents);
}

function uniqueSorted(values: readonly string[]): readonly string[] {
  return [...new Set(values.map(normalized).filter(Boolean))].sort((left, right) =>
    left.localeCompare(right),
  );
}

export function buildIncidentFilterOptions(
  incidents: readonly OperationalIncident[],
): IncidentFilterOptions {
  return {
    types: uniqueSorted(incidents.map((incident) => incident.incidentTypeCode)),
    priorities: uniqueSorted(incidents.map((incident) => incident.priorityCode)),
    statuses: uniqueSorted(incidents.map((incident) => incident.statusCode)),
  };
}

export function resolveSelectedIncidentId(
  visibleIncidents: readonly OperationalIncident[],
  requestedIncidentId: number | null,
): number | null {
  if (
    requestedIncidentId !== null &&
    visibleIncidents.some((incident) => incident.incidentId === requestedIncidentId)
  ) {
    return requestedIncidentId;
  }
  return visibleIncidents[0]?.incidentId ?? null;
}

export function buildIncidentLifecycle(
  statusCode: string | null | undefined,
): readonly IncidentLifecycleStep[] {
  const currentIndex = INCIDENT_LIFECYCLE_CODES.indexOf(
    normalized(statusCode) as IncidentLifecycleCode,
  );

  return INCIDENT_LIFECYCLE_CODES.map((code, index) => ({
    code,
    label: LIFECYCLE_LABELS[code],
    state:
      currentIndex < 0
        ? "upcoming"
        : index < currentIndex
          ? "complete"
          : index === currentIndex
            ? "current"
            : "upcoming",
  }));
}

export function nextIncidentStatus(
  statusCode: string | null | undefined,
): IncidentLifecycleCode | null {
  const index = INCIDENT_LIFECYCLE_CODES.indexOf(
    normalized(statusCode) as IncidentLifecycleCode,
  );
  return index >= 0 && index < INCIDENT_LIFECYCLE_CODES.length - 1
    ? INCIDENT_LIFECYCLE_CODES[index + 1]
    : null;
}

/** One step back in the lifecycle, used for operator corrections. */
export function previousIncidentStatus(
  statusCode: string | null | undefined,
): IncidentLifecycleCode | null {
  const index = INCIDENT_LIFECYCLE_CODES.indexOf(
    normalized(statusCode) as IncidentLifecycleCode,
  );
  return index > 0 ? INCIDENT_LIFECYCLE_CODES[index - 1] : null;
}

const ACTIVE_DISPATCH_STATUSES = new Set(["APPROVED", "EN_ROUTE", "ARRIVED"]);

/** Reverting In progress is blocked while a team is still deployed on the incident. */
export function hasActiveDispatch(
  incidentId: number,
  dispatches: readonly OperationalDispatch[],
): boolean {
  return dispatches.some(
    (dispatch) => dispatch.incidentId === incidentId && ACTIVE_DISPATCH_STATUSES.has(normalized(dispatch.statusCode)),
  );
}

function dispatchTimestamp(dispatch: OperationalDispatch): string | null {
  return dispatch.updatedAt?.trim() || dispatch.requestedAt?.trim() || null;
}

export function buildIncidentUnitProjection(
  incidentId: number,
  dispatches: readonly OperationalDispatch[],
): readonly IncidentUnitProjection[] {
  return dispatches
    .filter((dispatch) => dispatch.incidentId === incidentId)
    .sort((left, right) => {
      return (
        timestampValue(dispatchTimestamp(right)) -
          timestampValue(dispatchTimestamp(left)) ||
        left.dispatchReference.localeCompare(right.dispatchReference) ||
        left.dispatchId - right.dispatchId
      );
    })
    .map((dispatch) => ({
      dispatchId: dispatch.dispatchId,
      dispatchReference: firstText([dispatch.dispatchReference], "Dispatch record"),
      team: firstText([dispatch.teamCode], "Team unassigned"),
      unit: firstText([dispatch.responderCode], "Unit unassigned"),
      vehicle: firstText([dispatch.vehicleCode], "Vehicle unassigned"),
      status: humanizeIncidentCode(dispatch.statusCode),
      updatedAt: dispatchTimestamp(dispatch),
    }));
}

export function sumKnownPeopleAffected(
  reports: readonly OperationalLinkedReport[],
): number | null {
  const knownCounts = reports
    .map((report) => report.peopleCount)
    .filter((value): value is number => value !== null && Number.isFinite(value) && value >= 0);
  return knownCounts.length > 0
    ? knownCounts.reduce((total, count) => total + count, 0)
    : null;
}

export function deriveIncidentsWorkspaceModel(
  input: IncidentsWorkspaceInput,
): IncidentsWorkspaceModel {
  const filteredIncidents = filterIncidents(input.incidents, input.filters);
  const selectedIncidentId = resolveSelectedIncidentId(
    filteredIncidents,
    input.selectedIncidentId,
  );
  const selectedIncident =
    filteredIncidents.find((incident) => incident.incidentId === selectedIncidentId) ??
    null;

  return {
    filteredIncidents,
    selectedIncidentId,
    selectedIncident,
    lifecycle: selectedIncident
      ? buildIncidentLifecycle(selectedIncident.statusCode)
      : [],
    units: selectedIncident
      ? buildIncidentUnitProjection(selectedIncident.incidentId, input.dispatches)
      : [],
  };
}

export function buildIncidentDetailPeopleAffected(
  detail: OperationalIncidentDetail,
): number | null {
  return sumKnownPeopleAffected(detail.linkedReports);
}
