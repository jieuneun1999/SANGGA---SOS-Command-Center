import type { OperationsAlert, OperationsCoordinates } from "./operations-types";
import type {
  OperationalDispatch,
  OperationalDispatchDetail,
  OperationalIncident,
  OperationalIncidentDetail,
} from "./operational-types";

export const HISTORY_TABS = ["events", "incidents", "dispatches", "audit"] as const;
export type HistoryTab = (typeof HISTORY_TABS)[number];

export const HISTORY_TAB_LABELS: Readonly<Record<HistoryTab, string>> = {
  events: "Event History",
  incidents: "Incident Archive",
  dispatches: "Dispatch History",
  audit: "Operator Audit",
};

export type HistoryAuditSource =
  | { kind: "incident"; id: number }
  | { kind: "dispatch"; id: number };

export type HistoryDetailInput =
  | { kind: "incident"; detail: OperationalIncidentDetail }
  | { kind: "dispatch"; detail: OperationalDispatchDetail };

export type HistoryDetailRequest =
  | { kind: "incident"; id: number; key: string }
  | { kind: "dispatch"; id: number; key: string };

export type HistoryTimelineEntry =
  | OperationalIncidentDetail["timeline"][number]
  | OperationalDispatchDetail["timeline"][number];

const HISTORY_TIME_FORMATS = {
  date: new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", year: "numeric", month: "short", day: "numeric" }),
  time: new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }),
  full: new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
};
export function formatHistoryTimestamp(value: string | null | undefined, format: keyof typeof HISTORY_TIME_FORMATS = "full"): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "Time unavailable";
  const text = HISTORY_TIME_FORMATS[format].format(new Date(value));
  return format === "full" ? `${text} PHT` : text;
}

export type HistoryEventRecord = {
  kind: "event";
  key: string;
  id: string;
  reference: string;
  emergencyType: string;
  status: string;
  description: string | null;
  peopleCount: number | null;
  reportedAt: string | null;
  receivedAt: string | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
  coordinates: OperationsCoordinates;
  timestamp: string | null;
};

export type HistoryIncidentRecord = {
  kind: "incident";
  key: string;
  incidentId: number;
  reference: string;
  incidentTypeCode: string;
  title: string;
  summary: string | null;
  statusCode: string;
  priorityCode: string;
  linkedReportCount: number;
  timestamp: string | null;
};

export type HistoryDispatchRecord = {
  kind: "dispatch";
  key: string;
  dispatchId: number;
  reference: string;
  incidentReference: string;
  teamCode: string | null;
  responderCode: string | null;
  vehicleCode: string | null;
  statusCode: string;
  requestedAt: string | null;
  updatedAt: string | null;
  timestamp: string | null;
};

export type HistoryAuditRecord = {
  kind: "audit";
  key: string;
  recordKind: HistoryAuditSource["kind"];
  recordId: number;
  recordReference: string;
  eventId: number;
  actionType: string;
  statusCode: string | null;
  priorStatusCode: string | null;
  occurredAt: string | null;
  actorUserId: number | null;
  actorUsername: string | null;
  actorLabel: string;
  reason: string | null;
  correlationId: string | null;
  timestamp: string | null;
};

export type HistoryRecord =
  | HistoryEventRecord
  | HistoryIncidentRecord
  | HistoryDispatchRecord
  | HistoryAuditRecord;

export type HistoryWorkspaceInput = {
  events: readonly OperationsAlert[];
  incidents: readonly OperationalIncident[];
  dispatches: readonly OperationalDispatch[];
  activeTab: HistoryTab;
  search: string;
  selectedKey: string | null;
  auditSource: HistoryAuditSource | null;
  auditDetail: HistoryDetailInput | null;
};

export type HistoryWorkspaceModel = {
  activeTab: HistoryTab;
  eventRecords: readonly HistoryEventRecord[];
  incidentRecords: readonly HistoryIncidentRecord[];
  dispatchRecords: readonly HistoryDispatchRecord[];
  auditRows: readonly HistoryAuditRecord[];
  auditSourceRecord: HistoryIncidentRecord | HistoryDispatchRecord | null;
  visibleRecords: readonly HistoryRecord[];
  selectedKey: string | null;
  selectedRecord: HistoryRecord | null;
  counts: {
    events: number;
    incidents: number;
    dispatches: number;
    audit: number;
  };
};

function normalized(value: string | null | undefined): string {
  return value?.trim().toUpperCase() ?? "";
}

function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed || null;
}

function displayText(value: string | null | undefined, fallback: string): string {
  return cleanText(value) ?? fallback;
}

function cleanTimestamp(value: string | null | undefined): string | null {
  const trimmed = cleanText(value);
  if (!trimmed || !Number.isFinite(Date.parse(trimmed))) return null;
  return trimmed;
}

