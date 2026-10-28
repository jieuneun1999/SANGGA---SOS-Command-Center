import { describe, expect, it } from "vitest";

import type { OperationsAlert } from "./operations-types";
import type {
  OperationalDispatch,
  OperationalDispatchDetail,
  OperationalIncident,
  OperationalIncidentDetail,
} from "./operational-types";
import {
  deriveHistoryWorkspaceModel,
  getHistoryTabForKey,
  getAuditTimelineEntries,
  isTerminalDispatch,
  isTerminalIncident,
  projectAuditRows,
  projectDispatchHistoryRecord,
  projectEventHistoryRecord,
  projectIncidentHistoryRecord,
  resolveHistoryDetailRequest,
  synchronizeHistoryAuditSource,
  orderHistoryTimeline,
  formatHistoryTimestamp,
  type HistoryWorkspaceInput,
} from "./history-workspace-model";

const eventOne: OperationsAlert = {
  id: "event-1",
  reference: "SOS-001",
  status: "VERIFIED",
  emergencyType: "FIRE",
  peopleCount: 2,
  latitude: 14.676,
  longitude: 121.0437,
  description: "Smoke reported near the market.",
  reportedAt: "2026-09-21T08:00:00.000Z",
  receivedAt: "2026-09-21T08:01:00.000Z",
  barangayDisplayName: "Bago Bantay",
  districtNo: 1,
};

const eventTwo: OperationsAlert = {
  ...eventOne,
  id: "event-2",
  reference: "SOS-002",
  emergencyType: "MEDICAL",
  peopleCount: 1,
  description: null,
  reportedAt: null,
  receivedAt: null,
};

const incidentOne: OperationalIncident = {
  incidentId: 11,
  incidentReference: "INC-011",
  incidentTypeCode: "FIRE",
  title: "Market smoke",
  summary: "Smoke reported near the market.",
  statusCode: "RESOLVED",
  priorityCode: "HIGH",
  coordinates: { latitude: 14.676, longitude: 121.0437 },
  linkedReportCount: 1,
  activeDispatchCount: 0,
  latestStatusChangeAt: "2026-09-21T09:00:00.000Z",
};

const incidentTwo: OperationalIncident = {
  ...incidentOne,
  incidentId: 12,
  incidentReference: "INC-012",
  title: "Closed medical call",
  summary: "Medical response closed.",
  statusCode: "CLOSED",
  priorityCode: "MEDIUM",
  latestStatusChangeAt: null,
};

const dispatchOne: OperationalDispatch = {
  dispatchId: 21,
  dispatchReference: "DSP-021",
  incidentId: 11,
  incidentReference: "INC-011",
  teamId: 31,
  teamCode: "TEAM-31",
  responderId: 41,
  responderCode: "UNIT-41",
  vehicleId: 51,
  vehicleCode: "TRUCK-51",
  statusCode: "COMPLETED",
  requestedAt: "2026-09-21T09:15:00.000Z",
  updatedAt: "2026-09-21T09:45:00.000Z",
};

const dispatchTwo: OperationalDispatch = {
  ...dispatchOne,
  dispatchId: 22,
  dispatchReference: "DSP-022",
  teamCode: "TEAM-32",
  statusCode: "CANCELLED",
  requestedAt: null,
  updatedAt: null,
};

const incidentDetail: OperationalIncidentDetail = {
  ...incidentOne,
  linkedReports: [],
  timeline: [
    {
      eventId: 100,
      eventType: "STATUS",
      actionType: "STATUS_CHANGED",
      statusCode: "RESOLVED",
      priorStatusCode: "IN_PROGRESS",
      occurredAt: "2026-09-21T09:00:00.000Z",
      actorUserId: 7,
      actorUsername: "operator-seven",
      reason: "Situation closed.",
      correlationId: "corr-100",
    },
    {
      eventId: 101,
      eventType: "AUDIT",
      actionType: "PRIORITY_REVIEWED",
      statusCode: "HIGH",
      priorStatusCode: "MEDIUM",
      occurredAt: "2026-09-21T08:30:00.000Z",
      actorUserId: null,
      actorUsername: null,
      reason: null,
      correlationId: "corr-101",
    },
  ],
};

const dispatchDetail: OperationalDispatchDetail = {
  ...dispatchOne,
  resourceAllocations: [],
  timeline: [
    {
      eventId: 200,
      eventType: "HISTORY",
      actionType: "COMPLETED",
      statusCode: "COMPLETED",
      priorStatusCode: "ARRIVED",
      occurredAt: "2026-09-21T09:45:00.000Z",
      actorUserId: 8,
      actorUsername: "operator-eight",
      reason: "Unit returned.",
      correlationId: "corr-200",
    },
    {
      eventId: 201,
      eventType: "AUDIT",
      actionType: "DISPATCH_REVIEWED",
      statusCode: "COMPLETED",
      priorStatusCode: "ARRIVED",
      occurredAt: "2026-09-21T09:40:00.000Z",
      actorUserId: 8,
      actorUsername: "operator-eight",
      reason: "Reviewed by supervisor.",
      correlationId: "corr-201",
    },
  ],
};

