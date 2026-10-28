import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOBILE_INCIDENT_ICONS, mobileIncidentIcon } from "./mobile-incident-icons";

describe("Citizen Mobile incident vocabulary", () => {
  it("keeps every web glyph and accent synchronized with the accepted mobile source", () => {
    const source = readFileSync(new URL("../../mobile/src/category-options.ts", import.meta.url), "utf8");
    const categories = [...source.matchAll(/key: '([^']+)'[\s\S]*?label: '([^']+)'[\s\S]*?icon: '([^']+)'[\s\S]*?accent: '([^']+)'/g)];
    expect(categories).toHaveLength(8);
    for (const [, key, label, glyph, accent] of categories) {
      expect(mobileIncidentIcon(key)).toEqual({ label, glyph, accent });
      expect(existsSync(new URL(`../public/icons/mobile-incidents/${glyph}.svg`, import.meta.url))).toBe(true);
    }
  });

  it("retains the native API fallbacks without inferring lost local categories", () => {
    expect(mobileIncidentIcon("FLOOD")).toBe(MOBILE_INCIDENT_ICONS.NATURAL_DISASTER);
    expect(mobileIncidentIcon("TRAPPED")).toBe(MOBILE_INCIDENT_ICONS.HAZARD);
    expect(mobileIncidentIcon("SUPPLIES")).toBe(MOBILE_INCIDENT_ICONS.OTHER);
    expect(mobileIncidentIcon("unknown")).toBe(MOBILE_INCIDENT_ICONS.OTHER);
  });
});