function latestKnownTimestamp(
  values: readonly (string | null | undefined)[],
): string | null {
  let latest: string | null = null;
  let latestValue = Number.NEGATIVE_INFINITY;

  for (const value of values) {
    const cleaned = cleanTimestamp(value);
    if (!cleaned) continue;
    const parsed = Date.parse(cleaned);
    if (parsed > latestValue) {
      latest = cleaned;
      latestValue = parsed;
    }
  }

  return latest;
}

function compareTimestampDescending(
  left: string | null,
  right: string | null,
): number {
  const leftValue = left ? Date.parse(left) : Number.NaN;
  const rightValue = right ? Date.parse(right) : Number.NaN;
  const leftKnown = Number.isFinite(leftValue);
  const rightKnown = Number.isFinite(rightValue);

  if (leftKnown && rightKnown && leftValue !== rightValue) {
    return rightValue - leftValue;
  }
  if (leftKnown !== rightKnown) return leftKnown ? -1 : 1;
  return 0;
}

function compareRecords(
  left: { timestamp: string | null; key: string },
  right: { timestamp: string | null; key: string },
): number {
  return compareTimestampDescending(left.timestamp, right.timestamp) ||
    left.key.localeCompare(right.key);
}

function coordinateValue(value: number | null | undefined): number | null {
  return value !== null && value !== undefined && Number.isFinite(value)
    ? value
    : null;
}

function searchable(values: readonly (string | number | null | undefined)[]): string {
  return values
    .filter((value) => value !== null && value !== undefined)
    .join(" ")
    .toLowerCase();
}

function matchesSearch(
  values: readonly (string | number | null | undefined)[],
  search: string,
): boolean {
  return !search || searchable(values).includes(search);
}

export function isTerminalIncident(
  statusCode: string | null | undefined,
): boolean {
  return ["RESOLVED", "CLOSED"].includes(normalized(statusCode));
}

export function isTerminalDispatch(
  statusCode: string | null | undefined,
): boolean {
  return ["COMPLETED", "CANCELLED"].includes(normalized(statusCode));
}

export function getHistoryTabForKey(
  activeTab: HistoryTab,
  key: string,
): HistoryTab | null {
  if (key === "Home") return HISTORY_TABS[0];
  if (key === "End") return HISTORY_TABS[HISTORY_TABS.length - 1];
  if (key !== "ArrowLeft" && key !== "ArrowRight") return null;

  const currentIndex = HISTORY_TABS.indexOf(activeTab);
  const offset = key === "ArrowRight" ? 1 : -1;
  return HISTORY_TABS[
    (currentIndex + offset + HISTORY_TABS.length) % HISTORY_TABS.length
  ];
}

export function resolveHistoryDetailRequest(input: {
  activeTab: HistoryTab;
  selectedRecord: HistoryRecord | null;
  auditSource: HistoryAuditSource | null;
}): HistoryDetailRequest | null {
  if (
    input.activeTab === "incidents" &&
    input.selectedRecord?.kind === "incident" &&
    isTerminalIncident(input.selectedRecord.statusCode)
  ) {
    return {
      kind: "incident",
      id: input.selectedRecord.incidentId,
      key: input.selectedRecord.key,
    };
  }

  if (
    input.activeTab === "dispatches" &&
    input.selectedRecord?.kind === "dispatch" &&
    isTerminalDispatch(input.selectedRecord.statusCode)
  ) {
    return {
      kind: "dispatch",
      id: input.selectedRecord.dispatchId,
      key: input.selectedRecord.key,
    };
  }

  if (input.activeTab === "audit" && input.auditSource) {
    return {
      ...input.auditSource,
      key: `${input.auditSource.kind}:${input.auditSource.id}`,
    };
  }

  return null;
}

export function synchronizeHistoryAuditSource(
  activeTab: HistoryTab,
  current: HistoryAuditSource | null,
  request: HistoryDetailRequest | null,
): HistoryAuditSource | null {
  if (
    (activeTab === "incidents" || activeTab === "dispatches") &&
    request
  ) {
    return { kind: request.kind, id: request.id };
  }

  return current;
}

function eventCoordinates(event: OperationsAlert): OperationsCoordinates {
  return {
    latitude: coordinateValue(event.latitude),
    longitude: coordinateValue(event.longitude),
  };
}

export function projectEventHistoryRecord(
  event: OperationsAlert,
): HistoryEventRecord {
  return {
    kind: "event",
    key: `event:${event.id}`,
    id: event.id,
    reference: displayText(event.reference, "Event record"),
    emergencyType: displayText(event.emergencyType, "Type unavailable"),
    status: displayText(event.status, "Status unavailable"),
    description: cleanText(event.description),
    peopleCount:
      Number.isFinite(event.peopleCount) && event.peopleCount >= 0
        ? event.peopleCount
        : null,
    reportedAt: cleanTimestamp(event.reportedAt),
    receivedAt: cleanTimestamp(event.receivedAt),
    barangayDisplayName: cleanText(event.barangayDisplayName),
    districtNo: event.districtNo ?? null,
    coordinates: eventCoordinates(event),
    timestamp: latestKnownTimestamp([event.reportedAt, event.receivedAt]),
  };
}

