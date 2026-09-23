import { describe, expect, it } from "vitest";

import type { OperationsAlert } from "../lib/operations-types";
import { buildIncidentSurfaceModel } from "./live-operations-model";

const alert: OperationsAlert = {
  id: "42",
  reference: "SOS-20260922-000042",
  status: "RECEIVED",
  emergencyType: "FIRE",
  peopleCount: 3,
  latitude: 14.676,
  longitude: 121.0437,
  barangayDisplayName: "Batasan Hills",
  districtNo: 2,
};

describe("live operations incident surface contract", () => {
  it("keeps selected context compact and uses only provided assignment data", () => {
    expect(
      buildIncidentSurfaceModel(alert, {
        priorityCode: "CRITICAL",
        statusCode: "IN_PROGRESS",
        teamCode: "QC-RESCUE-07",
        unitCode: "UNIT-07",
        vehicleCode: "QC-FIRE-12",
      }),
    ).toEqual({
      reference: "SOS-20260922-000042",
      type: "FIRE",
      severity: "CRITICAL",
      location: "Batasan Hills · District 2",
      status: "In progress",
      assignedTeam: "QC-RESCUE-07",
      assignedUnit: "UNIT-07",
      vehicle: "QC-FIRE-12",
      eta: "—",
      primaryAction: "OPEN OPERATIONS",
      secondaryActions: [],
    });
  });

  it("does not invent priority, assignment, or ETA when the API has not provided them", () => {
    expect(buildIncidentSurfaceModel(alert)).toMatchObject({
      severity: "—",
      assignedTeam: "—",
      assignedUnit: "—",
      vehicle: "—",
      eta: "—",
      secondaryActions: [],
    });
  });
});
