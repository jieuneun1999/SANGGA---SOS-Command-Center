import { describe, expect, it } from "vitest";

import {
  applyOperationsEvent,
  createOperationsState,
  deriveOperations,
  deriveOperationalMetrics,
  initialSelectedAlertId,
  reconcileOperationsSnapshot,
} from "./operations-state.js";

type Alert = {
  id: string;
  reference: string;
  status: "RECEIVED" | "VERIFIED";
  emergencyType: string;
  peopleCount: number;
  latitude: number;
  longitude: number;
};

const firstAlert: Alert = {
  id: "sos-1",
  reference: "SOS-20260902-000101",
  status: "RECEIVED",
  emergencyType: "FIRE",
  peopleCount: 3,
  latitude: 14.676,
  longitude: 121.0437,
};

const initialSnapshot = {
  sosInbox: [firstAlert],
  responders: [
    {
      id: "vehicle-1",
      teamId: "team-1",
      status: "AVAILABLE",
      coordinates: { latitude: 14.68, longitude: 121.05 },
    },
  ],
  evacuationCenters: [
    {
      id: "center-1",
      name: "District 4 Covered Court",
      coordinates: { latitude: 14.675, longitude: 121.045 },
    },
  ],
  hospitals: [
    {
      id: "hospital-1",
      name: "Quezon City General Hospital",
      coordinates: { latitude: 14.65, longitude: 121.04 },
    },
  ],
};

const createdAlert: Alert = {
  id: "sos-2",
  reference: "SOS-20260902-000102",
  status: "RECEIVED",
  emergencyType: "MEDICAL",
  peopleCount: 1,
  latitude: 14.677,
  longitude: 121.044,
};

describe("command-center operations state contract", () => {
  it("builds coherent state from the initial snapshot", () => {
    const state = createOperationsState(initialSnapshot);

    expect(state).toMatchObject({
      alerts: initialSnapshot.sosInbox,
      responders: initialSnapshot.responders,
      evacuationCenters: initialSnapshot.evacuationCenters,
      hospitals: initialSnapshot.hospitals,
      selectedAlertId: null,
      newAlertIds: [],
    });
  });

  it("prepends a new SOS, flags it NEW, and deduplicates repeated events", () => {
    const state = createOperationsState(initialSnapshot);
    const added = applyOperationsEvent(state, {
      type: "sos.created",
      payload: createdAlert,
    });

    expect(added.alerts[0]).toEqual(createdAlert);
    expect(added.newAlertIds).toContain(createdAlert.id);

    const deduplicated = applyOperationsEvent(added, {
      type: "sos.created",
      payload: createdAlert,
    });
    expect(
      deduplicated.alerts.filter(
        (alert: Alert) => alert.id === createdAlert.id,
      ),
    ).toHaveLength(1);
    expect(
      deduplicated.newAlertIds.filter((id: string) => id === createdAlert.id),
    ).toHaveLength(1);
  });

  it("updates status to VERIFIED, clears new-alert motion, and preserves selection", () => {
    const state = {
      ...createOperationsState(initialSnapshot),
      selectedAlertId: firstAlert.id,
      newAlertIds: [firstAlert.id],
    };
    const updated = applyOperationsEvent(state, {
      type: "sos.updated",
      payload: { ...firstAlert, status: "VERIFIED" },
    });

    expect(updated.alerts).toEqual([
      expect.objectContaining({ id: firstAlert.id, status: "VERIFIED" }),
    ]);
    expect(updated.newAlertIds).not.toContain(firstAlert.id);
    expect(updated.selectedAlertId).toBe(firstAlert.id);
  });

  it("derives status counts and filtered alerts for operator controls", () => {
    const state = applyOperationsEvent(createOperationsState(initialSnapshot), {
      type: "sos.created",
      payload: createdAlert,
    });
    const derived = deriveOperations(state, { status: "RECEIVED" });

    expect(derived.statusCounts).toEqual({ RECEIVED: 2 });
    expect(derived.filteredAlerts).toHaveLength(2);
    expect(derived.filteredAlerts.map((alert: Alert) => alert.id)).toEqual([
      "sos-2",
      "sos-1",
    ]);
  });

  it.each(["sos.created", "sos.updated"] as const)(
    "keeps acknowledgement and selection when a delayed %s carries RECEIVED",
    (type) => {
      const verified = {
        ...createOperationsState({
          ...initialSnapshot,
          sosInbox: [{ ...firstAlert, status: "VERIFIED" }],
        }),
        selectedAlertId: firstAlert.id,
      };
      const replayed = applyOperationsEvent(verified, {
        type,
        payload: firstAlert,
      });

      expect(replayed.alerts).toEqual(verified.alerts);
      expect(replayed.newAlertIds).toEqual([]);
      expect(replayed.selectedAlertId).toBe(firstAlert.id);
      expect(deriveOperations(replayed).statusCounts).toEqual({ VERIFIED: 1 });
    },
  );

  it("reconciles a reconnect snapshot without duplicate markers or stale selection", () => {
    const state = {
      ...applyOperationsEvent(createOperationsState(initialSnapshot), {
        type: "sos.created",
        payload: createdAlert,
      }),
      selectedAlertId: createdAlert.id,
    };
    const reconciled = reconcileOperationsSnapshot(state, {
      ...initialSnapshot,
      sosInbox: [createdAlert, firstAlert],
    });

    expect(reconciled.alerts.map((alert: Alert) => alert.id)).toEqual([
      "sos-2",
      "sos-1",
    ]);
    expect(
      new Set(reconciled.alerts.map((alert: Alert) => alert.id)).size,
    ).toBe(2);
    expect(reconciled.selectedAlertId).toBe(createdAlert.id);

    const selectionRemoved = reconcileOperationsSnapshot(
      reconciled,
      initialSnapshot,
    );
    expect(selectionRemoved.selectedAlertId).toBeNull();
  });

  it("selects the first newest alert only when the operator has no selection", () => {
    expect(initialSelectedAlertId([firstAlert, createdAlert], null)).toBe(firstAlert.id);
    expect(initialSelectedAlertId([firstAlert, createdAlert], createdAlert.id)).toBe(createdAlert.id);
    expect(initialSelectedAlertId([], null)).toBeNull();
  });

  it("uses operational incidents and dispatches for authenticated metrics", () => {
    expect(
      deriveOperationalMetrics(
        {
          incidents: [
            { statusCode: "OPEN" },
            { statusCode: "CLOSED" },
          ],
          dispatches: [
            { statusCode: "EN_ROUTE" },
            { statusCode: "APPROVED" },
            { statusCode: "COMPLETED" },
          ],
        } as never,
        true,
        5,
      ),
    ).toEqual({
      activeLabel: "Active incidents",
      activeValue: "1",
      activeSubline: "5 total reports",
      telemetryValue: "2 active",
      telemetrySubline: "1 APPROVED · 1 EN_ROUTE",
    });
  });

  it("uses truthful report and locked telemetry wording before operator sign-in", () => {
    expect(deriveOperationalMetrics(null, false, 5)).toEqual({
      activeLabel: "SOS reports",
      activeValue: "5",
      activeSubline: "Oracle report inbox",
      telemetryValue: "LOCKED",
      telemetrySubline: "Sign in for dispatch telemetry",
    });
  });
});
