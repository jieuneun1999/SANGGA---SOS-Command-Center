import { describe, expect, it } from "vitest";

import type {
  OperationsEvacuationCenter,
  OperationsHospital,
} from "./operations-types";
import {
  deriveFacilitiesWorkspaceModel,
  getFacilityTabForKey,
  projectEvacuationCenter,
  projectHospital,
  type FacilitiesWorkspaceInput,
} from "./facilities-workspace-model";

const hospitalOne: OperationsHospital = {
  id: "hospital-1",
  code: "HOSP-01",
  name: "Quezon City General",
  ownershipCode: "PUBLIC",
  status: "ACTIVE",
  address: "District 1, Quezon City",
  contactText: "02 8123 4567",
  barangayDisplayName: "Bago Bantay",
  districtNo: 1,
  isActive: "Y",
  coordinates: { latitude: 14.676, longitude: 121.0437 },
};

const hospitalTwo: OperationsHospital = {
  ...hospitalOne,
  id: "hospital-2",
  code: "HOSP-02",
  name: "District Two Hospital",
  address: "District 2, Quezon City",
  contactText: null,
  barangayDisplayName: "Commonwealth",
  districtNo: 2,
  coordinates: { latitude: 14.7, longitude: 121.08 },
};

const evacuationCenter: OperationsEvacuationCenter = {
  id: "center-1",
  code: "EVAC-01",
  name: "District 1 Evacuation Center",
  status: "OPEN",
  statusLabel: "Open",
  capacity: 200,
  occupied: 80,
  available: 120,
  coordinates: { latitude: 14.678, longitude: 121.045 },
  address: "District 1, Quezon City",
  contactNumber: "02 8555 0101",
  barangayDisplayName: "Bago Bantay",
  districtNo: 1,
  operationalValuesSynthetic: "TRUE",
};

function input(
  overrides: Partial<FacilitiesWorkspaceInput> = {},
): FacilitiesWorkspaceInput {
  return {
    hospitals: [hospitalTwo, hospitalOne],
    evacuationCenters: [evacuationCenter],
    activeTab: "hospitals",
    search: "",
    selectedFacilityKey: null,
    ...overrides,
  };
}

describe("facilities workspace model", () => {
  it("projects hospitals without capacity or occupancy fields", () => {
    const projection = projectHospital(hospitalOne);

    expect(projection).toMatchObject({
      kind: "hospital",
      key: "hospital:hospital-1",
      code: "HOSP-01",
      name: "Quezon City General",
      statusLabel: "Active",
      ownershipCode: "PUBLIC",
    });
    expect(projection).not.toHaveProperty("capacity");
    expect(projection).not.toHaveProperty("occupied");
    expect(projection).not.toHaveProperty("available");
  });

  it("derives hospital status from modeled activity only when status is absent", () => {
    const cases: Array<{
      status: string | null;
      isActive: string | null;
      statusLabel: string;
    }> = [
      { status: "MAINTENANCE", isActive: "Y", statusLabel: "Maintenance" },
      { status: null, isActive: "Y", statusLabel: "Active" },
      { status: null, isActive: "NO", statusLabel: "Inactive" },
      { status: null, isActive: "unknown", statusLabel: "Status unavailable" },
    ];

    for (const testCase of cases) {
      expect(
        projectHospital({
          ...hospitalOne,
          status: testCase.status,
          isActive: testCase.isActive,
        }).statusLabel,
      ).toBe(testCase.statusLabel);
    }
  });

  it("projects evacuation capacity and marks synthetic operational values", () => {
    expect(projectEvacuationCenter(evacuationCenter)).toMatchObject({
      kind: "evacuation-center",
      capacity: 200,
      occupied: 80,
      available: 120,
      operationalValuesSynthetic: true,
      contactNumber: "02 8555 0101",
    });
  });

  it("filters and sorts the active tab while falling back to a visible selection", () => {
    const model = deriveFacilitiesWorkspaceModel(
      input({ search: "district 2", selectedFacilityKey: "hospital:hospital-1" }),
    );

    expect(model.filteredFacilities.map((facility) => facility.code)).toEqual([
      "HOSP-02",
    ]);
    expect(model.selectedFacilityKey).toBe("hospital:hospital-2");
    expect(model.selectedFacility).toEqual(
      expect.objectContaining({ name: "District Two Hospital" }),
    );

    const evacuationModel = deriveFacilitiesWorkspaceModel(
      input({ activeTab: "evacuation-centers", selectedFacilityKey: "hospital:hospital-1" }),
    );
    expect(evacuationModel.filteredFacilities).toHaveLength(1);
    expect(evacuationModel.selectedFacilityKey).toBe("evacuation-center:center-1");
  });

  it("preserves missing contacts and coordinates as unavailable values", () => {
    const incompleteHospital = projectHospital({
      ...hospitalOne,
      address: null,
      contactText: null,
      coordinates: { latitude: null, longitude: null },
    });

    expect(incompleteHospital).toMatchObject({
      address: null,
      contactText: null,
      coordinates: { latitude: null, longitude: null },
    });
  });

  it("returns an honest empty state for an empty active tab", () => {
    const model = deriveFacilitiesWorkspaceModel(
      input({ hospitals: [], evacuationCenters: [], selectedFacilityKey: null }),
    );

    expect(model.filteredFacilities).toEqual([]);
    expect(model.selectedFacilityKey).toBeNull();
    expect(model.selectedFacility).toBeNull();
  });

  it("moves facility tabs with horizontal arrows and Home or End", () => {
    expect(getFacilityTabForKey("hospitals", "ArrowRight")).toBe("evacuation-centers");
    expect(getFacilityTabForKey("evacuation-centers", "ArrowRight")).toBe("hospitals");
    expect(getFacilityTabForKey("hospitals", "ArrowLeft")).toBe("evacuation-centers");
    expect(getFacilityTabForKey("evacuation-centers", "Home")).toBe("hospitals");
    expect(getFacilityTabForKey("hospitals", "End")).toBe("evacuation-centers");
    expect(getFacilityTabForKey("hospitals", "Enter")).toBeNull();
  });
});


describe("facility selection reconciliation", () => {
  it("separates colliding raw IDs across categories and resolves removed records", () => {
    const hospitals = [{ ...hospitalOne, id: "1" }, { ...hospitalTwo, id: "2" }];
    const evacuationCenters = [{ ...evacuationCenter, id: "1" }];
    expect(deriveFacilitiesWorkspaceModel(input({ hospitals, evacuationCenters, activeTab: "evacuation-centers", selectedFacilityKey: "hospital:1" })).selectedFacilityKey).toBe("evacuation-center:1");
    expect(deriveFacilitiesWorkspaceModel(input({ hospitals: [hospitals[1]], selectedFacilityKey: "hospital:1" })).selectedFacilityKey).toBe("hospital:2");
  });
  it("searches a hospital's derived recorded activity when its status is absent", () => {
    expect(deriveFacilitiesWorkspaceModel(input({ hospitals: [{ ...hospitalOne, status: null, isActive: "Y" }], search: "active" })).filteredFacilities).toHaveLength(1);
  });
});
