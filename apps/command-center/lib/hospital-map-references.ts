import references from "./hospital-map-references.json";
import { hasFacilityCoordinates } from "./facility-symbols";
import type { OperationsHospital } from "./operations-types";

const nameKey = (name: string | null | undefined) => name?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";

export function withHospitalMapLocation(hospital: OperationsHospital): OperationsHospital {
  const reference = references.find(item => item.code === hospital.code && nameKey(item.name) === nameKey(hospital.name));
  if (!reference) return hospital;
  const coordinates = hospital.coordinates;
  const recorded = hasFacilityCoordinates(coordinates);
  const matchesReference = recorded && Math.abs(coordinates.latitude - reference.latitude) < .00000001 &&
    Math.abs(coordinates.longitude - reference.longitude) < .00000001;
  if (recorded && !matchesReference) return hospital;
  return {
    ...hospital,
    coordinates: recorded ? hospital.coordinates : { latitude: reference.latitude, longitude: reference.longitude },
    mapLocationSource: { label: reference.sourceLabel, url: reference.sourceUrl, fallback: !recorded },
  };
}
