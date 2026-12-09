import { describe, expect, it } from "vitest";

import { formatManilaDateTime, formatQuantity, humanizeCode } from "./display-format";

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
});
