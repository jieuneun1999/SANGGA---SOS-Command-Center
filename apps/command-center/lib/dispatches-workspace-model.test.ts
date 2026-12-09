import { describe, expect, it } from "vitest";

import type { OperationalDispatch, OperationalDispatchDetail } from "./operational-types";
import {
  DEFAULT_DISPATCH_FILTERS,
  buildDispatchLifecycle,
  buildDispatchProjection,
  deriveDispatchesWorkspaceModel,
  dispatchStepTimestamp,
  filterDispatches,
  nextDispatchAction,
  canCancelDispatch,
  type DispatchAction,
} from "./dispatches-workspace-model";

const recommendedDispatch: OperationalDispatch = {
  dispatchId: 11,
  dispatchReference: "DSP-20260922-0011",
  incidentId: 101,
  incidentReference: "INC-20260922-0101",
  teamId: 4,
  teamCode: "QC-FIRE-04",
  responderId: 9,
  responderCode: "UNIT-09",
  vehicleId: 3,
  vehicleCode: "TRK-03",
  statusCode: "RECOMMENDED",
  requestedAt: "2026-09-22T08:10:00.000Z",
  updatedAt: "2026-09-22T08:12:00.000Z",
};

const approvedDispatch: OperationalDispatch = {
  ...recommendedDispatch,
  dispatchId: 12,
  dispatchReference: "DSP-20260922-0012",
  incidentId: 102,
  incidentReference: "INC-20260922-0102",
  statusCode: "APPROVED",
  updatedAt: "2026-09-22T08:20:00.000Z",
};

const enRouteDispatch: OperationalDispatch = {
  ...approvedDispatch,
  dispatchId: 13,
  dispatchReference: "DSP-20260922-0013",
  incidentId: 103,
  incidentReference: "INC-20260922-0103",
  statusCode: "EN_ROUTE",
  updatedAt: "2026-09-22T08:30:00.000Z",
};

const arrivedDispatch: OperationalDispatch = {
  ...approvedDispatch,
  dispatchId: 14,
  dispatchReference: "DSP-20260922-0014",
  incidentId: 104,
  incidentReference: "INC-20260922-0104",
  statusCode: "ARRIVED",
  updatedAt: "2026-09-22T08:40:00.000Z",
};

const completedDispatch: OperationalDispatch = {
  ...approvedDispatch,
  dispatchId: 15,
  dispatchReference: "DSP-20260922-0015",
  incidentId: 105,
  incidentReference: "INC-20260922-0105",
  statusCode: "COMPLETED",
  updatedAt: "2026-09-22T08:50:00.000Z",
};

const cancelledDispatch: OperationalDispatch = {
  ...approvedDispatch,
  dispatchId: 16,
  dispatchReference: "DSP-20260922-0016",
  incidentId: 106,
  incidentReference: "INC-20260922-0106",
  statusCode: "CANCELLED",
  updatedAt: "2026-09-22T09:00:00.000Z",
};

