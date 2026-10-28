import { isReadyTeam } from "./operator-overview-model";
import type {
  OperationalInventory,
  OperationalResponder,
  OperationalTeam,
  OperationalVehicle,
} from "./operational-types";

export type ResourceFilters = {
  search: string;
  status?: string;
  categoryCode?: string;
};

export type ResourceCategory = "team" | "vehicle" | "inventory";

export const DEFAULT_RESOURCE_FILTERS: ResourceFilters = {
  search: "",
};

export type ResourceQuantity =
  | { state: "known"; value: number }
  | { state: "unknown"; reason: "Classification unavailable" };

export type ResourceSummary = {
  teamsReady: number;
  personnelReady: number;
  vehiclesReady: number;
  equipmentAvailable: ResourceQuantity;
  medicalKitsAvailable: ResourceQuantity;
};

export type ResourceTeamProjection = {
  kind: "team";
  key: string;
  teamId: number;
  teamCode: string;
  teamName: string;
  statusCode: string;
  statusLabel: string;
  baseLocation: OperationalTeam["baseLocation"];
  readyResponderCount: number;
  activeDispatchCount: number;
  ready: boolean;
};

export type ResourceVehicleProjection = {
  kind: "vehicle";
  key: string;
  vehicleId: number;
  vehicleCode: string;
  vehicleType: string;
  teamId: number | null;
  teamCode: string | null;
  teamName: string | null;
  statusCode: string;
  statusLabel: string;
};

export type ResourceInventoryProjection = {
  kind: "inventory";
  key: string;
  inventoryId: number;
  resourceCode: string;
  resourceName: string;
  categoryCode: string | null;
  categoryLabel: string | null;
  unitOfMeasure: string | null;
  holderType: string | null;
  holderCode: string | null;
  holderName: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  updatedAt: string | null;
};

export type ResourceAssetProjection =
  | ResourceTeamProjection
  | ResourceVehicleProjection
  | ResourceInventoryProjection;

export type ResourcesWorkspaceInput = {
  category: ResourceCategory;
  teams: readonly OperationalTeam[];
  responders: readonly OperationalResponder[];
  vehicles: readonly OperationalVehicle[];
  inventory: readonly OperationalInventory[];
  filters: ResourceFilters;
  selectedAssetKey: string | null;
};

export type ResourcesWorkspaceModel = {
  summary: ResourceSummary;
  counts: Record<ResourceCategory, number>;
  activeRows: readonly ResourceAssetProjection[];
  teamRows: readonly ResourceTeamProjection[];
  vehicleRows: readonly ResourceVehicleProjection[];
  inventoryRows: readonly ResourceInventoryProjection[];
  selectedAssetKey: string | null;
  selectedAsset: ResourceAssetProjection | null;
};

function normalized(value: string | null | undefined): string {
  return value?.trim().toUpperCase() ?? "";
}

function humanize(value: string | null | undefined): string {
  const text = value?.trim().toLowerCase().replace(/_/g, " ") ?? "";
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : "—";
}

function firstText(
  values: readonly (string | null | undefined)[],
  fallback: string,
): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return fallback;
}

function searchable(values: readonly (string | null | undefined)[]): string {
  return values.filter(Boolean).join(" ").toLowerCase();
}

function matchesSearch(
  values: readonly (string | null | undefined)[],
  search: string,
): boolean {
  return !search || searchable(values).includes(search);
}

function compareText(left: string, right: string): number {
  return left.localeCompare(right) || 0;
}

function compareTeams(
  left: ResourceTeamProjection,
  right: ResourceTeamProjection,
): number {
  return compareText(left.teamCode, right.teamCode) || left.teamId - right.teamId;
}

function compareVehicles(
  left: ResourceVehicleProjection,
  right: ResourceVehicleProjection,
): number {
  return compareText(left.vehicleCode, right.vehicleCode) || left.vehicleId - right.vehicleId;
}

function compareInventory(
  left: ResourceInventoryProjection,
  right: ResourceInventoryProjection,
): number {
  return (
    compareText(left.resourceCode, right.resourceCode) ||
    compareText(left.holderName, right.holderName) ||
    left.inventoryId - right.inventoryId
  );
}

function projectTeams(
  teams: readonly OperationalTeam[],
  search: string,
): readonly ResourceTeamProjection[] {
  return teams
    .map((team) => ({
      kind: "team" as const,
      key: `team:${team.teamId}`,
      teamId: team.teamId,
      teamCode: team.teamCode,
      teamName: team.teamName,
      statusCode: team.statusCode,
      statusLabel: humanize(team.statusCode),
      baseLocation: team.baseLocation,
      readyResponderCount: team.availableResponderCount,
      activeDispatchCount: team.activeDispatchCount,
      ready: isReadyTeam(team),
    }))
    .filter((team) =>
      matchesSearch(
        [team.teamCode, team.teamName, team.statusCode, team.statusLabel],
        search,
      ),
    )
    .sort(compareTeams);
}

