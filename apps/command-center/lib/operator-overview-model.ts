import type { OperationsAlert } from "./operations-types";
import { findIncidentForAlert } from "./operational-links";
import type {
  OperationalIncident,
  OperationalSnapshot,
  OperationalTeam,
} from "./operational-types";

export type OverviewAccess =
  | "ready"
  | "requires-auth"
  | "loading"
  | "unavailable";

export type OverviewMetricKey =
  | "attention"
  | "responding"
  | "capacity"
  | "critical";

export type OverviewMetricAvailability =
  | "ready"
  | "requires-auth"
  | "loading"
  | "unavailable";

export type OverviewMetricTone = "attention" | "positive" | "neutral" | "critical";

export type OverviewMetric = {
  key: OverviewMetricKey;
  label: string;
  value: string;
  detail: string;
  availability: OverviewMetricAvailability;
  tone: OverviewMetricTone;
};

export type OverviewMetricTuple = readonly [
  OverviewMetric,
  OverviewMetric,
  OverviewMetric,
  OverviewMetric,
];

export type OverviewOperationalAttention = {
  source: "operational";
  incidentId: number;
  reference: string;
  title: string;
  category: string;
  location: string;
  priority: string;
  status: string;
  timestamp: string | null;
  reason: "No active dispatch";
};

export type OverviewPublicAttention = {
  source: "public";
  alertId: string;
  reference: string;
  title: string;
  category: string;
  location: string;
  priority: "—";
  status: "Received";
  timestamp: string | null;
  reason: "Received SOS report";
};

export type OverviewAttentionItem =
  | OverviewOperationalAttention
  | OverviewPublicAttention;

export type OverviewActiveResponse = {
  dispatchReference: string;
  incidentReference: string;
  title: string;
  category: string;
  location: string;
  team: string;
  unit: string;
  status: string;
  timestamp: string | null;
};

export type OverviewReadinessItem = {
  key: "teams" | "responders" | "vehicles";
  label: string;
  value: string;
  total: number;
  detail: string;
};

export type OverviewReadiness =
  | {
      state: "ready";
      items: readonly OverviewReadinessItem[];
    }
  | {
      state: "requires-auth" | "loading" | "unavailable";
      message: string;
    };

export type OperatorOverviewInput = {
  alerts: readonly OperationsAlert[];
  publicLoading: boolean;
  snapshot: OperationalSnapshot | null;
  authenticated: boolean;
  operationalLoading: boolean;
};

export type OperatorOverviewModel = {
  access: OverviewAccess;
  metrics: OverviewMetricTuple;
  attention: readonly OverviewAttentionItem[];
  activeResponses: readonly OverviewActiveResponse[];
  readiness: OverviewReadiness;
};

const TERMINAL_INCIDENT_STATUSES = new Set([
  "CANCELLED",
  "CLOSED",
  "COMPLETED",
  "RESOLVED",
]);

const TERMINAL_DISPATCH_STATUSES = new Set([
  "CANCELLED",
  "CLOSED",
  "COMPLETED",
]);

function normalized(value: string): string {
  return value.trim().toUpperCase();
}