export function projectIncidentHistoryRecord(
  incident: OperationalIncident,
): HistoryIncidentRecord {
  return {
    kind: "incident",
    key: `incident:${incident.incidentId}`,
    incidentId: incident.incidentId,
    reference: displayText(incident.incidentReference, "Incident record"),
    incidentTypeCode: displayText(incident.incidentTypeCode, "Type unavailable"),
    title: displayText(incident.title, "Incident details unavailable"),
    summary: cleanText(incident.summary),
    statusCode: displayText(incident.statusCode, "Status unavailable"),
    priorityCode: displayText(incident.priorityCode, "Priority unavailable"),
    linkedReportCount: incident.linkedReportCount,
    timestamp: cleanTimestamp(incident.latestStatusChangeAt),
  };
}

export function projectDispatchHistoryRecord(
  dispatch: OperationalDispatch,
): HistoryDispatchRecord {
  return {
    kind: "dispatch",
    key: `dispatch:${dispatch.dispatchId}`,
    dispatchId: dispatch.dispatchId,
    reference: displayText(dispatch.dispatchReference, "Dispatch record"),
    incidentReference: displayText(dispatch.incidentReference, "Incident reference unavailable"),
    teamCode: cleanText(dispatch.teamCode),
    responderCode: cleanText(dispatch.responderCode),
    vehicleCode: cleanText(dispatch.vehicleCode),
    statusCode: displayText(dispatch.statusCode, "Status unavailable"),
    requestedAt: cleanTimestamp(dispatch.requestedAt),
    updatedAt: cleanTimestamp(dispatch.updatedAt),
    timestamp: latestKnownTimestamp([dispatch.requestedAt, dispatch.updatedAt]),
  };
}

function auditRecordFromDetail(
  input: HistoryDetailInput,
): { recordKind: HistoryAuditSource["kind"]; recordId: number; reference: string; timeline: HistoryDetailInput["detail"]["timeline"] } {
  if (input.kind === "incident") {
    return {
      recordKind: "incident",
      recordId: input.detail.incidentId,
      reference: displayText(input.detail.incidentReference, "Incident record"),
      timeline: input.detail.timeline,
    };
  }

  return {
    recordKind: "dispatch",
    recordId: input.detail.dispatchId,
    reference: displayText(input.detail.dispatchReference, "Dispatch record"),
    timeline: input.detail.timeline,
  };
}

export function getAuditTimelineEntries(
  input: HistoryDetailInput,
): readonly HistoryTimelineEntry[] {
  if (input.kind === "incident") {
    return input.detail.timeline.filter((event) => event.eventType === "AUDIT");
  }

  return input.detail.timeline.filter((event) => event.eventType === "AUDIT");
}

export function orderHistoryTimeline(entries: readonly HistoryTimelineEntry[]): readonly HistoryTimelineEntry[] {
  return [...entries].sort((left, right) => {
    const a = cleanTimestamp(left.occurredAt), b = cleanTimestamp(right.occurredAt);
    if (a && b) return Date.parse(a) - Date.parse(b) || left.eventId - right.eventId || left.eventType.localeCompare(right.eventType);
    if (a || b) return a ? -1 : 1;
    return left.eventId - right.eventId || left.eventType.localeCompare(right.eventType);
  });
}

export function projectAuditRows(
  input: HistoryDetailInput,
): readonly HistoryAuditRecord[] {
  const source = auditRecordFromDetail(input);

  return getAuditTimelineEntries(input)
    .map((event) => {
      const actorUsername = cleanText(event.actorUsername);
      const occurredAt = cleanTimestamp(event.occurredAt);
      return {
        kind: "audit" as const,
        key: `${source.recordKind}:${source.recordId}:audit:${event.eventId}`,
        recordKind: source.recordKind,
        recordId: source.recordId,
        recordReference: source.reference,
        eventId: event.eventId,
        actionType: displayText(event.actionType, "Audit event"),
        statusCode: cleanText(event.statusCode),
        priorStatusCode: cleanText(event.priorStatusCode),
        occurredAt,
        actorUserId: event.actorUserId ?? null,
        actorUsername,
        actorLabel: actorUsername ?? "System / unavailable",
        reason: cleanText(event.reason),
        correlationId: cleanText(event.correlationId),
        timestamp: occurredAt,
      };
    })
    .sort(compareRecords);
}

