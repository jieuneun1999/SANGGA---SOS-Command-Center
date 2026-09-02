import { describe, expect, it } from "vitest";

import { COMMAND_CENTER_COPY } from "./command-center-copy";

describe("command-center feasibility copy", () => {
  it("identifies the Milestone 0 map shell and disclaims live data", () => {
    const visibleCopy = Object.values(COMMAND_CENTER_COPY).join(" ");

    expect(visibleCopy).toContain("ResQCity Milestone 0");
    expect(visibleCopy).toContain("feasibility");
    expect(visibleCopy).toContain("No live SOS or Oracle data connected");
    expect(visibleCopy).not.toMatch(/Live SOS|Live Oracle data connected/);
  });
});
