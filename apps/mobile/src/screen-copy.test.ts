import { describe, expect, it } from "vitest";

import { sosScreenCopy } from "./screen-copy.js";

describe("M3-M5 mobile SOS screen copy contract", () => {
  it("speaks calmly about the actionable SOS flow and its transmission states", () => {
    expect(sosScreenCopy).toBeDefined();
    const visibleCopy = JSON.stringify(sosScreenCopy);

    expect(visibleCopy).toContain("ResQCity");
    expect(visibleCopy).toMatch(/SOS|emergency/i);
    expect(visibleCopy).toMatch(/sent/i);
    expect(visibleCopy).toMatch(/pending|offline|queued/i);
    expect(visibleCopy).toMatch(/error|failed|try again/i);
    expect(visibleCopy).toMatch(/location|GPS/i);
    expect(visibleCopy).toMatch(/connectivity|online|offline/i);
    expect(sosScreenCopy.sosActionHint).toBe('TAP TO REPORT');
    expect(visibleCopy).not.toMatch(/tap to send/i);
  });

  it("removes Milestone 0 feasibility disclaimers and avoids promising help arrival", () => {
    expect(sosScreenCopy).toBeDefined();
    const visibleCopy = JSON.stringify(sosScreenCopy);

    expect(visibleCopy).not.toMatch(
      /Milestone 0|feasibility|not connected|no live/i,
    );
    expect(visibleCopy).not.toMatch(
      /help (?:is )?(?:on the way|arriv)|guaranteed response|responder(?:s)? will arrive/i,
    );
  });

  it('keeps target-facing copy free of implementation disclaimers', () => {
    const visibleCopy = JSON.stringify(sosScreenCopy);

    expect(visibleCopy).not.toMatch(/demo|local slice|later milestone|synthetic development/i);
    expect(visibleCopy).toMatch(/location unavailable/i);
  });
});
