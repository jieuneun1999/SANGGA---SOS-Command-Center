import { describe, expect, it } from "vitest";
import { FACILITY_SYMBOLS, facilityMarkerKey, hasFacilityCoordinates } from "./facility-symbols";

describe("facility reference geometry", () => {
  it("accepts geographic coordinates independently of local map coverage", () => {
    expect(hasFacilityCoordinates({ latitude: 14.67, longitude: 121.04 })).toBe(true);
    expect(hasFacilityCoordinates({ latitude: -30, longitude: -120 })).toBe(true);
    expect(hasFacilityCoordinates({ latitude: 0, longitude: 0 })).toBe(true);
    for (const coordinates of [undefined, { latitude: null, longitude: 121 }, { latitude: NaN, longitude: 121 }, { latitude: 91, longitude: 121 }, { latitude: 14, longitude: 181 }, { latitude: 14, longitude: Infinity }]) expect(hasFacilityCoordinates(coordinates)).toBe(false);
  });
  it("cannot collide across hospital and evacuation-center identities", () => {
    expect(facilityMarkerKey("hospital", "1")).toBe("hospital:1");
    expect(facilityMarkerKey("evacuation-center", "1")).toBe("evacuation-center:1");
    expect(FACILITY_SYMBOLS.hospital.paths).not.toEqual(FACILITY_SYMBOLS["evacuation-center"].paths);
  });
});