function projectVehicles(
  vehicles: readonly OperationalVehicle[],
  teams: readonly OperationalTeam[],
  search: string,
): readonly ResourceVehicleProjection[] {
  const teamsById = new Map(teams.map((team) => [team.teamId, team]));

  return vehicles
    .map((vehicle) => {
      const team = vehicle.teamId === null ? undefined : teamsById.get(vehicle.teamId);
      return {
        kind: "vehicle" as const,
        key: `vehicle:${vehicle.vehicleId}`,
        vehicleId: vehicle.vehicleId,
        vehicleCode: vehicle.vehicleCode,
        vehicleType: vehicle.vehicleType,
        teamId: vehicle.teamId,
        teamCode: team?.teamCode ?? null,
        teamName: team?.teamName ?? null,
        statusCode: vehicle.statusCode,
        statusLabel: humanize(vehicle.statusCode),
      };
    })
    .filter((vehicle) =>
      matchesSearch(
        [
          vehicle.vehicleCode,
          vehicle.vehicleType,
          vehicle.teamCode,
          vehicle.teamName,
          vehicle.statusCode,
          vehicle.statusLabel,
        ],
        search,
      ),
    )
    .sort(compareVehicles);
}

function projectInventory(
  inventory: readonly OperationalInventory[],
  search: string,
): readonly ResourceInventoryProjection[] {
  return inventory
    .map((item) => ({
      kind: "inventory" as const,
      key: `inventory:${item.inventoryId}`,
      inventoryId: item.inventoryId,
      resourceCode: item.resourceCode,
      resourceName: item.resourceName,
      categoryCode: item.categoryCode?.trim() || null,
      categoryLabel: item.categoryLabel?.trim() || null,
      unitOfMeasure: item.unitOfMeasure?.trim() || null,
      holderType: item.holderType?.trim() || null,
      holderCode: item.holderCode?.trim() || null,
      holderName: item.holderName,
      quantityOnHand: item.quantityOnHand,
      quantityReserved: item.quantityReserved,
      availableQuantity: item.availableQuantity,
      updatedAt: item.updatedAt?.trim() || null,
    }))
    .filter((item) =>
      matchesSearch(
        [
          item.resourceCode,
          item.resourceName,
          item.categoryCode,
          item.categoryLabel,
          item.unitOfMeasure,
          item.holderType,
          item.holderCode,
          item.holderName,
        ],
        search,
      ),
    )
    .sort(compareInventory);
}

function knownQuantity(value: number): ResourceQuantity {
  return { state: "known", value };
}

function unknownQuantity(): ResourceQuantity {
  return { state: "unknown", reason: "Classification unavailable" };
}

function summarizeInventory(
  inventory: readonly OperationalInventory[],
  predicate: (item: OperationalInventory) => boolean,
  requiresUnit: boolean,
): ResourceQuantity {
  if (inventory.length === 0) return knownQuantity(0);

  const hasMissingClassification = inventory.some(
    (item) =>
      !item.categoryCode?.trim() ||
      (requiresUnit && !item.unitOfMeasure?.trim()),
  );
  if (hasMissingClassification) return unknownQuantity();

  return knownQuantity(
    inventory
      .filter(predicate)
      .reduce((total, item) => total + item.availableQuantity, 0),
  );
}

function resolveSelectedAsset(
  rows: readonly ResourceAssetProjection[],
  requestedKey: string | null,
): ResourceAssetProjection | null {
  if (requestedKey) {
    const requested = rows.find((row) => row.key === requestedKey);
    if (requested) return requested;
  }
  return rows[0] ?? null;
}

export function deriveResourcesWorkspaceModel(
  input: ResourcesWorkspaceInput,
): ResourcesWorkspaceModel {
  const search = input.filters.search.trim().toLowerCase();
  const status = normalized(input.filters.status);
  const categoryCode = normalized(input.filters.categoryCode);
  const teamRows = projectTeams(input.teams, search).filter(row => !status || normalized(row.statusCode) === status);
  const vehicleRows = projectVehicles(input.vehicles, input.teams, search).filter(row => !status || normalized(row.statusCode) === status);
  const inventoryRows = projectInventory(input.inventory, search).filter(row => !categoryCode || (normalized(row.categoryCode) || "UNCLASSIFIED") === categoryCode);
  const rowsByCategory = { team: teamRows, vehicle: vehicleRows, inventory: inventoryRows };
  const rows: readonly ResourceAssetProjection[] = rowsByCategory[input.category];
  const selectedAsset = resolveSelectedAsset(rows, input.selectedAssetKey);

  return {
    summary: {
      teamsReady: input.teams.filter(isReadyTeam).length,
      personnelReady: input.responders.filter(row => normalized(row.statusCode) === "AVAILABLE").length,
      vehiclesReady: input.vehicles.filter(row => normalized(row.statusCode) === "AVAILABLE").length,
      equipmentAvailable: summarizeInventory(
        input.inventory,
        (item) => normalized(item.categoryCode) === "EQUIPMENT",
        false,
      ),
      medicalKitsAvailable: summarizeInventory(
        input.inventory,
        (item) =>
          normalized(item.categoryCode) === "MEDICAL" &&
          normalized(item.unitOfMeasure) === "KIT",
        true,
      ),
    },
    counts: { team: input.teams.length, vehicle: input.vehicles.length, inventory: input.inventory.length },
    activeRows: rows,
    teamRows,
    vehicleRows,
    inventoryRows,
    selectedAssetKey: selectedAsset?.key ?? null,
    selectedAsset,
  };
}

export function displayHolder(
  holderType: string | null,
  holderCode: string | null,
  holderName: string,
): string {
  return firstText(
    [holderCode, holderName, holderType ? humanize(holderType) : null],
    "Holder unavailable",
  );
}
