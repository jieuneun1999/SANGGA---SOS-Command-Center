import type {
  OperationsCoordinates,
  OperationsEvacuationCenter,
  OperationsHospital,
  HospitalMapLocationSource,
} from "./operations-types";

export const FACILITY_TABS = ["hospitals", "evacuation-centers"] as const;
export type FacilityTab = (typeof FACILITY_TABS)[number];

export function getFacilityTabForKey(
  activeTab: FacilityTab,
  key: string,
): FacilityTab | null {
  if (key === "Home") return FACILITY_TABS[0];
  if (key === "End") return FACILITY_TABS[FACILITY_TABS.length - 1];
  if (key !== "ArrowLeft" && key !== "ArrowRight") return null;

  const currentIndex = FACILITY_TABS.indexOf(activeTab);
  const offset = key === "ArrowRight" ? 1 : -1;
  return FACILITY_TABS[
    (currentIndex + offset + FACILITY_TABS.length) % FACILITY_TABS.length
  ];
}

export type HospitalProjection = {
  kind: "hospital";
  mapLocationSource?: HospitalMapLocationSource;
  key: string;
  id: string;
  code: string;
  name: string;
  ownershipCode: string | null;
  status: string | null;
  statusLabel: string;
  address: string | null;
  contactText: string | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
  isActive: string | null;
  coordinates: OperationsCoordinates;
};

export type EvacuationCenterProjection = {
  kind: "evacuation-center";
  key: string;
  id: string;
  code: string;
  name: string;
  status: string | null;
  statusLabel: string;
  capacity: number | null;
  occupied: number | null;
  available: number | null;
  coordinates: OperationsCoordinates;
  address: string | null;
  contactNumber: string | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
  operationalValuesSynthetic: boolean;
};

export type FacilityProjection = HospitalProjection | EvacuationCenterProjection;

export type FacilitiesWorkspaceInput = {
  hospitals: readonly OperationsHospital[];
  evacuationCenters: readonly OperationsEvacuationCenter[];
  activeTab: FacilityTab;
  search: string;
  selectedFacilityKey: string | null;
};

export type FacilitiesWorkspaceModel = {
  activeTab: FacilityTab;
  filteredFacilities: readonly FacilityProjection[];
  selectedFacilityKey: string | null;
  selectedFacility: FacilityProjection | null;
  counts: {
    hospitals: number;
    evacuationCenters: number;
  };
};

function normalized(value: string | null | undefined): string {
  return value?.trim().toUpperCase() ?? "";
}

function firstText(values: readonly (string | null | undefined)[], fallback: string): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return fallback;
}

function humanize(value: string | null | undefined): string {
  const text = value?.trim().toLowerCase().replace(/_/g, " ") ?? "";
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : "Status unavailable";
}

export function getHospitalStatusLabel(
  hospital: Pick<OperationsHospital, "status" | "isActive">,
): string {
  if (hospital.status?.trim()) return humanize(hospital.status);

  switch (normalized(hospital.isActive)) {
    case "Y":
    case "YES":
    case "TRUE":
    case "1":
      return "Active";
    case "N":
    case "NO":
    case "FALSE":
    case "0":
      return "Inactive";
    default:
      return "Status unavailable";
  }
}

function displayCode(value: string | null | undefined): string {
  return firstText([value], "Code unavailable");
}

