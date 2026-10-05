import { expect, test } from "@playwright/test";

import { installResQCityFixture } from "./fixtures";

const ROUTES = [
  { name: "overview", path: "/overview", heading: "#overview-title" },
  { name: "incidents", path: "/incidents", heading: "#incidents-title" },
  { name: "dispatches", path: "/dispatches", heading: "#dispatches-title" },
  { name: "resources", path: "/resources", heading: "#resources-title" },
  { name: "facilities", path: "/facilities", heading: "#facilities-title" },
  { name: "history", path: "/history", heading: "#history-title" },
] as const;

function visualMasks(
  page: Parameters<typeof installResQCityFixture>[0],
  routeName: (typeof ROUTES)[number]["name"],
) {
  return [
    page.getByTestId("top-status-clock"),
    routeName === "incidents"
      ? page
          .getByRole("figure", { name: "Incident map preview" })
          .locator(".maplibregl-map")
      : page.locator("canvas.maplibregl-canvas"),
    page.locator(".maplibregl-ctrl-attrib"),
  ];
}

for (const route of ROUTES) {
  test(`${route.name} workspace visual baseline`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "live-operations-1680");
    await installResQCityFixture(page);
    await page.goto(route.path, { waitUntil: "domcontentloaded" });
    await expect(page.locator(route.heading)).toBeVisible();
    if (route.name === "incidents") {
      await expect(
        page.getByRole("figure", { name: "Incident map preview" }).locator(".maplibregl-map"),
      ).toBeVisible();
    }
    await expect(page.getByTestId("top-status-bar").getByRole("status")).toHaveAttribute(
      "aria-label",
      "Attention: Realtime issue",
    );
    await expect(page).toHaveScreenshot(`${route.name}.png`, {
      animations: "disabled",
      mask: visualMasks(page, route.name),
    });
  });
}
