import { describe, expect, it } from "vitest";

import type {
  OperationalDispatch,
  OperationalIncident,
  OperationalLinkedReport,
} from "./operational-types";
import {
  DEFAULT_INCIDENT_FILTERS,
  buildIncidentLifecycle,
  deriveIncidentsWorkspaceModel,
  filterIncidents,
  nextIncidentStatus,
  previousIncidentStatus,
  hasActiveDispatch,
  sumKnownPeopleAffected,
  formatIncidentTimestamp,
  incidentCoordinates,
} from "./incidents-workspace-model";

const openIncident: OperationalIncident = {
  incidentId: 11,
  incidentReference: "INC-20260922-0011",
  incidentTypeCode: "FIRE",
  title: "Batasan Hills warehouse fire",
  summary: "Smoke reported near the loading bay.",
  statusCode: "OPEN",
  priorityCode: "HIGH",
  coordinates: { latitude: 14.676, longitude: 121.0437 },
  linkedReportCount: 1,
  activeDispatchCount: 0,
  latestStatusChangeAt: "2026-09-22T08:25:00.000Z",
};

const respondingIncident: OperationalIncident = {
  incidentId: 12,
  incidentReference: "INC-20260922-0012",
  incidentTypeCode: "MEDICAL",
  title: "Medical response at District 2",
  summary: null,
  statusCode: "IN_PROGRESS",
  priorityCode: "CRITICAL",
  coordinates: { latitude: 14.677, longitude: 121.044 },
  linkedReportCount: 0,
  activeDispatchCount: 1,
  latestStatusChangeAt: "2026-09-22T08:30:00.000Z",
};

const closedIncident: OperationalIncident = {
  ...openIncident,
  incidentId: 13,
  incidentReference: "INC-20260922-0013",
  title: "Closed flood report",
  incidentTypeCode: "FLOOD",
  statusCode: "CLOSED",
  latestStatusChangeAt: "2026-09-21T08:25:00.000Z",
};

const activeDispatch: OperationalDispatch = {
  dispatchId: 21,
  dispatchReference: "DSP-20260922-0021",
  incidentId: respondingIncident.incidentId,
  incidentReference: respondingIncident.incidentReference,
  teamId: 4,
  teamCode: "QC-MED-04",
  responderId: 9,
  responderCode: "UNIT-09",
  vehicleId: 3,
  vehicleCode: "AMB-03",
  statusCode: "EN_ROUTE",
  requestedAt: "2026-09-22T08:22:00.000Z",
  updatedAt: "2026-09-22T08:26:00.000Z",
};

const knownPeopleReport: OperationalLinkedReport = {
  sosReportId: 101,
  sosReference: "SOS-20260922-000101",
  emergencyType: "FIRE",
  statusCode: "LINKED",
  peopleCount: 3,
  description: "Three people remain inside.",
  reportedAt: "2026-09-22T08:20:00.000Z",
  receivedAt: "2026-09-22T08:20:00.000Z",
  coordinates: { latitude: 14.676, longitude: 121.0437 },
  linkType: "PRIMARY",
};

const missingPeopleReport: OperationalLinkedReport = {
  ...knownPeopleReport,
  sosReportId: 102,
  sosReference: "SOS-20260922-000102",
  peopleCount: null,
};