function displayName(value: string | null | undefined, fallback: string): string {
  return firstText([value], fallback);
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

function compareFacilities(left: FacilityProjection, right: FacilityProjection): number {
  return (
    left.name.localeCompare(right.name) ||
    left.code.localeCompare(right.code) ||
    left.id.localeCompare(right.id)
  );
}

function isSynthetic(value: string | null | undefined): boolean {
  return ["1", "TRUE", "YES", "Y"].includes(normalized(value));
}

export function projectHospital(hospital: OperationsHospital): HospitalProjection {
  return {
    kind: "hospital",
    mapLocationSource: hospital.mapLocationSource,
    key: `hospital:${hospital.id}`,
    id: hospital.id,
    code: displayCode(hospital.code),
    name: displayName(hospital.name, "Hospital name unavailable"),
    ownershipCode: hospital.ownershipCode?.trim() || null,
    status: hospital.status?.trim() || null,
    statusLabel: getHospitalStatusLabel(hospital),
    address: hospital.address?.trim() || null,
    contactText: hospital.contactText?.trim() || null,
    barangayDisplayName: hospital.barangayDisplayName?.trim() || null,
    districtNo: hospital.districtNo ?? null,
    isActive: hospital.isActive?.trim() || null,
    coordinates: hospital.coordinates,
  };
}

export function projectEvacuationCenter(
  center: OperationsEvacuationCenter,
): EvacuationCenterProjection {
  return {
    kind: "evacuation-center",
    key: `evacuation-center:${center.id}`,
    id: center.id,
    code: displayCode(center.code),
    name: displayName(center.name, "Evacuation center name unavailable"),
    status: center.status?.trim() || null,
    statusLabel: firstText(
      [center.statusLabel, center.status ? humanize(center.status) : null],
      "Status unavailable",
    ),
    capacity: center.capacity ?? null,
    occupied: center.occupied ?? null,
    available: center.available ?? null,
    coordinates: center.coordinates,
    address: center.address?.trim() || null,
    contactNumber: center.contactNumber?.trim() || null,
    barangayDisplayName: center.barangayDisplayName?.trim() || null,
    districtNo: center.districtNo ?? null,
    operationalValuesSynthetic: isSynthetic(center.operationalValuesSynthetic),
  };
}

function filterHospitals(
  hospitals: readonly OperationsHospital[],
  search: string,
): readonly HospitalProjection[] {
  return hospitals
    .map(projectHospital)
    .filter((hospital) =>
      matchesSearch(
        [
          hospital.name,
          hospital.code,
          hospital.ownershipCode,
          hospital.status,
          getHospitalStatusLabel(hospital),
          hospital.address,
          hospital.contactText,
          hospital.barangayDisplayName,
          hospital.districtNo === null ? null : String(hospital.districtNo),
        ],
        search,
      ),
    )
    .sort(compareFacilities);
}

function filterEvacuationCenters(
  centers: readonly OperationsEvacuationCenter[],
  search: string,
): readonly EvacuationCenterProjection[] {
  return centers
    .map(projectEvacuationCenter)
    .filter((center) =>
      matchesSearch(
        [
          center.name,
          center.code,
          center.status,
          center.statusLabel,
          center.address,
          center.contactNumber,
          center.barangayDisplayName,
          center.districtNo === null ? null : String(center.districtNo),
        ],
        search,
      ),
    )
    .sort(compareFacilities);
}

function resolveSelectedFacility(
  facilities: readonly FacilityProjection[],
  requestedKey: string | null,
): FacilityProjection | null {
  if (requestedKey) {
    const requested = facilities.find((facility) => facility.key === requestedKey);
    if (requested) return requested;
  }
  return facilities[0] ?? null;
}

export function deriveFacilitiesWorkspaceModel(
  input: FacilitiesWorkspaceInput,
): FacilitiesWorkspaceModel {
  const search = input.search.trim().toLowerCase();
  const filteredFacilities =
    input.activeTab === "hospitals"
      ? filterHospitals(input.hospitals, search)
      : filterEvacuationCenters(input.evacuationCenters, search);
  const selectedFacility = resolveSelectedFacility(
    filteredFacilities,
    input.selectedFacilityKey,
  );

  return {
    activeTab: input.activeTab,
    filteredFacilities,
    selectedFacilityKey: selectedFacility?.key ?? null,
    selectedFacility,
    counts: {
      hospitals: input.hospitals.length,
      evacuationCenters: input.evacuationCenters.length,
    },
  };
}
