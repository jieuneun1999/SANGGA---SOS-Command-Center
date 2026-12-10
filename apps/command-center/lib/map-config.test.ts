import { describe, expect, it } from "vitest";

import { getMapCameraPolicy, getMapConfig } from "./map-config";
import type { StyleSpecification } from "maplibre-gl";

type FirstSliceMapConfig = {
  center: [number, number];
  zoom: number;
  style: string | StyleSpecification;
  theme: "dark";
  camera: {
    mode: "flyTo" | "jump";
    reducedMotion: boolean;
  };
};

const configureMap = getMapConfig as unknown as (
  styleUrl?: string,
  options?: { reducedMotion?: boolean },
) => FirstSliceMapConfig;

describe("first-slice Quezon City map configuration", () => {
  it("centers on QC and provides the real OpenFreeMap vector style", () => {
    const config = configureMap();

    expect(config.center).toEqual([121.0437, 14.676]);
    expect(config.zoom).toBeGreaterThanOrEqual(10);
    expect(config.zoom).toBeLessThanOrEqual(16);
    expect(config.style).toEqual(expect.any(Object));
    expect(config.style).toMatchObject({
      sources: {
        openmaptiles: {
          type: "vector",
          url: "https://tiles.openfreemap.org/planet",
          attribution: expect.stringContaining("OpenStreetMap"),
        },
      },
      layers: expect.arrayContaining([
        expect.objectContaining({ id: 'background' }),
        expect.objectContaining({ id: 'road-network', source: "openmaptiles", "source-layer": "transportation" }),
        expect.objectContaining({ id: 'building', "source-layer": "building" }),
        expect.objectContaining({ id: 'water', "source-layer": "water" }),
        expect.objectContaining({ id: 'boundary', "source-layer": "boundary" }),
        expect.objectContaining({ id: 'place-labels', type: 'symbol' }),
      ]),
    });
    expect((config.style as StyleSpecification).sources.openmaptiles).toMatchObject({ type: "vector" });
    expect(config.theme).toBe("dark");
    expect(config.camera).toEqual({ mode: "flyTo", reducedMotion: false });
  });

  it("accepts a public style URL override", () => {
    expect(
      configureMap("https://example.test/quezon-city-style.json").style,
    ).toBe("https://example.test/quezon-city-style.json");
  });

  it("uses an immediate camera jump when reduced motion is requested", () => {
    const reducedMotion = configureMap(undefined, { reducedMotion: true });

    expect(reducedMotion.camera).toEqual({ mode: "jump", reducedMotion: true });
    expect(reducedMotion.center).toEqual([121.0437, 14.676]);
  });

  it("keeps the default map style as a real vector object instead of serializing it as a URL", () => {
    const config = configureMap();
    expect(typeof config.style).toBe("object");
    expect(config.style).toMatchObject({
      version: 8,
      sources: {
        openmaptiles: {
          type: "vector",
          url: expect.stringContaining("openfreemap.org/planet"),
        },
      },
    });
  });

  it("uses perspective only when the operator chooses it on a wide map", () => {
    expect(
      getMapCameraPolicy({
        viewportWidth: 1920,
        viewMode: "perspective",
        zoom: 15,
        reducedMotion: false,
      }),
    ).toEqual({ pitch: 52, transition: "ease", duration: 700 });
    expect(
      getMapCameraPolicy({
        viewportWidth: 559,
        viewMode: "perspective",
        zoom: 16,
        reducedMotion: false,
      }),
    ).toEqual({ pitch: 0, transition: "jump", duration: 0 });
    expect(
      getMapCameraPolicy({
        viewportWidth: 1920,
        viewMode: "perspective",
        zoom: 16,
        reducedMotion: true,
      }),
    ).toEqual({ pitch: 0, transition: "jump", duration: 0 });
  });
  it("keeps report selection in 2D unless perspective is explicitly requested", () => {
    expect(getMapCameraPolicy({ viewportWidth: 1920, zoom: 16, reducedMotion: false }))
      .toEqual({ pitch: 0, transition: "jump", duration: 0 });
    expect(getMapCameraPolicy({ viewportWidth: 1920, zoom: 16, reducedMotion: false, viewMode: "2d" }))
      .toEqual({ pitch: 0, transition: "jump", duration: 0 });
  });
});
