import { describe, expect, it } from "vitest";

import type { OperationsAlert } from "./operations-types";
import type { OperationalSnapshot } from "./operational-types";
import { deriveOperatorOverview, isReadyTeam } from "./operator-overview-model";

const receivedAlert: OperationsAlert = {
  id: "101",
  reference: "SOS-20260922-000101",
  status: "RECEIVED",
  emergencyType: "FIRE",
  peopleCount: 3,
  latitude: 14.676,
  longitude: 121.0437,
  reportedAt: "2026-09-22T08:20:00.000Z",
};

const verifiedAlert: OperationsAlert = {
  id: "102",
  reference: "SOS-20260922-000102",
  status: "VERIFIED",
  emergencyType: "MEDICAL",
  peopleCount: 1,
  latitude: 14.677,
  longitude: 121.044,
  reportedAt: "2026-09-22T08:10:00.000Z",
};

const snapshot: OperationalSnapshot = {
  incidents: [
    {
      incidentId: 11,
      incidentReference: "INC-20260922-0011",
      incidentTypeCode: "FIRE",
      title: "Batasan Hills warehouse fire",
      summary: "Smoke reported near the loading bay.",
      statusCode: "OPEN",
      priorityCode: "CRITICAL",
      coordinates: { latitude: 14.676, longitude: 121.0437 },
      linkedReportCount: 1,
      activeDispatchCount: 0,
      latestStatusChangeAt: "2026-09-22T08:25:00.000Z",
    },
    {
      incidentId: 12,
      incidentReference: "INC-20260922-0012",
      incidentTypeCode: "MEDICAL",
      title: "Medical response at District 2",
      summary: null,
      statusCode: "IN_PROGRESS",
      priorityCode: "HIGH",
      coordinates: { latitude: 14.677, longitude: 121.044 },
      linkedReportCount: 1,
      activeDispatchCount: 1,
      latestStatusChangeAt: "2026-09-22T08:24:00.000Z",
    },
    {
      incidentId: 13,
      incidentReference: "INC-20260922-0013",
      incidentTypeCode: "FLOOD",
      title: "Closed flood report",
      summary: null,
      statusCode: "CLOSED",
      priorityCode: "CRITICAL",
      coordinates: { latitude: 14.678, longitude: 121.045 },
      linkedReportCount: 1,
      activeDispatchCount: 0,
      latestStatusChangeAt: "2026-09-22T07:00:00.000Z",
    },
  ],
  dispatches: [
    {
      dispatchId: 21,
      dispatchReference: "DSP-20260922-0021",
      incidentId: 12,
      incidentReference: "INC-20260922-0012",
      teamId: 4,
      teamCode: "QC-MED-04",
      responderId: 9,
      responderCode: "UNIT-09",
      vehicleId: 3,
      vehicleCode: "AMB-03",
      statusCode: "EN_ROUTE",
      requestedAt: "2026-09-22T08:22:00.000Z",
      updatedAt: "2026-09-22T08:26:00.000Z",
    },
    {
      dispatchId: 22,
      dispatchReference: "DSP-20260922-0022",
      incidentId: 13,
      incidentReference: "INC-20260922-0013",
      teamId: null,
      teamCode: null,
      responderId: null,
      responderCode: null,
      vehicleId: null,
      vehicleCode: null,
      statusCode: "COMPLETED",
      requestedAt: "2026-09-22T06:50:00.000Z",
      updatedAt: "2026-09-22T07:05:00.000Z",
    },
  ],
  teams: [
    {
      teamId: 4,
      teamCode: "QC-MED-04",
      teamName: "Medical response",
      statusCode: "ACTIVE",
      availableResponderCount: 2,
      activeDispatchCount: 0,
      baseLocation: { latitude: 14.68, longitude: 121.05 },
    },
    {
      teamId: 5,
      teamCode: "QC-FIRE-05",
      teamName: "Fire response",
      statusCode: "ACTIVE",
      availableResponderCount: 2,
      activeDispatchCount: 1,
      baseLocation: { latitude: 14.681, longitude: 121.051 },
    },
    {
      teamId: 6,
      teamCode: "QC-RESCUE-06",
      teamName: "Rescue response",
      statusCode: "ACTIVE",
      availableResponderCount: 0,
      activeDispatchCount: 0,
      baseLocation: { latitude: 14.682, longitude: 121.052 },
    },
  ],
  responders: [
    {
      responderId: 9,
      responderCode: "UNIT-09",
      displayName: "Responder 09",
      teamId: 4,
      teamCode: "QC-MED-04",
      statusCode: "AVAILABLE",
    },
    {
      responderId: 10,
      responderCode: "UNIT-10",
      displayName: "Responder 10",
      teamId: 5,
      teamCode: "QC-FIRE-05",
      statusCode: "ASSIGNED",
    },
  ],
  vehicles: [
    {
      vehicleId: 3,
      vehicleCode: "AMB-03",
      vehicleType: "Ambulance",
      teamId: 4,
      statusCode: "AVAILABLE",
    },
  ],
  inventory: [],
};