function input(overrides: Partial<HistoryWorkspaceInput> = {}): HistoryWorkspaceInput {
  return {
    events: [eventTwo, eventOne],
    incidents: [incidentTwo, incidentOne],
    dispatches: [dispatchTwo, dispatchOne],
    activeTab: "events",
    search: "",
    selectedKey: null,
    auditSource: null,
    auditDetail: null,
    ...overrides,
  };
}

describe("history workspace model", () => {
  it("formats the recorded instant in Manila including the year, without interpreting UTC as local time", () => {
    expect(formatHistoryTimestamp("2026-12-31T20:30:00Z")).toBe("Jan 1, 2027, 4:30 AM PHT");
    expect(formatHistoryTimestamp("2026-12-31T20:30:00Z", "date")).toBe("Jan 1, 2027");
    expect(formatHistoryTimestamp(null)).toBe("Time unavailable");
    expect(formatHistoryTimestamp("invalid")).toBe("Time unavailable");
  });
  it("never projects audit rows from a stale, mismatched or no-longer-terminal source", () => {
    for (const auditSource of [null, { kind: "incident" as const, id: 12 }, { kind: "dispatch" as const, id: 21 }]) {
      expect(deriveHistoryWorkspaceModel(input({ activeTab: "audit", auditSource, auditDetail: { kind: "incident", detail: incidentDetail } })).auditRows).toEqual([]);
    }
    expect(deriveHistoryWorkspaceModel(input({ activeTab: "audit", incidents: [{ ...incidentOne, statusCode: "OPEN" }], auditSource: { kind: "incident", id: 11 }, auditDetail: { kind: "incident", detail: incidentDetail } })).auditRows).toEqual([]);
  });

  it("orders only returned timeline entries chronologically, with stable ties and unknown times last", () => {
    const original = incidentDetail.timeline[0];
    const entries = [{ ...original, eventId: 9, occurredAt: null }, { ...original, eventId: 4 }, { ...original, eventId: 3 }, { ...original, eventId: 8, occurredAt: "invalid" }, { ...original, eventId: 2, occurredAt: "2026-09-21T08:00:00Z" }];
    expect(orderHistoryTimeline(entries).map(entry => entry.eventId)).toEqual([2, 3, 4, 8, 9]);
    expect(entries.map(entry => entry.eventId)).toEqual([9, 4, 3, 8, 2]);
  });
  it("recognizes only terminal incident and dispatch statuses", () => {
    expect(isTerminalIncident("RESOLVED")).toBe(true);
    expect(isTerminalIncident("CLOSED")).toBe(true);
    expect(isTerminalIncident("IN_PROGRESS")).toBe(false);
    expect(isTerminalDispatch("COMPLETED")).toBe(true);
    expect(isTerminalDispatch("CANCELLED")).toBe(true);
    expect(isTerminalDispatch("ARRIVED")).toBe(false);
  });

  it("projects event facts and sorts newest known timestamps before unknown values", () => {
    const projection = projectEventHistoryRecord(eventOne);

    expect(projection).toMatchObject({
      kind: "event",
      key: "event:event-1",
      reference: "SOS-001",
      peopleCount: 2,
      barangayDisplayName: "Bago Bantay",
      timestamp: "2026-09-21T08:01:00.000Z",
    });

    const model = deriveHistoryWorkspaceModel(input());
    expect(model.visibleRecords.map((record) => record.key)).toEqual([
      "event:event-1",
      "event:event-2",
    ]);
    expect(model.visibleRecords[1]?.timestamp).toBeNull();
  });

  it("filters archive scopes to terminal records and searches actual fields", () => {
    const incidentModel = deriveHistoryWorkspaceModel(
      input({ activeTab: "incidents", search: "market" }),
    );
    expect(incidentModel.visibleRecords.map((record) => record.key)).toEqual([
      "incident:11",
    ]);

    const dispatchModel = deriveHistoryWorkspaceModel(
      input({ activeTab: "dispatches", search: "TEAM-31" }),
    );
    expect(dispatchModel.visibleRecords.map((record) => record.key)).toEqual([
      "dispatch:21",
    ]);
    expect(dispatchModel.counts).toMatchObject({ incidents: 2, dispatches: 2 });
  });

  it("falls back to a visible record after tab or search changes", () => {
    const model = deriveHistoryWorkspaceModel(
      input({ activeTab: "incidents", selectedKey: "event:event-1" }),
    );

    expect(model.selectedKey).toBe("incident:11");
    expect(model.selectedRecord).toEqual(
      expect.objectContaining({ kind: "incident", incidentId: 11 }),
    );
  });

  it("projects archive records without inventing terminal timestamps", () => {
    expect(projectIncidentHistoryRecord(incidentOne)).toMatchObject({
      kind: "incident",
      reference: "INC-011",
      title: "Market smoke",
      linkedReportCount: 1,
      timestamp: "2026-09-21T09:00:00.000Z",
    });
    expect(projectDispatchHistoryRecord(dispatchOne)).toMatchObject({
      kind: "dispatch",
      reference: "DSP-021",
      incidentReference: "INC-011",
      teamCode: "TEAM-31",
      responderCode: "UNIT-41",
      vehicleCode: "TRUCK-51",
      timestamp: "2026-09-21T09:45:00.000Z",
    });
    expect(projectDispatchHistoryRecord(dispatchTwo).timestamp).toBeNull();
  });

  it("projects only audit timeline entries and keeps missing actors unavailable", () => {
    const incidentRows = projectAuditRows({ kind: "incident", detail: incidentDetail });
    const dispatchRows = projectAuditRows({ kind: "dispatch", detail: dispatchDetail });

    expect(incidentRows).toHaveLength(1);
    expect(incidentRows[0]).toMatchObject({
      recordKind: "incident",
      recordId: 11,
      actionType: "PRIORITY_REVIEWED",
      actorLabel: "System / unavailable",
      correlationId: "corr-101",
    });
    expect(dispatchRows).toHaveLength(1);
    expect(dispatchRows[0]).toMatchObject({
      recordKind: "dispatch",
      recordId: 21,
      actorLabel: "operator-eight",
    });

    expect(
      deriveHistoryWorkspaceModel(
        input({
          activeTab: "audit",
          auditSource: { kind: "incident", id: 11 },
          auditDetail: { kind: "incident", detail: incidentDetail },
        }),
      ).auditRows,
    ).toHaveLength(1);
    expect(
      deriveHistoryWorkspaceModel(
        input({ activeTab: "audit", auditSource: { kind: "incident", id: 999 } }),
      ).auditSourceRecord,
    ).toBeNull();
  });

  it("keeps detail requests keyed by the selected record across Audit", () => {
    const incidentRecord = projectIncidentHistoryRecord(incidentOne);
    const dispatchRecord = projectDispatchHistoryRecord(dispatchOne);

    expect(
      resolveHistoryDetailRequest({
        activeTab: "incidents",
        selectedRecord: incidentRecord,
        auditSource: null,
      }),
    ).toEqual({ kind: "incident", id: 11, key: "incident:11" });
    expect(
      resolveHistoryDetailRequest({
        activeTab: "audit",
        selectedRecord: null,
        auditSource: { kind: "incident", id: 11 },
      }),
    ).toEqual({ kind: "incident", id: 11, key: "incident:11" });
    expect(
      resolveHistoryDetailRequest({
        activeTab: "dispatches",
        selectedRecord: dispatchRecord,
        auditSource: null,
      }),
    ).toEqual({ kind: "dispatch", id: 21, key: "dispatch:21" });
    expect(
      resolveHistoryDetailRequest({
        activeTab: "events",
        selectedRecord: incidentRecord,
        auditSource: { kind: "incident", id: 11 },
      }),
    ).toBeNull();
  });

  it("synchronizes an auto-selected archive request while preserving its source elsewhere", () => {
    const archiveModel = deriveHistoryWorkspaceModel(
      input({ activeTab: "incidents", selectedKey: null, auditSource: null }),
    );
    const incidentRecord = archiveModel.selectedRecord;
    expect(incidentRecord).toEqual(
      expect.objectContaining({ kind: "incident", incidentId: 11 }),
    );
    const request = resolveHistoryDetailRequest({
      activeTab: "incidents",
      selectedRecord: incidentRecord,
      auditSource: null,
    });

    expect(synchronizeHistoryAuditSource("incidents", null, request)).toEqual({
      kind: "incident",
      id: 11,
    });
    expect(
      synchronizeHistoryAuditSource("audit", { kind: "incident", id: 11 }, request),
    ).toEqual({ kind: "incident", id: 11 });
    expect(
      synchronizeHistoryAuditSource("events", { kind: "incident", id: 11 }, null),
    ).toEqual({ kind: "incident", id: 11 });
  });

  it("exposes only audit timeline entries for the audit inspector", () => {
    expect(getAuditTimelineEntries({ kind: "incident", detail: incidentDetail }).map((event) => event.eventId)).toEqual([101]);
    expect(getAuditTimelineEntries({ kind: "dispatch", detail: dispatchDetail }).map((event) => event.eventId)).toEqual([201]);
  });

  it("supports roving tab navigation without inventing other keys", () => {
    expect(getHistoryTabForKey("events", "ArrowRight")).toBe("incidents");
    expect(getHistoryTabForKey("audit", "ArrowRight")).toBe("events");
    expect(getHistoryTabForKey("events", "ArrowLeft")).toBe("audit");
    expect(getHistoryTabForKey("dispatches", "Home")).toBe("events");
    expect(getHistoryTabForKey("incidents", "End")).toBe("audit");
    expect(getHistoryTabForKey("events", "Enter")).toBeNull();
  });
});
