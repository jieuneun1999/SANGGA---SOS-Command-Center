import { describe, expect, it } from "vitest";
import references from "./hospital-map-references.json";
import { withHospitalMapLocation } from "./hospital-map-references";
import type { OperationsHospital } from "./operations-types";

const hospital: OperationsHospital = { id: "41", code: "QC-HOSP-001", name: "Novaliches District Hospital", coordinates: { latitude: null, longitude: null } };

describe("reviewed hospital map references", () => {
  it("plots all eleven matched public records with explicit provenance", () => {
    expect(references).toHaveLength(11);
    expect(new Set(references.map(item => item.code)).size).toBe(11);
    for (const item of references) {
      const mapped = withHospitalMapLocation({ ...hospital, code: item.code, name: item.name });
      expect(mapped.coordinates).toEqual({ latitude: item.latitude, longitude: item.longitude });
      expect(mapped.mapLocationSource).toEqual({ label: item.sourceLabel, url: item.sourceUrl, fallback: true });
      expect(item.latitude).toBeGreaterThan(14.59);
      expect(item.latitude).toBeLessThan(14.76);
      expect(item.longitude).toBeGreaterThan(120.98);
      expect(item.longitude).toBeLessThan(121.12);
    }
  });
  it("never overrides valid recorded coordinates or attaches a mismatched identity", () => {
    const recorded = { ...hospital, coordinates: { latitude: 14.71, longitude: 121.03 } };
    expect(withHospitalMapLocation(recorded)).toBe(recorded);
    const mismatch = { ...hospital, name: "Different Hospital" };
    expect(withHospitalMapLocation(mismatch)).toBe(mismatch);
    expect(withHospitalMapLocation({ ...hospital, code: "SIM-HOS-001" }).mapLocationSource).toBeUndefined();
  });
  it("handles the upstream replacement-character apostrophe and labels synchronized Oracle values", () => {
    const child = references.find(item => item.code === "QC-HOSP-004")!;
    const mapped = withHospitalMapLocation({ ...hospital, code: child.code, name: "National Children���s Hospital" });
    expect(mapped.mapLocationSource?.fallback).toBe(true);
    const synchronized = withHospitalMapLocation({ ...hospital, coordinates: { latitude: references[0].latitude, longitude: references[0].longitude } });
    expect(synchronized.mapLocationSource?.fallback).toBe(false);
  });
});
