import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import type { OperationsAlert, OperationsHospital } from "../lib/operations-types";
import { EMPTY_OPERATIONAL_LINKS } from "../lib/operational-links";

import {
  QC_MAP_BOUNDS,
  SVG_MAP_HEIGHT,
  SVG_MAP_WIDTH,
  getSelectionCameraTarget,
  getSelectionTransition,
  getAlertMarkerPresentation,
  getHospitalMarkerLabel,
  collapseCompactAttributionDisclosure,
  installMissingStyleImageResolver,
  MapLoadingSurface,
  default as MapView,
  prepareFallbackMarker,
  projectQcCoordinate,
  syncSelectedAlertMarker,
} from "./map-view";

const emptyMapProps = {
  alerts: [
    {
      id: "initial-report",
      reference: "SIM-INIT-001",
      status: "RECEIVED",
      emergencyType: "FIRE",
      peopleCount: 1,
      latitude: 14.695,
      longitude: 121.04,
    } satisfies OperationsAlert,
  ],
  responders: [],
  evacuationCenters: [],
  hospitals: [],
  selectedAlertId: null,
  newAlertIds: [],
  layers: { responders: true, evacuationCenters: true, hospitals: true },
  operationalLinks: EMPTY_OPERATIONAL_LINKS,
  onSelectAlert: () => undefined,
};

describe("local QC schematic projection", () => {
  it("projects the fixed QC bounding-box corners into the SVG viewBox", () => {
    expect(
      projectQcCoordinate({
        latitude: QC_MAP_BOUNDS.maxLatitude,
        longitude: QC_MAP_BOUNDS.minLongitude,
      }),
    ).toEqual({ x: 0, y: 0, inBounds: true });
    expect(
      projectQcCoordinate({
        latitude: QC_MAP_BOUNDS.minLatitude,
        longitude: QC_MAP_BOUNDS.maxLongitude,
      }),
    ).toEqual({ x: SVG_MAP_WIDTH, y: SVG_MAP_HEIGHT, inBounds: true });
  });

  it("keeps an exact center coordinate centered and clamps out-of-bounds data", () => {
    const center = projectQcCoordinate({ latitude: 14.695, longitude: 121.04 });
    expect(center.x).toBeCloseTo(SVG_MAP_WIDTH / 2, 5);
    expect(center.y).toBeCloseTo(SVG_MAP_HEIGHT / 2, 5);
    expect(center.inBounds).toBe(true);

    expect(projectQcCoordinate({ latitude: 15, longitude: 122 })).toEqual({
      x: SVG_MAP_WIDTH,
      y: 0,
      inBounds: false,
    });
  });

  it("prepares layer markers while preserving exact coordinates and bounds", () => {
    expect(
      prepareFallbackMarker("responder-7", "responder", {
        latitude: 14.695,
        longitude: 121.04,
      }),
    ).toMatchObject({
      id: "responder-7",
      kind: "responder",
      latitude: 14.695,
      longitude: 121.04,
      inBounds: true,
    });
    expect(
      prepareFallbackMarker("invalid", "hospital", {
        latitude: null,
        longitude: null,
      }),
    ).toBeNull();
  });
});

