import { describe, expect, it } from "vitest";

import type { OperationsAlert, OperationsResponder } from "./operations-types";
import type {
  OperationalDispatch,
  OperationalIncident,
} from "./operational-types";
import {
  buildOperationalLinks,
  findIncidentForAlert,
} from "./operational-links";

const selectedAlert: OperationsAlert = {
  id: "101",
  reference: "SOS-2026-0042",
  status: "VERIFIED",
  emergencyType: "MEDICAL",
  peopleCount: 1,
  latitude: 14.676,
  longitude: 121.0437,
};

const linkedIncident: OperationalIncident = {
  incidentId: 42,
  incidentReference: "INC-2026-0042",
  incidentTypeCode: "MEDICAL",
  title: "Medical response · SOS-2026-0042",
  summary: null,
  statusCode: "OPEN",
  priorityCode: "HIGH",
  coordinates: { latitude: 14.676, longitude: 121.0437 },
  linkedReportCount: 1,
  linkedReportIds: [101],
  activeDispatchCount: 1,
  latestStatusChangeAt: null,
};

const assignedDispatch: OperationalDispatch = {
  dispatchId: 7,
  dispatchReference: "DSP-2026-0007",
  incidentId: linkedIncident.incidentId,
  incidentReference: linkedIncident.incidentReference,
  teamId: 3,
  teamCode: "QC-RESCUE-07",
  responderId: null,
  responderCode: null,
  vehicleId: 9,
  vehicleCode: "QC-VAN-09",
  statusCode: "EN_ROUTE",
  requestedAt: null,
  updatedAt: null,
};

const visibleResponder: OperationsResponder = {
  id: "vehicle-9",
  teamId: "3",
  vehicleCode: "QC-VAN-09",
  vehicleType: "AMBULANCE",
  teamCode: "QC-RESCUE-07",
  teamName: "Medical Response",
  status: "EN_ROUTE",
  coordinates: { latitude: 14.682, longitude: 121.052 },
};

describe("operational relationship geometry", () => {
  it("resolves renamed incidents and related reports through stored report IDs", () => {
    const incident = Object.assign({}, linkedIncident, {
      title: "Operator-entered title without a report reference",
      linkedReportIds: [101, 102],
    });
    expect(findIncidentForAlert({ ...selectedAlert, id: "101" }, [incident])).toBe(incident);
    expect(findIncidentForAlert({ ...selectedAlert, id: "102" }, [incident])).toBe(incident);
  });

  it("does not turn a copied SOS title into an authoritative incident association", () => {
    const incident = Object.assign({}, linkedIncident, { linkedReportIds: [999] });
    expect(findIncidentForAlert({ ...selectedAlert, id: "101" }, [incident])).toBeNull();
  });

  it("uses stored identities and leaves missing relationship data unassociated", () => {
    expect(findIncidentForAlert(selectedAlert, [linkedIncident])).toBe(
      linkedIncident,
    );
    expect(
      findIncidentForAlert(selectedAlert, [
        {
          ...linkedIncident,
          linkedReportIds: undefined,
        },
      ]),
    ).toBeNull();
    expect(
      findIncidentForAlert(selectedAlert, [
        {
          ...linkedIncident,
          linkedReportIds: [],
        },
      ]),
    ).toBeNull();
  });

  it("renders no relationships until an operator selects context", () => {
    expect(
      buildOperationalLinks({
        selectedAlert: null,
        incidents: [linkedIncident],
        dispatches: [assignedDispatch],
        visibleResponders: [visibleResponder],
      }).features,
    ).toHaveLength(0);
  });

  it("requires an exact SOS-to-incident-to-dispatch-to-visible-asset association", () => {
    const result = buildOperationalLinks({
      selectedAlert,
      incidents: [linkedIncident],
      dispatches: [assignedDispatch],
      visibleResponders: [visibleResponder],
    });

    expect(result.features).toHaveLength(1);
    expect(result.features.length).toBeLessThanOrEqual(5);
    expect(result.features[0]?.properties).toMatchObject({
      kind: "assigned",
      sourceId: "vehicle-9",
      targetId: "incident:42",
    });
    expect(result.features[0]?.geometry.coordinates[0]).toEqual([
      121.052,
      14.682,
    ]);
    expect(result.features[0]?.geometry.coordinates.at(-1)).toEqual([
      121.0437,
      14.676,
    ]);
    expect(result.features[0]?.geometry.coordinates.length).toBeGreaterThan(2);
    expect(JSON.stringify(result).toLowerCase()).not.toMatch(
      /route|travel|navigation|distance|eta|movement/,
    );
  });

  it("returns no relationships for unrelated or incomplete operational data", () => {
    const unrelatedIncident = {
      ...linkedIncident,
      title: "Medical response · SOS-2026-0999",
      linkedReportIds: [999],
    };
    const unrelatedDispatch = {
      ...assignedDispatch,
      incidentId: 999,
    };

    expect(
      buildOperationalLinks({
        selectedAlert,
        incidents: [unrelatedIncident],
        dispatches: [assignedDispatch],
        visibleResponders: [visibleResponder],
      }).features,
    ).toHaveLength(0);
    expect(
      buildOperationalLinks({
        selectedAlert,
        incidents: [linkedIncident],
        dispatches: [unrelatedDispatch],
        visibleResponders: [visibleResponder],
      }).features,
    ).toHaveLength(0);
    expect(
      buildOperationalLinks({
        selectedAlert,
        incidents: [linkedIncident],
        dispatches: [assignedDispatch],
        visibleResponders: [
          { ...visibleResponder, vehicleCode: "QC-VAN-99" },
        ],
      }).features,
    ).toHaveLength(0);
  });

  it("caps visible relationships at three normal links", () => {
    const additionalAssets = Array.from({ length: 6 }, (_, index) => ({
      ...visibleResponder,
      id: `vehicle-${index + 10}`,
      vehicleCode: `QC-VAN-${index + 10}`,
      teamCode: visibleResponder.teamCode,
      coordinates: { latitude: 14.682 + index / 1000, longitude: 121.052 + index / 1000 },
    }));

    const result = buildOperationalLinks({
      selectedAlert,
      incidents: [linkedIncident],
      dispatches: [{ ...assignedDispatch, vehicleCode: null }],
      visibleResponders: [visibleResponder, ...additionalAssets],
    });

    expect(result.features.length).toBeLessThanOrEqual(3);
  });
});
