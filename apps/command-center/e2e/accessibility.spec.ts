import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { installResQCityFixture } from "./fixtures";

const ROUTES = [
  { path: "/", heading: "#queue-heading" },
  { path: "/overview", heading: "#overview-title" },
  { path: "/incidents", heading: "#incidents-title" },
  { path: "/dispatches", heading: "#dispatches-title" },
  { path: "/resources", heading: "#resources-title" },
  { path: "/facilities", heading: "#facilities-title" },
  { path: "/history", heading: "#history-title" },
] as const;

test.describe("command-center accessibility gate", () => {
  for (const route of ROUTES) {
    test(`${route.path} has no serious or critical axe violations`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "live-operations-1680");
      await installResQCityFixture(page);
      await page.goto(route.path, { waitUntil: "domcontentloaded" });
      await expect(page.locator(route.heading)).toBeVisible();

      // MapLibre owns the generated canvas, attribution controls, and the
      // hidden duplicate map container used by its responsive surface. Keep
      // shell/workspace content in the audit; this exclusion is only for that
      // documented MapLibre-internal focus boundary.
      const results = await new AxeBuilder({ page })
        .exclude("canvas.maplibregl-canvas")
        .exclude(".maplibregl-ctrl-attrib")
        .exclude('.maplibregl-map[aria-hidden="true"]')
        .analyze();
      const severeViolations = results.violations.filter(
        (violation) => violation.impact === "critical" || violation.impact === "serious",
      );

      expect(
        severeViolations,
        severeViolations
          .map((violation) => `${violation.id}: ${violation.help} (${violation.nodes.length} nodes)`)
          .join("\n"),
      ).toEqual([]);
    });
  }

  test("mobile workspace rail links keep their accessible names", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "live-operations-390");
    await installResQCityFixture(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/incidents", { waitUntil: "domcontentloaded" });

    const rail = page.getByRole("navigation", { name: "Operator workspaces" });
    const workspaceNames = [
      "Live Operations",
      "Overview",
      "Incidents",
      "Dispatches",
      "Resources",
      "Facilities",
      "History",
    ];

    await expect(rail.getByRole("link")).toHaveCount(workspaceNames.length);
    for (const workspaceName of workspaceNames) {
      await expect(rail.getByRole("link", { name: workspaceName, exact: true })).toBeVisible();
    }
  });
});
