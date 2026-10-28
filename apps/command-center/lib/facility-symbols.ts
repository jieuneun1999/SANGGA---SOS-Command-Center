import type { OperationsCoordinates } from "./operations-types";

export type FacilityKind = "hospital" | "evacuation-center";

/** Shared geometry and type colors for the register, inspector and both maps. */
export const FACILITY_SYMBOLS = {
  hospital: {
    label: "Hospital", color: "#43C6C8", background: "#103036",
    paths: ["M7 21V3h10v18M3 21V9h4m10 0h4v12M2 21h20M10 21v-5h4v5M10 7h4m-2-2v4M10 12h1m2 0h1M4 12h1m-1 4h1m14-4h1m-1 4h1"],
  },
  "evacuation-center": {
    label: "Evacuation center", color: "#7BCBA5", background: "#173329",
    paths: ["M2 10 12 3l10 7M4 9v12h16V9M2 21h20", "M9 11a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM6.5 19v-1.5a2.5 2.5 0 0 1 5 0V19m1 0v-1.5a2.5 2.5 0 0 1 5 0V19"],
  },
} as const;

export function hasFacilityCoordinates(coordinates: OperationsCoordinates | undefined): coordinates is { latitude: number; longitude: number } {
  return coordinates?.latitude != null && coordinates.longitude != null &&
    Number.isFinite(coordinates.latitude) && Number.isFinite(coordinates.longitude) &&
    Math.abs(coordinates.latitude) <= 90 && Math.abs(coordinates.longitude) <= 180;
}

export function facilityMarkerKey(kind: FacilityKind, id: string): string {
  return `${kind}:${id}`;
}
