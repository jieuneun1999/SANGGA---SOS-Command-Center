import { describe, expect, it } from "vitest";

import { COMMAND_CENTER_COPY, wrapReportReference } from "./command-center-copy";

describe("command-center operations copy", () => {
  it("identifies the Quezon City command center and its Oracle-backed read model", () => {
    const visibleCopy = JSON.stringify(COMMAND_CENTER_COPY);

    expect(visibleCopy).toContain("SANGGA Command Center, Quezon City");
    expect(visibleCopy).not.toContain("ResQCity");
    expect(visibleCopy).toMatch(/Oracle read model/i);
    expect(visibleCopy).not.toMatch(/local synthetic|live demo|development boundary/i);
  });

  it("uses operational labels and actions without production or response guarantees", () => {
    const visibleCopy = JSON.stringify(COMMAND_CENTER_COPY);

    expect(visibleCopy).toMatch(/SOS|incident|dispatch|queue/i);
    expect(visibleCopy).toMatch(/acknowledge|verify|select|open/i);
    expect(visibleCopy).not.toMatch(
      /Milestone 0|feasibility|no live .*connected/i,
    );
    expect(visibleCopy).not.toMatch(
      /production (?:ready|connected|response)|guaranteed (?:response|help)|help will arrive/i,
    );
  });

  it("adds safe break opportunities to long report references", () => {
    const wrapped = wrapReportReference("SOS-2026-0000000000000000000000000001");

    expect(wrapped).toContain("-\u200b");
    expect(wrapped).not.toContain("undefined");
    expect(wrapReportReference("   ")).toBe("Reference not recorded");
  });
});
