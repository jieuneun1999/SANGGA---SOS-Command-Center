import { describe, expect, it } from "vitest";

import { compactReferences, formatDistance, formatManilaDateTime, formatQuantity, humanizeCode } from "./display-format";

describe("display-format", () => {
  it("turns canonical codes into readable labels without touching free text", () => {
    expect(humanizeCode("EN_ROUTE")).toBe("En route");
    expect(humanizeCode("PARTIAL_EVIDENCE")).toBe("Partial evidence");
    expect(humanizeCode("INDETERMINATE")).toBe("Undetermined");
    expect(humanizeCode("NO_MATCHING_ALERT")).toBe("No matching alert");
    expect(humanizeCode("WATER_RESCUE")).toBe("Water rescue");
    expect(humanizeCode("Rescue utility vehicle")).toBe("Rescue utility vehicle");
    expect(humanizeCode(null)).toBe("Not available");
  });

  it("renders stored UTC in Asia/Manila and keeps missing distinct from zero", () => {
    expect(formatManilaDateTime("2026-12-09T00:30:00Z")).toMatch(/Dec 9, 2026.*8:30/);
    expect(formatManilaDateTime(null)).toBe("Not recorded");
    expect(formatQuantity(0, "KIT")).toBe("0 kit");
    expect(formatQuantity(null)).toBe("Not reported");
  });

  it("shortens generated 32-character references and leaves readable ones alone", () => {
    expect(compactReferences("SOS-6233CC76394E03D2E063020013ACD798")).toBe("SOS-6233CC…ACD798");
    expect(compactReferences("Medical response · SOS-6233CC76394E03D2E063020013ACD798")).toBe("Medical response · SOS-6233CC…ACD798");
    expect(compactReferences("SIM-INC-004")).toBe("SIM-INC-004");
    expect(compactReferences(null)).toBe("");
  });

  it("shows distances in metres under a kilometre and kilometres above", () => {
    expect(formatDistance(640)).toBe("640 m");
    expect(formatDistance(1940)).toBe("1.9 km");
    expect(formatDistance(12_345)).toBe("12 km");
    expect(formatDistance(null)).toBe("distance unknown");
  });
});
