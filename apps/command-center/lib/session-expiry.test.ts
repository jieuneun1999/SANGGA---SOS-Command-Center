import { describe, expect, it } from "vitest";

import { accessTokenExpiresAt } from "./session-expiry";

function token(payload: unknown): string {
  const encode = (value: unknown) =>
    btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256" })}.${encode(payload)}.signature`;
}

describe("accessTokenExpiresAt", () => {
  it("reads the exp claim as epoch milliseconds", () => {
    expect(accessTokenExpiresAt(token({ sub: "1", exp: 1_800_000_000 }))).toBe(1_800_000_000_000);
  });

  it("returns null for a token without a usable exp claim", () => {
    expect(accessTokenExpiresAt(token({ sub: "1" }))).toBeNull();
    expect(accessTokenExpiresAt(token({ exp: "soon" }))).toBeNull();
    expect(accessTokenExpiresAt("not-a-jwt")).toBeNull();
    expect(accessTokenExpiresAt("a.%%%.c")).toBeNull();
  });
});
