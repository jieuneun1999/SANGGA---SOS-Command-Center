import { describe, expect, it } from "vitest";

import { capabilityForIncidentType } from "./operational-capability";

describe("operational capability mapping", () => {
  it.each([
    ["MEDICAL", "MEDICAL"],
    ["FIRE", "FIRE_SUPPRESSION"],
    ["FLOOD", "WATER_RESCUE"],
    ["RESCUE", "SEARCH_RESCUE"],
    ["OTHER", "LOGISTICS"],
  ])("maps %s to the canonical responder capability %s", (incidentType, capability) => {
    expect(capabilityForIncidentType(incidentType)).toBe(capability);
  });

  it.each(["", "UNKNOWN", "  ", "fire suppression"]) (
    "does not invent a capability for %s",
    (incidentType) => {
      expect(capabilityForIncidentType(incidentType)).toBeUndefined();
    },
  );
});
