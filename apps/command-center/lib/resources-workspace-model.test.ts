import { describe, expect, it } from "vitest";

import type {
  OperationalInventory,
  OperationalResponder,
  OperationalTeam,
  OperationalVehicle,
} from "./operational-types";
import {
  DEFAULT_RESOURCE_FILTERS,
  deriveResourcesWorkspaceModel,
  type ResourceFilters,
  type ResourceCategory,
} from "./resources-workspace-model";

const readyTeam: OperationalTeam = {
  teamId: 1,
  teamCode: "QC-RESCUE-01",
  teamName: "Rescue response",
  statusCode: "ACTIVE",
  availableResponderCount: 2,
  activeDispatchCount: 0,
  baseLocation: { latitude: 14.676, longitude: 121.0437 },
};

const busyTeam: OperationalTeam = {
  ...readyTeam,
  teamId: 2,
  teamCode: "QC-FIRE-02",
  teamName: "Fire response",
  activeDispatchCount: 1,
};

const noResponderTeam: OperationalTeam = {
  ...readyTeam,
  teamId: 3,
  teamCode: "QC-MED-03",
  teamName: "Medical response",
  availableResponderCount: 0,
};

const responderOne: OperationalResponder = {
  responderId: 11,
  responderCode: "UNIT-11",
  displayName: "Responder 11",
  teamId: 1,
  teamCode: "QC-RESCUE-01",
  statusCode: "AVAILABLE",
};

const responderTwo: OperationalResponder = {
  ...responderOne,
  responderId: 12,
  responderCode: "UNIT-12",
};

const vehicleOne: OperationalVehicle = {
  vehicleId: 21,
  vehicleCode: "TRK-21",
  vehicleType: "Rescue truck",
  teamId: 1,
  statusCode: "AVAILABLE",
};

const vehicleTwo: OperationalVehicle = {
  ...vehicleOne,
  vehicleId: 22,
  vehicleCode: "AMB-22",
  vehicleType: "Ambulance",
  teamId: null,
};

const equipmentStock: OperationalInventory = {
  inventoryId: 31,
  resourceCode: "RADIO",
  resourceName: "Handheld radio",
  categoryCode: "EQUIPMENT",
  categoryLabel: "Equipment",
  unitOfMeasure: "UNIT",
  holderType: "RESPONDER_TEAM",
  holderCode: "QC-RESCUE-01",
  holderName: "Rescue response",
  quantityOnHand: 10,
  quantityReserved: 2,
  availableQuantity: 8,
  updatedAt: "2026-09-22T08:30:00.000Z",
};

const medicalKitStock: OperationalInventory = {
  ...equipmentStock,
  inventoryId: 32,
  resourceCode: "MED-KIT",
  resourceName: "Medical response kit",
  categoryCode: "MEDICAL",
  categoryLabel: "Medical",
  unitOfMeasure: "KIT",
  holderType: "EVACUATION_CENTER",
  holderCode: "EVAC-01",
  holderName: "District 1 center",
  quantityOnHand: 8,
  quantityReserved: 3,
  availableQuantity: 5,
};

const medicalPackStock: OperationalInventory = {
  ...medicalKitStock,
  inventoryId: 33,
  resourceCode: "MED-PACK",
  resourceName: "Medical supply pack",
  unitOfMeasure: "PACK",
  availableQuantity: 7,
};

function derive(
  overrides: Partial<{
    category: ResourceCategory;
    teams: readonly OperationalTeam[];
    responders: readonly OperationalResponder[];
    vehicles: readonly OperationalVehicle[];
    inventory: readonly OperationalInventory[];
    filters: ResourceFilters;
    selectedAssetKey: string | null;
  }> = {},
) {
  return deriveResourcesWorkspaceModel({
    category: overrides.category ?? "team",
    teams: overrides.teams ?? [readyTeam, busyTeam, noResponderTeam],
    responders: overrides.responders ?? [responderOne, responderTwo],
    vehicles: overrides.vehicles ?? [vehicleTwo, vehicleOne],
    inventory: overrides.inventory ?? [medicalPackStock, equipmentStock, medicalKitStock],
    filters: overrides.filters ?? DEFAULT_RESOURCE_FILTERS,
    selectedAssetKey: overrides.selectedAssetKey ?? null,
  });
}