function humanize(value: string): string {
  const normalizedValue = value.trim().toLowerCase().replace(/_/g, " ");
  return normalizedValue
    ? normalizedValue.charAt(0).toUpperCase() + normalizedValue.slice(1)
    : "—";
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

function firstTimestamp(
  values: readonly (string | null | undefined)[],
): string | null {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

function timestampValue(value: string | null): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function coordinateLabel(latitude: number | null, longitude: number | null): string {
  return latitude === null || longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    ? "Location not recorded"
    : `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

function compareRecent(
  left: { timestamp: string | null; reference: string },
  right: { timestamp: string | null; reference: string },
): number {
  return (
    timestampValue(right.timestamp) - timestampValue(left.timestamp) ||
    left.reference.localeCompare(right.reference)
  );
}

function isActiveIncident(statusCode: string): boolean {
  return !TERMINAL_INCIDENT_STATUSES.has(normalized(statusCode));
}

function isActiveDispatch(statusCode: string): boolean {
  return !TERMINAL_DISPATCH_STATUSES.has(normalized(statusCode));
}

/** TEAM_LIST_SQL returns active teams; readiness also requires idle capacity. */
export function isReadyTeam(team: OperationalTeam): boolean {
  return (
    normalized(team.statusCode) === "ACTIVE" &&
    team.activeDispatchCount === 0 &&
    team.availableResponderCount > 0
  );
}

function buildPublicAttention(
  alerts: readonly OperationsAlert[],
  incidents: readonly OperationalIncident[] = [],
): readonly OverviewPublicAttention[] {
  return alerts
    .filter(
      (alert) =>
        alert.status === "RECEIVED" && !findIncidentForAlert(alert, incidents),
    )
    .map((alert) => ({
      source: "public" as const,
      alertId: alert.id,
      reference: firstText([alert.reference], "SOS report"),
      title: `${humanize(alert.emergencyType)} report`,
      category: alert.emergencyType,
      location: alert.barangayDisplayName?.trim() || coordinateLabel(alert.latitude, alert.longitude),
      priority: "—" as const,
      status: "Received" as const,
      timestamp: firstTimestamp([alert.receivedAt, alert.reportedAt]),
      reason: "Received SOS report" as const,
    }))
    .sort(compareRecent);
}

function buildOperationalAttention(
  snapshot: OperationalSnapshot,
): readonly OverviewOperationalAttention[] {
  return snapshot.incidents
    .filter(
      (incident) =>
        isActiveIncident(incident.statusCode) && incident.activeDispatchCount <= 0,
    )
    .map((incident) => ({
      source: "operational" as const,
      incidentId: incident.incidentId,
      reference: firstText([incident.incidentReference], "Incident record"),
      title: firstText([incident.title], "Incident details unavailable"),
      category: incident.incidentTypeCode,
      location: coordinateLabel(incident.coordinates.latitude, incident.coordinates.longitude),
      priority: humanize(incident.priorityCode),
      status: humanize(incident.statusCode),
      timestamp: incident.latestStatusChangeAt,
      reason: "No active dispatch" as const,
    }))
    .sort(compareRecent);
}

function buildActiveResponses(
  snapshot: OperationalSnapshot,
): readonly OverviewActiveResponse[] {
  const incidentsById = new Map(
    snapshot.incidents.map((incident) => [incident.incidentId, incident]),
  );

  return snapshot.dispatches
    .filter((dispatch) => isActiveDispatch(dispatch.statusCode))
    .map((dispatch) => {
      const incident = incidentsById.get(dispatch.incidentId);
      return {
        dispatchReference: firstText([dispatch.dispatchReference], "—"),
        incidentReference: firstText(
          [dispatch.incidentReference, incident?.incidentReference],
          "Incident record",
        ),
        title: firstText(
          [incident?.title],
          "Incident details unavailable",
        ),
        team: firstText([dispatch.teamCode], "Team unassigned"),
        category: incident?.incidentTypeCode ?? "OTHER",
        location: incident ? coordinateLabel(incident.coordinates.latitude, incident.coordinates.longitude) : "Location not recorded",
        unit: firstText(
          [dispatch.responderCode, dispatch.vehicleCode],
          "Unit unassigned",
        ),
        status: humanize(dispatch.statusCode),
        timestamp: firstTimestamp([dispatch.updatedAt, dispatch.requestedAt]),
      };
    })
    .sort((left, right) => {
      return (
        timestampValue(right.timestamp) - timestampValue(left.timestamp) ||
        left.incidentReference.localeCompare(right.incidentReference) ||
        left.dispatchReference.localeCompare(right.dispatchReference)
      );
    });
}

function protectedMetric(
  key: OverviewMetricKey,
  label: string,
  tone: OverviewMetricTone,
  authenticated: boolean,
  operationalLoading: boolean,
): OverviewMetric {
  const availability: OverviewMetricAvailability = operationalLoading
    ? "loading"
    : authenticated
      ? "unavailable"
      : "requires-auth";
  return {
    key,
    label,
    value: "—",
    detail: operationalLoading
      ? "Loading operational snapshot"
      : authenticated
        ? "Operational snapshot unavailable"
        : "Sign in to view",
    availability,
    tone,
  };
}

function buildReadyMetrics(
  attentionCount: number,
  respondingCount: number,
  availableTeams: number,
  availableResponders: number,
  criticalCount: number,
): OverviewMetricTuple {
  return [
    {
      key: "attention",
      label: "Needs Attention",
      value: String(attentionCount),
      detail: attentionCount === 1 ? "Attention item" : "Attention items",
      availability: "ready",
      tone: "attention",
    },
    {
      key: "responding",
      label: "Responding",
      value: String(respondingCount),
      detail: respondingCount === 1 ? "Active dispatch" : "Active dispatches",
      availability: "ready",
      tone: "positive",
    },
    {
      key: "capacity",
      label: "Available Teams/Units",
      value: `${availableTeams} / ${availableResponders}`,
      detail: "Teams / responder units",
      availability: "ready",
      tone: "positive",
    },
    {
      key: "critical",
      label: "Critical Incidents",
      value: String(criticalCount),
      detail: criticalCount === 1 ? "Active critical incident" : "Active critical incidents",
      availability: "ready",
      tone: "critical",
    },
  ];
}

function buildPublicAttentionMetric(
  attentionCount: number,
  publicLoading: boolean,
): OverviewMetric {
  return {
    key: "attention",
    label: "Needs Attention",
    value: publicLoading ? "—" : String(attentionCount),
    detail: publicLoading
      ? "Loading SOS reports"
      : attentionCount === 1
        ? "Received SOS report"
        : "Received SOS reports",
    availability: publicLoading ? "loading" : "ready",
    tone: "attention",
  };
}

export function deriveOperatorOverview(
  input: OperatorOverviewInput,
): OperatorOverviewModel {
  const publicAttentionWithoutSnapshot = buildPublicAttention(input.alerts);
  const hasOperationalSnapshot = input.authenticated && input.snapshot !== null;
  const access: OverviewAccess = hasOperationalSnapshot
    ? "ready"
    : input.publicLoading || input.operationalLoading
      ? "loading"
      : input.authenticated
        ? "unavailable"
        : "requires-auth";

  if (!input.authenticated || input.snapshot === null) {
    const protectedMetrics: OverviewMetricTuple = [
      buildPublicAttentionMetric(
        publicAttentionWithoutSnapshot.length,
        input.publicLoading,
      ),
      protectedMetric(
        "responding",
        "Responding",
        "positive",
        input.authenticated,
        input.operationalLoading,
      ),
      protectedMetric(
        "capacity",
        "Available Teams/Units",
        "positive",
        input.authenticated,
        input.operationalLoading,
      ),
      protectedMetric(
        "critical",
        "Critical Incidents",
        "critical",
        input.authenticated,
        input.operationalLoading,
      ),
    ];
    const readiness: OverviewReadiness = input.operationalLoading
      ? { state: "loading", message: "Loading response capacity." }
      : input.authenticated
        ? {
            state: "unavailable",
            message: "Operational snapshot unavailable.",
          }
        : {
            state: "requires-auth",
            message: "Sign in to view response capacity.",
          };

    return {
      access,
      metrics: protectedMetrics,
      attention: publicAttentionWithoutSnapshot,
      activeResponses: [],
      readiness,
    };
  }

  const snapshot = input.snapshot;
  const operationalAttention = buildOperationalAttention(snapshot);
  const publicAttention = buildPublicAttention(input.alerts, snapshot.incidents);
  const attention = [...operationalAttention, ...publicAttention].sort(compareRecent);
  const activeResponses = buildActiveResponses(snapshot);
  const activeIncidents = snapshot.incidents.filter((incident) =>
    isActiveIncident(incident.statusCode),
  );
  const criticalCount = activeIncidents.filter(
    (incident) => normalized(incident.priorityCode) === "CRITICAL",
  ).length;
  const availableTeams = snapshot.teams.filter(isReadyTeam).length;
  const availableResponders = snapshot.responders.filter(
    (responder) => normalized(responder.statusCode) === "AVAILABLE",
  ).length;
  const availableVehicles = snapshot.vehicles.filter(
    (vehicle) => normalized(vehicle.statusCode) === "AVAILABLE",
  ).length;

  return {
    access: "ready",
    metrics: buildReadyMetrics(
      attention.length,
      activeResponses.length,
      availableTeams,
      availableResponders,
      criticalCount,
    ),
    attention,
    activeResponses,
    readiness: {
      state: "ready",
      items: [
        {
          key: "teams",
          label: "Teams ready",
          value: String(availableTeams),
          total: snapshot.teams.length,
          detail: "Available for assignment",
        },
        {
          key: "responders",
          label: "Units ready",
          value: String(availableResponders),
          total: snapshot.responders.length,
          detail: "Available responders",
        },
        {
          key: "vehicles",
          label: "Vehicles ready",
          value: String(availableVehicles),
          total: snapshot.vehicles.length,
          detail: "Available vehicles",
        },
      ],
    },
  };
}