describe("dispatches workspace model", () => {
  it("sorts deterministically and counts the operational status buckets", () => {
    const model = deriveDispatchesWorkspaceModel({
      dispatches: [
        recommendedDispatch,
        approvedDispatch,
        enRouteDispatch,
        arrivedDispatch,
        completedDispatch,
        cancelledDispatch,
      ],
      filters: DEFAULT_DISPATCH_FILTERS,
      selectedDispatchId: null,
    });

    expect(model.filteredDispatches.map((dispatch) => dispatch.dispatchId)).toEqual([
      16,
      15,
      14,
      13,
      12,
      11,
    ]);
    expect(model.pending).toEqual([recommendedDispatch]);
    expect(model.active.map((dispatch) => dispatch.statusCode)).toEqual([
      "ARRIVED",
      "EN_ROUTE",
      "APPROVED",
    ]);
    expect(model.counts).toEqual({
      pending: 1,
      active: 3,
      enRoute: 1,
      onScene: 1,
      terminal: 2,
      unknown: 0,
    });
  });

  it("filters by search and status while keeping selection on a visible dispatch", () => {
    expect(
      filterDispatches([recommendedDispatch, approvedDispatch], {
        search: "INC-20260922-0102",
        status: "APPROVED",
      }),
    ).toEqual([approvedDispatch]);

    const model = deriveDispatchesWorkspaceModel({
      dispatches: [recommendedDispatch, approvedDispatch],
      filters: { ...DEFAULT_DISPATCH_FILTERS, status: "EN_ROUTE" },
      selectedDispatchId: recommendedDispatch.dispatchId,
    });
    expect(model.selectedDispatchId).toBeNull();
    expect(model.selectedDispatch).toBeNull();
  });

  it("falls back to the first visible dispatch when the requested selection is absent", () => {
    const model = deriveDispatchesWorkspaceModel({
      dispatches: [recommendedDispatch, approvedDispatch],
      filters: DEFAULT_DISPATCH_FILTERS,
      selectedDispatchId: 999,
    });

    expect(model.selectedDispatchId).toBe(approvedDispatch.dispatchId);
    expect(model.selectedDispatch).toEqual(approvedDispatch);
  });

  it("projects unknown assignments as unassigned and keeps ETA explicitly unavailable", () => {
    const projection = buildDispatchProjection({
      ...recommendedDispatch,
      teamCode: null,
      responderCode: null,
      vehicleCode: null,
      requestedAt: null,
      updatedAt: null,
    });

    expect(projection).toEqual({
      dispatchId: recommendedDispatch.dispatchId,
      dispatchReference: recommendedDispatch.dispatchReference,
      incidentReference: recommendedDispatch.incidentReference,
      team: "Unassigned",
      unit: "Unassigned",
      vehicle: "Unassigned",
      statusCode: "RECOMMENDED",
      statusLabel: "Recommended",
      requestedAt: null,
      updatedAt: null,
      eta: "—",
    });
  });

  it("maps only supported forward lifecycle actions", () => {
    const expectedActions: Array<[string, DispatchAction]> = [
      ["RECOMMENDED", { action: "approve", label: "Approve Dispatch", targetStatus: "APPROVED" }],
      ["APPROVED", { action: "en-route", label: "Mark En Route", targetStatus: "EN_ROUTE" }],
      ["EN_ROUTE", { action: "arrived", label: "Mark Arrived", targetStatus: "ARRIVED" }],
      ["ARRIVED", { action: "complete", label: "Mark Complete", targetStatus: "COMPLETED" }],
      ["COMPLETED", null],
      ["CANCELLED", null],
    ];

    for (const [status, expected] of expectedActions) {
      expect(nextDispatchAction(status)).toEqual(expected);
    }
    expect(["RECOMMENDED", "APPROVED", "EN_ROUTE", "ARRIVED"].every(canCancelDispatch)).toBe(true);
    expect(["COMPLETED", "CANCELLED", "", null].some(canCancelDispatch)).toBe(false);
    expect(buildDispatchLifecycle("ARRIVED")).toEqual([
      { code: "RECOMMENDED", label: "Recommended", state: "complete" },
      { code: "APPROVED", label: "Approved", state: "complete" },
      { code: "EN_ROUTE", label: "En route", state: "complete" },
      { code: "ARRIVED", label: "Arrived", state: "current" },
      { code: "COMPLETED", label: "Completed", state: "upcoming" },
    ]);
    expect(buildDispatchLifecycle("CANCELLED").at(-1)).toEqual({
      code: "CANCELLED",
      label: "Cancelled",
      state: "current",
    });
  });

  it("returns honest empty and terminal projections", () => {
    const emptyModel = deriveDispatchesWorkspaceModel({
      dispatches: [],
      filters: DEFAULT_DISPATCH_FILTERS,
      selectedDispatchId: null,
    });
    expect(emptyModel.pending).toEqual([]);
    expect(emptyModel.active).toEqual([]);
    expect(emptyModel.selectedDispatchId).toBeNull();
    expect(emptyModel.lifecycle).toEqual([]);
    expect(emptyModel.nextAction).toBeNull();

    const terminalModel = deriveDispatchesWorkspaceModel({
      dispatches: [completedDispatch],
      filters: DEFAULT_DISPATCH_FILTERS,
      selectedDispatchId: completedDispatch.dispatchId,
    });
    expect(terminalModel.terminal).toEqual([completedDispatch]);
    expect(terminalModel.nextAction).toBeNull();
    expect(terminalModel.lifecycle.at(-1)).toEqual({
      code: "COMPLETED",
      label: "Completed",
      state: "current",
    });
  });

  it("dates lifecycle steps from the dispatch record, then from any matching timeline event", () => {
    const detail = {
      statusCode: "APPROVED",
      requestedAt: "2026-12-09T12:44:04.192Z",
      approvedAt: "2026-12-09T12:45:04.388Z",
      departedAt: null,
      arrivedAt: null,
      completedAt: null,
      timeline: [
        { eventId: 1, eventType: "AUDIT", actionType: "CANCEL_DISPATCH", statusCode: "CANCELLED", priorStatusCode: "APPROVED", occurredAt: "2026-12-09T13:00:00.000Z", actorUserId: 1, actorUsername: "a", reason: null, correlationId: null },
      ],
    } as unknown as OperationalDispatchDetail;

    expect(dispatchStepTimestamp(detail, "RECOMMENDED")).toBe("2026-12-09T12:44:04.192Z");
    expect(dispatchStepTimestamp(detail, "APPROVED")).toBe("2026-12-09T12:45:04.388Z");
    expect(dispatchStepTimestamp(detail, "EN_ROUTE")).toBeNull();
    expect(dispatchStepTimestamp(detail, "CANCELLED")).toBe("2026-12-09T13:00:00.000Z");
  });
});