describe("report selection camera contract", () => {
  it("suppresses only initial hydration while allowing selection after clear to animate", () => {
    expect(getSelectionTransition(false, null, "initial-report")).toBe(
      "initialize",
    );
    expect(getSelectionTransition(true, null, "batasan-report")).toBe(
      "animate",
    );
    expect(getSelectionTransition(true, "batasan-report", "batasan-report")).toBe(
      "none",
    );
    expect(getSelectionTransition(true, "batasan-report", null)).toBe("none");
  });

  it("targets a far Batasan report without changing its exact coordinates", () => {
    const batasanReport = {
      id: "batasan-report",
      reference: "SIM-SOS-063",
      status: "RECEIVED",
      emergencyType: "MEDICAL",
      peopleCount: 1,
      latitude: 14.6996,
      longitude: 121.0807,
    } satisfies OperationsAlert;

    expect(getSelectionCameraTarget(batasanReport, 11)).toEqual({
      center: [121.0807, 14.6996],
      zoom: 14,
    });
    expect(getSelectionCameraTarget(batasanReport, 15.25)).toEqual({
      center: [121.0807, 14.6996],
      zoom: 15.25,
    });
  });

  it("updates selected marker styling while retaining each marker element", () => {
    const makeMarker = () => {
      const toggles: Array<[string, boolean | undefined]> = [];
      const attributes = new Map<string, string>();
      const element = {
        classList: {
          toggle: (token: string, force?: boolean) => {
            toggles.push([token, force]);
          },
        },
        setAttribute: (name: string, value: string) => {
          attributes.set(name, value);
        },
        removeAttribute: (name: string) => {
          attributes.delete(name);
        },
      };
      return { element, marker: { getElement: () => element }, toggles, attributes };
    };

    const alpha = makeMarker();
    const bravo = makeMarker();
    const alphaElement = alpha.marker.getElement();
    const bravoElement = bravo.marker.getElement();
    const markers = new Map([
      ["alert:alpha", alpha.marker],
      ["alert:bravo", bravo.marker],
      ["responder:unit-1", alpha.marker],
    ]) as unknown as Parameters<typeof syncSelectedAlertMarker>[0];

    syncSelectedAlertMarker(markers, "bravo", "marker-selected");

    expect(alpha.marker.getElement()).toBe(alphaElement);
    expect(bravo.marker.getElement()).toBe(bravoElement);
    expect(alpha.toggles).toEqual([["marker-selected", false]]);
    expect(bravo.toggles).toEqual([["marker-selected", true]]);
    expect(alpha.attributes.has("aria-current")).toBe(false);
    expect(bravo.attributes.get("aria-current")).toBe("true");
  });
});

describe("alert marker semantics", () => {
  it("keeps the default Live Operations marker as an interactive SOS", () => {
    expect(getAlertMarkerPresentation(emptyMapProps.alerts[0])).toEqual({
      noun: "SOS",
      accessibleName: "FIRE SOS SIM-INIT-001; received",
      title: "FIRE · SIM-INIT-001",
      interactive: true,
    });
  });

  it("supports a noninteractive incident marker with incident labeling", () => {
    expect(
      getAlertMarkerPresentation(emptyMapProps.alerts[0], {
        noun: "incident",
        interactive: false,
      }),
    ).toEqual({
      noun: "incident",
      accessibleName: "FIRE incident SIM-INIT-001; received",
      title: "FIRE incident · SIM-INIT-001",
      interactive: false,
    });
  });
});

describe("facility marker semantics", () => {
  const hospital = {
    id: "hospital-1",
    name: "Quezon City General",
    coordinates: { latitude: 14.676, longitude: 121.0437 },
  } satisfies OperationsHospital;

  it("uses modeled hospital activity when the public record has no status", () => {
    expect(getHospitalMarkerLabel({ ...hospital, isActive: "Y" })).toBe(
      "Quezon City General · Active",
    );
    expect(getHospitalMarkerLabel({ ...hospital, isActive: "N" })).toBe(
      "Quezon City General · Inactive",
    );
    expect(getHospitalMarkerLabel(hospital)).toBe(
      "Quezon City General · Status unavailable",
    );
  });
});

describe("alert marker motion contract", () => {
  it("never scales or moves the marker element MapLibre positions", () => {
    const css = readFileSync(new URL("./map-view.module.css", import.meta.url), "utf8");
    const markerRules = [...css.matchAll(/([^{}]*\.alertMarker[^{}]*)\{([^}]*)\}/g)]
      .filter(([, selector]) => !/::(before|after)|\.marker(Glyph|Shockwave|NewTag)/.test(selector));
    for (const [, selector, body] of markerRules) {
      expect(body, selector.trim()).not.toMatch(/(^|[;\s])(scale|translate|transform)\s*:/);
    }
    const arriveFrames = css.match(/@keyframes marker-arrive\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(arriveFrames).not.toMatch(/scale|translate|transform/);
  });
});

