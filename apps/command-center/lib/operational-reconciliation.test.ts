import { describe, expect, it } from "vitest";

import {
  createReconciliationCursor,
  planOperationalReconciliation,
} from "./operational-reconciliation";

describe("operational reconciliation planning", () => {
  it("recovers a missed committed event by refreshing the aggregate and selected detail", () => {
    const result = planOperationalReconciliation(
      {
        trigger: "event",
        selectedIncidentId: 44,
        selectedDispatchId: 71,
        event: {
          eventId: "event-1",
          eventName: "incident.updated",
          entityId: 44,
          updatedAt: "2026-09-20T08:00:00.000Z",
        },
      },
      createReconciliationCursor(),
    );

    expect(result.intent).toEqual({
      accepted: true,
      refreshSnapshot: true,
      refetchIncidentId: 44,
      refetchDispatchId: null,
    });
  });

  it("does not repeat semantic refresh work for duplicate or out-of-order events", () => {
    const first = planOperationalReconciliation(
      {
        trigger: "event",
        selectedIncidentId: 44,
        selectedDispatchId: null,
        event: {
          eventId: "event-1",
          eventName: "incident.updated",
          entityId: 44,
          entityVersion: 3,
        },
      },
      createReconciliationCursor(),
    );
    const duplicate = planOperationalReconciliation(
      {
        trigger: "event",
        selectedIncidentId: 44,
        selectedDispatchId: null,
        event: {
          eventId: "event-1",
          eventName: "incident.updated",
          entityId: 44,
          entityVersion: 3,
        },
      },
      first.cursor,
    );
    const older = planOperationalReconciliation(
      {
        trigger: "event",
        selectedIncidentId: 44,
        selectedDispatchId: null,
        event: {
          eventId: "event-0",
          eventName: "incident.updated",
          entityId: 44,
          entityVersion: 2,
        },
      },
      first.cursor,
    );

    expect(duplicate.intent).toMatchObject({ accepted: false, refreshSnapshot: false });
    expect(older.intent).toMatchObject({ accepted: false, refreshSnapshot: false });
  });

  it("treats reconnect and command conflicts as authoritative selected-detail refetches", () => {
    const reconnect = planOperationalReconciliation(
      {
        trigger: "reconnect",
        selectedIncidentId: 44,
        selectedDispatchId: 71,
      },
      createReconciliationCursor(),
    );
    const conflict = planOperationalReconciliation(
      {
        trigger: "command",
        selectedIncidentId: 44,
        selectedDispatchId: 71,
      },
      reconnect.cursor,
    );

    expect(reconnect.intent).toEqual({
      accepted: true,
      refreshSnapshot: true,
      refetchIncidentId: 44,
      refetchDispatchId: 71,
    });
    expect(conflict.intent).toEqual(reconnect.intent);
  });
});