function filterEvents(
  events: readonly OperationsAlert[],
  search: string,
): readonly HistoryEventRecord[] {
  return events
    .map(projectEventHistoryRecord)
    .filter((event) =>
      matchesSearch(
        [
          event.reference,
          event.emergencyType,
          event.status,
          event.description,
          event.peopleCount,
          event.barangayDisplayName,
          event.districtNo,
        ],
        search,
      ),
    )
    .sort(compareRecords);
}

function filterIncidents(
  incidents: readonly OperationalIncident[],
  search: string,
): readonly HistoryIncidentRecord[] {
  return incidents
    .filter((incident) => isTerminalIncident(incident.statusCode))
    .map(projectIncidentHistoryRecord)
    .filter((incident) =>
      matchesSearch(
        [
          incident.reference,
          incident.incidentTypeCode,
          incident.title,
          incident.summary,
          incident.statusCode,
          incident.priorityCode,
        ],
        search,
      ),
    )
    .sort(compareRecords);
}

function filterDispatches(
  dispatches: readonly OperationalDispatch[],
  search: string,
): readonly HistoryDispatchRecord[] {
  return dispatches
    .filter((dispatch) => isTerminalDispatch(dispatch.statusCode))
    .map(projectDispatchHistoryRecord)
    .filter((dispatch) =>
      matchesSearch(
        [
          dispatch.reference,
          dispatch.incidentReference,
          dispatch.teamCode,
          dispatch.responderCode,
          dispatch.vehicleCode,
          dispatch.statusCode,
        ],
        search,
      ),
    )
    .sort(compareRecords);
}

function filterAuditRows(
  rows: readonly HistoryAuditRecord[],
  search: string,
): readonly HistoryAuditRecord[] {
  return rows
    .filter((row) =>
      matchesSearch(
        [
          row.recordReference,
          row.actionType,
          row.statusCode,
          row.priorStatusCode,
          row.actorLabel,
          row.reason,
          row.correlationId,
        ],
        search,
      ),
    )
    .sort(compareRecords);
}

function resolveSelectedRecord(
  records: readonly HistoryRecord[],
  requestedKey: string | null,
): HistoryRecord | null {
  if (requestedKey) {
    const requested = records.find((record) => record.key === requestedKey);
    if (requested) return requested;
  }
  return records[0] ?? null;
}

export function deriveHistoryWorkspaceModel(
  input: HistoryWorkspaceInput,
): HistoryWorkspaceModel {
  const search = input.search.trim().toLowerCase();
  const allEventRecords = filterEvents(input.events, "");
  const allIncidentRecords = filterIncidents(input.incidents, "");
  const allDispatchRecords = filterDispatches(input.dispatches, "");
  const eventRecords = filterEvents(input.events, search);
  const incidentRecords = filterIncidents(input.incidents, search);
  const dispatchRecords = filterDispatches(input.dispatches, search);
  const validSource = input.auditSource?.kind === "incident"
    ? allIncidentRecords.some(record => record.incidentId === input.auditSource?.id)
    : input.auditSource?.kind === "dispatch"
      ? allDispatchRecords.some(record => record.dispatchId === input.auditSource?.id) : false;
  const matchingAuditDetail = validSource && input.auditDetail && input.auditSource &&
    input.auditDetail.kind === input.auditSource.kind &&
    (input.auditDetail.kind === "incident" ? input.auditDetail.detail.incidentId : input.auditDetail.detail.dispatchId) === input.auditSource.id;
  const allAuditRows = matchingAuditDetail && input.auditDetail ? projectAuditRows(input.auditDetail) : [];
  const auditRows = filterAuditRows(allAuditRows, search);
  const visibleRecords: readonly HistoryRecord[] =
    input.activeTab === "events"
      ? eventRecords
      : input.activeTab === "incidents"
        ? incidentRecords
        : input.activeTab === "dispatches"
          ? dispatchRecords
          : auditRows;
  const selectedRecord = resolveSelectedRecord(visibleRecords, input.selectedKey);
  const auditSourceRecord =
    input.auditSource?.kind === "incident"
      ? allIncidentRecords.find(
          (record) => record.incidentId === input.auditSource?.id,
        ) ?? null
      : input.auditSource?.kind === "dispatch"
        ? allDispatchRecords.find(
            (record) => record.dispatchId === input.auditSource?.id,
          ) ?? null
        : null;

  return {
    activeTab: input.activeTab,
    eventRecords,
    incidentRecords,
    dispatchRecords,
    auditRows,
    auditSourceRecord,
    visibleRecords,
    selectedKey: selectedRecord?.key ?? null,
    selectedRecord,
    counts: {
      events: allEventRecords.length,
      incidents: allIncidentRecords.length,
      dispatches: allDispatchRecords.length,
      audit: allAuditRows.length,
    },
  };
}