describe("operator overview model", () => {
  it("keeps protected measures honest when no operational snapshot is available", () => {
    const model = deriveOperatorOverview({
      alerts: [receivedAlert, verifiedAlert],
      publicLoading: false,
      snapshot: null,
      authenticated: false,
      operationalLoading: false,
    });

    expect(model.access).toBe("requires-auth");
    expect(model.metrics).toHaveLength(4);
    expect(model.metrics[0]).toMatchObject({
      key: "attention",
      value: "1",
      availability: "ready",
    });
    expect(model.metrics.slice(1)).toEqual([
      expect.objectContaining({ key: "responding", value: "—", availability: "requires-auth" }),
      expect.objectContaining({ key: "capacity", value: "—", availability: "requires-auth" }),
      expect.objectContaining({ key: "critical", value: "—", availability: "requires-auth" }),
    ]);
    expect(model.activeResponses).toEqual([]);
    expect(model.readiness).toEqual({
      state: "requires-auth",
      message: "Sign in to view response capacity.",
    });
  });

  it("counts critical and unattended incidents and maps active dispatches without inventing ETA", () => {
    const model = deriveOperatorOverview({
      alerts: [],
      publicLoading: false,
      snapshot,
      authenticated: true,
      operationalLoading: false,
    });

    expect(model.access).toBe("ready");
    expect(model.metrics).toEqual([
      expect.objectContaining({ key: "attention", value: "1" }),
      expect.objectContaining({ key: "responding", value: "1" }),
      expect.objectContaining({ key: "capacity", value: "1 / 1" }),
      expect.objectContaining({ key: "critical", value: "1" }),
    ]);
    expect(model.attention).toEqual([
      expect.objectContaining({
        source: "operational",
        reference: "INC-20260922-0011",
        reason: "No active dispatch",
      }),
    ]);
    expect(model.activeResponses).toEqual([
      {
        dispatchReference: "DSP-20260922-0021",
        incidentReference: "INC-20260922-0012",
        title: "Medical response at District 2",
        category: "MEDICAL",
        location: "14.67700, 121.04400",
        team: "QC-MED-04",
        unit: "UNIT-09",
        status: "En route",
        timestamp: "2026-09-22T08:26:00.000Z",
      },
    ]);
    expect(model.readiness).toEqual({
      state: "ready",
      items: [
        { key: "teams", label: "Teams ready", value: "1", total: 3, detail: "Available for assignment" },
        { key: "responders", label: "Units ready", value: "1", total: 2, detail: "Available responders" },
        { key: "vehicles", label: "Vehicles ready", value: "1", total: 1, detail: "Available vehicles" },
      ],
    });
  });

  it("counts only active teams with idle dispatch capacity and available responders", () => {
    expect(snapshot.teams.filter(isReadyTeam).map((team) => team.teamCode)).toEqual([
      "QC-MED-04",
    ]);
    expect(isReadyTeam({ ...snapshot.teams[0], activeDispatchCount: 1 })).toBe(false);
    expect(isReadyTeam({ ...snapshot.teams[0], availableResponderCount: 0 })).toBe(false);
    expect(isReadyTeam({ ...snapshot.teams[0], statusCode: "AVAILABLE" })).toBe(false);

    const model = deriveOperatorOverview({
      alerts: [],
      publicLoading: false,
      snapshot,
      authenticated: true,
      operationalLoading: false,
    });
    expect(model.metrics[2]).toMatchObject({
      key: "capacity",
      value: "1 / 1",
    });
  });

  it("retains an unmatched received SOS report in ready-state attention", () => {
    const model = deriveOperatorOverview({
      alerts: [receivedAlert],
      publicLoading: false,
      snapshot,
      authenticated: true,
      operationalLoading: false,
    });

    expect(model.metrics[0]).toMatchObject({
      key: "attention",
      value: "2",
    });
    expect(model.attention).toHaveLength(2);
    expect(model.attention).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: "operational",
          reference: "INC-20260922-0011",
        }),
        expect.objectContaining({
          source: "public",
          reference: receivedAlert.reference,
          reason: "Received SOS report",
        }),
      ]),
    );
  });

  it("excludes an exactly linked received SOS report from duplicate attention", () => {
    const linkedSnapshot: OperationalSnapshot = {
      ...snapshot,
      incidents: snapshot.incidents.map((incident) =>
        incident.incidentId === 11
          ? {
              ...incident,
              title: `${incident.title} · ${receivedAlert.reference}`,
              linkedReportIds: [101],
            }
          : incident,
      ),
    };
    const model = deriveOperatorOverview({
      alerts: [receivedAlert],
      publicLoading: false,
      snapshot: linkedSnapshot,
      authenticated: true,
      operationalLoading: false,
    });

    expect(model.metrics[0]).toMatchObject({
      key: "attention",
      value: "1",
    });
    expect(model.attention).toHaveLength(1);
    expect(model.attention).toEqual([
      expect.objectContaining({
        source: "operational",
        reference: "INC-20260922-0011",
      }),
    ]);
  });

  it("does not show zero while public reports are still loading", () => {
    const model = deriveOperatorOverview({
      alerts: [],
      publicLoading: true,
      snapshot: null,
      authenticated: false,
      operationalLoading: false,
    });

    expect(model.metrics[0]).toMatchObject({
      key: "attention",
      value: "—",
      availability: "loading",
    });
  });

  it("does not invent follow-up for unmatched verified reports or missing report geography", () => {
    const model = deriveOperatorOverview({
      alerts: [verifiedAlert, { ...receivedAlert, latitude: Number.NaN, longitude: Number.NaN }],
      publicLoading: false, snapshot: null, authenticated: false, operationalLoading: false,
    });
    expect(model.attention).toHaveLength(1);
    expect(model.attention[0]).toMatchObject({ reference: receivedAlert.reference, category: "FIRE", location: "Location not recorded" });
  });

  it("reports actual listed denominators without fabricated capacity or ETA fields", () => {
    const model = deriveOperatorOverview({
      alerts: [], publicLoading: false, snapshot: { ...snapshot, teams: [], responders: [], vehicles: [] },
      authenticated: true, operationalLoading: false,
    });
    expect(model.readiness.state).toBe("ready");
    if (model.readiness.state === "ready") {
      expect(model.readiness.items.map(item => [item.value, item.total])).toEqual([["0", 0], ["0", 0], ["0", 0]]);
    }
    expect(model.activeResponses[0]).not.toHaveProperty("eta");
  });
});