describe("resources workspace model", () => {
  it("keeps category selection isolated and falls back after filtering or refresh", () => {
    expect(derive({ selectedAssetKey: "vehicle:21" }).selectedAsset?.kind).toBe("team");
    expect(derive({ category: "vehicle", selectedAssetKey: "team:1" }).selectedAsset?.kind).toBe("vehicle");
    expect(derive({ category: "inventory", filters: { search: "no match" }, selectedAssetKey: "inventory:31" }).selectedAsset).toBeNull();
    expect(derive({ teams: [], selectedAssetKey: "team:1" }).selectedAsset).toBeNull();
    expect(derive({ selectedAssetKey: "team:1", teams: [{ ...readyTeam, teamName: "Updated" }] }).selectedAsset).toMatchObject({ teamName: "Updated" });
  });

  it("filters actual status and category values without changing unfiltered counts", () => {
    const teams = derive({ filters: { search: "", status: "ACTIVE" } });
    expect(teams.teamRows).toHaveLength(3);
    expect(derive({ filters: { search: "", status: "DEPLOYED" } }).selectedAsset).toBeNull();
    const inventory = derive({ category: "inventory", filters: { search: "", categoryCode: "MEDICAL" } });
    expect(inventory.activeRows).toHaveLength(2);
    expect(inventory.counts).toEqual({ team: 3, vehicle: 2, inventory: 3 });
  });

  it("does not count unavailable records as available or reconstruct recorded stock", () => {
    const model = derive({ category: "inventory", vehicles: [vehicleOne, { ...vehicleTwo, statusCode: "MAINTENANCE" }], responders: [responderOne, { ...responderTwo, statusCode: "ASSIGNED" }], inventory: [{ ...equipmentStock, availableQuantity: -3 }] });
    expect(model.summary.vehiclesReady).toBe(1);
    expect(model.summary.personnelReady).toBe(1);
    expect(model.inventoryRows[0].availableQuantity).toBe(-3);
  });

  it("retains missing associations, classification and unknown status without invented fields", () => {
    const vehicle = derive({ category: "vehicle", vehicles: [{ ...vehicleOne, teamId: 999, statusCode: "INSPECTION" }] }).selectedAsset;
    expect(vehicle).toMatchObject({ kind: "vehicle", teamId: 999, teamCode: null, teamName: null, statusLabel: "Inspection" });
    const model = derive({ category: "inventory", inventory: [{ ...equipmentStock, categoryCode: null, categoryLabel: null }], filters: { search: "", categoryCode: "UNCLASSIFIED" } });
    expect(model.activeRows).toHaveLength(1);
    expect(model.selectedAsset).toMatchObject({ categoryCode: null });
  });
  it("uses the exact ready-team predicate and direct personnel/vehicle counts", () => {
    const model = derive();

    expect(model.summary).toEqual({
      teamsReady: 1,
      personnelReady: 2,
      vehiclesReady: 2,
      equipmentAvailable: { state: "known", value: 8 },
      medicalKitsAvailable: { state: "known", value: 5 },
    });
    expect(model.teamRows.find((team) => team.teamId === busyTeam.teamId)?.ready).toBe(false);
    expect(model.teamRows.find((team) => team.teamId === noResponderTeam.teamId)?.ready).toBe(false);
  });

  it("sums only exact equipment and medical-kit classifications", () => {
    const model = derive();

    expect(model.summary.equipmentAvailable).toEqual({ state: "known", value: 8 });
    expect(model.summary.medicalKitsAvailable).toEqual({ state: "known", value: 5 });
  });

  it("returns unknown quantities when required classification metadata is absent", () => {
    const unclassifiedStock: OperationalInventory = {
      ...equipmentStock,
      inventoryId: 34,
      resourceCode: "MYSTERY",
      categoryCode: null,
      categoryLabel: null,
      unitOfMeasure: null,
      availableQuantity: 99,
    };
    const model = derive({ inventory: [equipmentStock, unclassifiedStock] });

    expect(model.summary.equipmentAvailable).toEqual({
      state: "unknown",
      reason: "Classification unavailable",
    });
    expect(model.summary.medicalKitsAvailable).toEqual({
      state: "unknown",
      reason: "Classification unavailable",
    });
  });

  it("filters, sorts, and keeps a selected asset projection truthful", () => {
    const model = derive({
      category: "vehicle",
      selectedAssetKey: "vehicle:21",
    });

    expect(model.vehicleRows.map((vehicle) => vehicle.vehicleCode)).toEqual([
      "AMB-22",
      "TRK-21",
    ]);
    expect(model.selectedAssetKey).toBe("vehicle:21");
    expect(model.selectedAsset).toEqual(
      expect.objectContaining({
        kind: "vehicle",
        vehicleCode: "TRK-21",
        teamCode: "QC-RESCUE-01",
      }),
    );

    const filtered = derive({ filters: { search: "medical" } });
    expect(filtered.teamRows.map((team) => team.teamId)).toEqual([3]);
    expect(filtered.vehicleRows).toEqual([]);
    expect(filtered.inventoryRows.map((item) => item.inventoryId)).toEqual([32, 33]);

    const fallback = derive({
      category: "inventory",
      filters: { search: "kit" },
      selectedAssetKey: "team:999",
    });
    expect(fallback.selectedAssetKey).toBe("inventory:32");
  });

  it("returns an honest empty model without fabricated inventory totals", () => {
    const model = derive({
      teams: [],
      responders: [],
      vehicles: [],
      inventory: [],
    });

    expect(model.teamRows).toEqual([]);
    expect(model.vehicleRows).toEqual([]);
    expect(model.inventoryRows).toEqual([]);
    expect(model.selectedAsset).toBeNull();
    expect(model.summary).toEqual({
      teamsReady: 0,
      personnelReady: 0,
      vehiclesReady: 0,
      equipmentAvailable: { state: "known", value: 0 },
      medicalKitsAvailable: { state: "known", value: 0 },
    });
  });
});
