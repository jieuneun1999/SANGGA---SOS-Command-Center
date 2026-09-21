export type OperationalCapability =
  | "MEDICAL"
  | "FIRE_SUPPRESSION"
  | "WATER_RESCUE"
  | "SEARCH_RESCUE"
  | "LOGISTICS";

const INCIDENT_CAPABILITY_MAP: Readonly<Record<string, OperationalCapability>> = {
  MEDICAL: "MEDICAL",
  FIRE: "FIRE_SUPPRESSION",
  FLOOD: "WATER_RESCUE",
  RESCUE: "SEARCH_RESCUE",
  OTHER: "LOGISTICS",
};

export function capabilityForIncidentType(
  incidentTypeCode: string | null | undefined,
): OperationalCapability | undefined {
  const normalized = incidentTypeCode?.trim().toUpperCase();
  return normalized ? INCIDENT_CAPABILITY_MAP[normalized] : undefined;
}
