import { describe, expect, it } from "vitest";

import type { OperatorSession } from "./operational-types";
import {
  getInitialOperatorSession,
  restoreOperatorSession,
} from "./operator-session-hydration";

const STORED_SESSION: OperatorSession = {
  accessToken: "stored-token",
  expiresIn: 3600,
  tokenType: "Bearer",
  user: {
    userId: 7,
    username: "operator",
    displayName: "Operations Operator",
    role: "DISPATCHER",
  },
};

describe("operator session hydration", () => {
  it("keeps the initial render signed out", () => {
    expect(getInitialOperatorSession()).toBeNull();
  });

  it("restores a stored session after the initial render without replacing an active session", () => {
    expect(restoreOperatorSession(null, STORED_SESSION)).toBe(STORED_SESSION);
    expect(restoreOperatorSession(STORED_SESSION, null)).toBe(STORED_SESSION);
  });
});
