import { describe, expect, it } from "vitest";

import {
  QUEZON_CITY_BOUNDARY,
  QUEZON_CITY_BOUNDARY_FILL_LAYER_ID,
  QUEZON_CITY_BOUNDARY_LINE_LAYER_ID,
  QUEZON_CITY_BOUNDARY_METADATA,
  QUEZON_CITY_BOUNDARY_SOURCE_ID,
} from "./quezon-city-boundary";

describe("Quezon City boundary source", () => {
  it("contains the georeferenced OSM relation 106569 polygon", () => {
    expect(QUEZON_CITY_BOUNDARY.type).toBe("FeatureCollection");
    expect(QUEZON_CITY_BOUNDARY.features).toHaveLength(1);
    expect(QUEZON_CITY_BOUNDARY.features[0]?.geometry.type).toBe("Polygon");
    expect(QUEZON_CITY_BOUNDARY.features[0]?.properties).toMatchObject({
      osmType: "relation",
      osmId: 106569,
      name: "Quezon City",
    });
  });

  it("retains the OSM attribution and verified relation extent", () => {
    expect(QUEZON_CITY_BOUNDARY_METADATA).toMatchObject({
      osmRelation: "106569",
      source: "OpenStreetMap",
      license: "ODbL 1.0",
    });
    expect(QUEZON_CITY_BOUNDARY.bbox).toEqual([
      120.989696,
      14.589369,
      121.1337681,
      14.7764137,
    ]);
  });

  it("exposes stable source and layer ids for a georeferenced MapLibre overlay", () => {
    expect(QUEZON_CITY_BOUNDARY_SOURCE_ID).toBe("resqcity-quezon-city-boundary");
    expect(QUEZON_CITY_BOUNDARY_FILL_LAYER_ID).toBe(
      "resqcity-quezon-city-boundary-fill",
    );
    expect(QUEZON_CITY_BOUNDARY_LINE_LAYER_ID).toBe(
      "resqcity-quezon-city-boundary-line",
    );
  });
});
