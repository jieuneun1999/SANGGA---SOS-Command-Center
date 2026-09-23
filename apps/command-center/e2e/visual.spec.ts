import { expect, test } from "@playwright/test";

import { installResQCityFixture } from "./fixtures";

function visualMasks(page: Parameters<typeof installResQCityFixture>[0]) {
  return [
    page.getByTestId("top-status-clock"),
    page.locator("canvas.maplibregl-canvas"),
    page.locator(".maplibregl-ctrl-attrib"),
  ];
}

test("Live Operations visual baseline", async ({ page }) => {
  await installResQCityFixture(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("live-operations-map")).toBeVisible();
  await expect(page.getByTestId("top-status-bar").getByRole("status")).toHaveAttribute(
    "aria-label",
    /Attention|Disconnected|Operational/,
  );
  await expect(page).toHaveScreenshot("live-operations.png", {
    animations: "disabled",
    mask: visualMasks(page),
  });
});
