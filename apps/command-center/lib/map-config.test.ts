import { describe, expect, it } from "vitest";

import { getMapConfig } from "./map-config";

describe("getMapConfig", () => {
  it("centers the feasibility map on Quezon City and uses the no-key style fallback", () => {
    expect(getMapConfig()).toEqual({
      center: [121.0437, 14.676],
      zoom: 11,
      style: "https://demotiles.maplibre.org/style.json",
    });
  });

  it("accepts a public style URL override", () => {
    expect(getMapConfig("https://example.test/quezon-city-style.json").style).toBe(
      "https://example.test/quezon-city-style.json",
    );
  });
});