describe("map HUD surface contract", () => {
  it("keeps basemap tint while omitting the fixed crosshair reticle", () => {
    const css = readFileSync(
      new URL("./map-view.module.css", import.meta.url),
      "utf8",
    );
    const beforePseudoElement =
      css.match(/\.mapSurface::before\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(beforePseudoElement).toContain("linear-gradient(");
    expect(beforePseudoElement).not.toContain("linear-gradient(90deg");
    expect(beforePseudoElement).not.toContain("linear-gradient(0deg");
    expect(beforePseudoElement).not.toContain("radial-gradient(");
  });
});

describe("map legend modes", () => {
  it("keeps the operations legend as the default", () => {
    const markup = renderToStaticMarkup(createElement(MapView, emptyMapProps));

    expect(markup).toContain("Selected report");
    expect(markup).toContain("Report category icon");
    expect(markup).not.toContain("Active incident");
    expect(markup).toContain('aria-label="Map controls"');
    expect(markup).toContain('aria-label="Switch to 2D view"');
    expect(markup).toContain('aria-pressed="true"');
  });

  it("removes full-map chrome from incident previews and keeps the preview named", () => {
    const markup = renderToStaticMarkup(
      createElement(MapView, { ...emptyMapProps, presentation: "preview" }),
    );

    expect(markup).toContain("Interactive incident location map preview");
    expect(markup).not.toContain("Map controls");
    expect(markup).not.toContain("Selected report");
    expect(markup).not.toContain("Switch to 2D view");
    expect(markup).not.toContain("Switch to 3D view");
  });

  it("uses a facility-only legend when requested", () => {
    const markup = renderToStaticMarkup(
      createElement(MapView, { ...emptyMapProps, legendMode: "facilities" }),
    );

    expect(markup).toContain("Facility legend");
    expect(markup).toContain('data-facility-symbol="hospital"');
    expect(markup).toContain("Reference locations");
    expect(markup).toContain('aria-label="Facility map legend"');
    expect(markup).not.toContain("Selected report");
    expect(markup).not.toContain("Report category icon");
  });
});

describe("compact attribution disclosure", () => {
  it("closes MapLibre's initially expanded preview attribution", () => {
    const classes = new Set([
      "maplibregl-compact",
      "maplibregl-compact-show",
    ]);
    const attributes = new Set(["open"]);

    collapseCompactAttributionDisclosure({
      classList: {
        remove: (...tokens: string[]) => {
          for (const token of tokens) classes.delete(token);
        },
      },
      removeAttribute: (name: string) => {
        attributes.delete(name);
      },
    });

    expect(classes).toEqual(new Set(["maplibregl-compact"]));
    expect(attributes.has("open")).toBe(false);
  });
});

describe("missing style image handling", () => {
  it("registers a transparent fallback for wood-pattern only", async () => {
    let resolver: ((id: string) => void | Promise<void>) | undefined;
    const map = {
      addImage: vi.fn(),
      hasImage: vi.fn(() => false),
      setMissingStyleImageResolver: vi.fn((next) => {
        resolver = next ?? undefined;
      }),
    };

    installMissingStyleImageResolver(map);

    expect(map.setMissingStyleImageResolver).toHaveBeenCalledOnce();
    await resolver?.("other-missing-image");
    expect(map.addImage).not.toHaveBeenCalled();

    await resolver?.("wood-pattern");
    expect(map.addImage).toHaveBeenCalledWith(
      "wood-pattern",
      expect.objectContaining({ width: 1, height: 1, data: expect.any(Uint8Array) }),
    );
  });
});

describe("initial map loading surface", () => {
  it("shows truthful startup status without exposing the legacy schematic or markers", () => {
    const markup = renderToStaticMarkup(createElement(MapView, emptyMapProps));

    expect(markup).toContain("Preparing the operations map");
    expect(markup).toContain("Loading streets, labels and report locations.");
    expect(markup).not.toContain("RESQCITY / COMMAND CENTER");
    expect(markup).not.toContain("street map");
    expect(markup).not.toContain("data-map-marker");
  });

  it("hides the startup surface from accessibility and input once the live map is ready", () => {
    const markup = renderToStaticMarkup(createElement(MapLoadingSurface, { mapReady: true }));

    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain("mapLoadingSurfaceReady");
  });
});