describe("incidents workspace model", () => {
  it("presents UTC instants in Philippine time without changing the stored timestamp", () => {
    const input = "2026-10-27T18:24:00Z";
    expect(formatIncidentTimestamp(input, "date")).toBe("Oct 28");
    expect(formatIncidentTimestamp(input, "time")).toBe("2:24 AM");
    expect(formatIncidentTimestamp(input)).toContain("PHT");
    expect(input).toBe("2026-10-27T18:24:00Z");
  });

  it("keeps unavailable times and coordinates explicit", () => {
    expect(formatIncidentTimestamp(null)).toBe("Time unavailable");
    expect(formatIncidentTimestamp("invalid")).toBe("Time unavailable");
    expect(incidentCoordinates({ ...openIncident, coordinates: { latitude: null, longitude: null } })).toBe("Location unavailable");
    expect(incidentCoordinates(openIncident)).toBe("14.67600, 121.04370");
  });
  it("filters by search and coded facets while sorting newest records first", () => {
    expect(
      filterIncidents([openIncident, respondingIncident], {
        search: "warehouse",
        type: "FIRE",
        priority: "HIGH",
        status: "OPEN",
      }),
    ).toEqual([openIncident]);

    expect(
      filterIncidents([openIncident, respondingIncident], DEFAULT_INCIDENT_FILTERS),
    ).toEqual([respondingIncident, openIncident]);
  });

  it("keeps selection stable and falls back to the first visible incident", () => {
    const model = deriveIncidentsWorkspaceModel({
      incidents: [openIncident, respondingIncident],
      dispatches: [activeDispatch],
      filters: DEFAULT_INCIDENT_FILTERS,
      selectedIncidentId: 999,
    });

    expect(model.selectedIncidentId).toBe(respondingIncident.incidentId);
    expect(model.selectedIncident).toEqual(respondingIncident);

    const emptyModel = deriveIncidentsWorkspaceModel({
      incidents: [openIncident],
      dispatches: [],
      filters: { ...DEFAULT_INCIDENT_FILTERS, status: "CLOSED" },
      selectedIncidentId: openIncident.incidentId,
    });
    expect(emptyModel.selectedIncidentId).toBeNull();
    expect(emptyModel.selectedIncident).toBeNull();
  });

  it("models the canonical lifecycle without completing unsupported states", () => {
    expect(buildIncidentLifecycle("IN_PROGRESS")).toEqual([
      { code: "OPEN", label: "Open", state: "complete" },
      { code: "ACKNOWLEDGED", label: "Acknowledged", state: "complete" },
      { code: "IN_PROGRESS", label: "In progress", state: "current" },
      { code: "RESOLVED", label: "Resolved", state: "upcoming" },
      { code: "CLOSED", label: "Closed", state: "upcoming" },
    ]);
    expect(nextIncidentStatus("IN_PROGRESS")).toBe("RESOLVED");
    expect(nextIncidentStatus("CLOSED")).toBeNull();
    expect(previousIncidentStatus("OPEN")).toBeNull();
    expect(previousIncidentStatus("ACKNOWLEDGED")).toBe("OPEN");
    expect(previousIncidentStatus("closed")).toBe("RESOLVED");
    const dispatch = (incidentId: number, statusCode: string) => ({ incidentId, statusCode }) as Parameters<typeof hasActiveDispatch>[1][number];
    expect(hasActiveDispatch(7, [dispatch(7, "EN_ROUTE")])).toBe(true);
    expect(hasActiveDispatch(7, [dispatch(7, "COMPLETED"), dispatch(7, "CANCELLED"), dispatch(8, "APPROVED")])).toBe(false);
    expect(buildIncidentLifecycle("CLOSED").every((step) => step.state !== "upcoming")).toBe(true);
  });

  it("aggregates only known linked-report people counts", () => {
    expect(sumKnownPeopleAffected([knownPeopleReport, missingPeopleReport])).toBe(3);
    expect(sumKnownPeopleAffected([missingPeopleReport])).toBeNull();
    expect(sumKnownPeopleAffected([])).toBeNull();
  });

  it("projects real dispatch assignments for the selected incident", () => {
    const model = deriveIncidentsWorkspaceModel({
      incidents: [respondingIncident],
      dispatches: [activeDispatch],
      filters: DEFAULT_INCIDENT_FILTERS,
      selectedIncidentId: respondingIncident.incidentId,
    });

    expect(model.units).toEqual([
      {
        dispatchId: 21,
        dispatchReference: "DSP-20260922-0021",
        team: "QC-MED-04",
        unit: "UNIT-09",
        vehicle: "AMB-03",
        status: "En route",
        updatedAt: "2026-09-22T08:26:00.000Z",
      },
    ]);
  });

  it("returns honest empty state for no incidents and a terminal selection", () => {
    const emptyModel = deriveIncidentsWorkspaceModel({
      incidents: [],
      dispatches: [],
      filters: DEFAULT_INCIDENT_FILTERS,
      selectedIncidentId: null,
    });
    expect(emptyModel.filteredIncidents).toEqual([]);
    expect(emptyModel.selectedIncidentId).toBeNull();
    expect(emptyModel.lifecycle).toEqual([]);
    expect(emptyModel.units).toEqual([]);

    const terminalModel = deriveIncidentsWorkspaceModel({
      incidents: [closedIncident],
      dispatches: [],
      filters: DEFAULT_INCIDENT_FILTERS,
      selectedIncidentId: closedIncident.incidentId,
    });
    expect(terminalModel.selectedIncident).toEqual(closedIncident);
    expect(terminalModel.lifecycle.at(-1)).toEqual({
      code: "CLOSED",
      label: "Closed",
      state: "current",
    });
  });
});
