import { expect, test } from "@playwright/test";

import { installResQCityFixture } from "./fixtures";

const ROUTES = [
  {
    path: "/",
    heading: "LIVE OPERATIONS",
    headingSelector: "#queue-heading",
    regionSelector: 'section[aria-label="Live operations"]',
  },
  {
    path: "/overview",
    heading: "Citywide Situation Overview",
    headingSelector: "#overview-title",
    regionSelector: 'section[aria-labelledby="overview-title"]',
  },
  {
    path: "/incidents",
    heading: "Incidents",
    headingSelector: "#incidents-title",
    regionSelector: 'section[aria-labelledby="incidents-title"]',
  },
  {
    path: "/dispatches",
    heading: "Dispatches",
    headingSelector: "#dispatches-title",
    regionSelector: 'section[aria-labelledby="dispatches-title"]',
  },
  {
    path: "/resources",
    heading: "Resources",
    headingSelector: "#resources-title",
    regionSelector: 'section[aria-labelledby="resources-title"]',
  },
  {
    path: "/facilities",
    heading: "Facilities",
    headingSelector: "#facilities-title",
    regionSelector: 'section[aria-labelledby="facilities-title"]',
  },
  {
    path: "/history",
    heading: "History",
    headingSelector: "#history-title",
    regionSelector: 'section[aria-labelledby="history-title"]',
  },
] as const;

async function openRoute(page: Parameters<typeof installResQCityFixture>[0], route: (typeof ROUTES)[number]) {
  await page.goto(route.path, { waitUntil: "domcontentloaded" });
  await expect(page.locator(route.headingSelector)).toHaveText(route.heading);
  await expect(page.locator(route.regionSelector)).toBeVisible();
}

async function assertNoDocumentOverflow(page: Parameters<typeof installResQCityFixture>[0]) {
  await expect.poll(
    () => page.evaluate(() =>
      document.documentElement.scrollWidth <= document.documentElement.clientWidth &&
      document.body.scrollWidth <= document.documentElement.clientWidth,
    ),
    { message: "The document must not introduce horizontal overflow." },
  ).toBe(true);
}

test.describe("command-center route smoke", () => {
  for (const route of ROUTES) {
    test(`${route.path} exposes its primary heading and region without overflow`, async ({ page }) => {
      await installResQCityFixture(page);
      await openRoute(page, route);
      await assertNoDocumentOverflow(page);
    });
  }
});

test.describe("Live Operations desktop acceptance", () => {
  for (const viewportWidth of [1680, 1920, 1366]) {
    test(`preserves the strict desktop geometry at ${viewportWidth}px`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== `live-operations-${viewportWidth}`);
      await installResQCityFixture(page);
      await openRoute(page, ROUTES[0]);

      const metrics = await page.evaluate(() => {
        const rect = (testId: string) => {
          const element = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
          if (!element) return null;
          const box = element.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, height: box.height, width: box.width };
        };
        const workspace = rect("live-operations-workspace");
        const map = rect("live-operations-map");
        const queue = rect("live-operations-queue");
        const inspector = rect("live-operations-inspector");
        const chrome = rect("top-status-bar");
        const workspaceWidth = workspace?.width ?? 0;
        return {
          viewport: { width: window.innerWidth, height: window.innerHeight },
          queueWidth: queue?.width ?? 0,
          inspectorWidth: inspector?.width ?? 0,
          topChromeHeight: chrome?.height ?? 0,
          mapWidth: map?.width ?? 0,
          workspaceWidth,
          mapRatio: workspaceWidth > 0 ? (map?.width ?? 0) / workspaceWidth : 0,
          mapCoveredByInspector: Boolean(map && inspector && map.right > inspector.left + 1),
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
        };
      });

      expect(metrics.queueWidth, JSON.stringify(metrics)).toBeGreaterThanOrEqual(248);
      // SANGGA Command V4 table: queue 340 and inspector 380 at content widths of 1600 px or more.
      expect(metrics.queueWidth, JSON.stringify(metrics)).toBeLessThanOrEqual(340);
      expect(metrics.inspectorWidth, JSON.stringify(metrics)).toBeLessThanOrEqual(380);
      expect(metrics.topChromeHeight, JSON.stringify(metrics)).toBeLessThanOrEqual(64);
      expect(metrics.mapCoveredByInspector, JSON.stringify(metrics)).toBe(false);
      expect(metrics.mapRatio, JSON.stringify(metrics)).toBeGreaterThanOrEqual(0.52);
      expect(metrics.documentWidth, JSON.stringify(metrics)).toBeLessThanOrEqual(metrics.viewport.width);
      expect(metrics.bodyWidth, JSON.stringify(metrics)).toBeLessThanOrEqual(metrics.viewport.width);

      const operationsButton = page.getByRole("button", { name: "OPEN OPERATIONS" });
      await expect(operationsButton).toBeVisible();
      await operationsButton.click();
      await expect(page.getByRole("dialog", { name: "Operations" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Operations" })).toBeHidden();
    });
  }
});

test("390px keeps map first, sheet bounded, touch-safe, and focus-safe", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "live-operations-390");
  await installResQCityFixture(page);
  await openRoute(page, ROUTES[0]);

  const mapPanel = page.getByTestId("live-operations-map");
  const queuePanel = page.getByTestId("live-operations-queue");
  await expect(mapPanel).toBeVisible();
  await expect(queuePanel).toBeHidden();
  const mapFirst = await page.evaluate(() => {
    const map = document.querySelector<HTMLElement>('[data-testid="live-operations-map"]');
    const trigger = document.querySelector<HTMLElement>("#mobile-alerts-trigger");
    return Boolean(map && trigger && map.getBoundingClientRect().top >= trigger.getBoundingClientRect().bottom);
  });
  expect(mapFirst).toBe(true);
  await assertNoDocumentOverflow(page);

  const sheet = page.locator('[role="dialog"][aria-labelledby="mobile-incident-sheet-title"]');
  await expect(sheet).toBeVisible();
  const collapsedHeight = await sheet.evaluate((element) => element.getBoundingClientRect().height);
  expect(collapsedHeight).toBeGreaterThanOrEqual(84);
  expect(collapsedHeight).toBeLessThanOrEqual(108);

  const touchTargetSizes = await page.locator(
    '#mobile-alerts-trigger, [role="dialog"][aria-labelledby="mobile-incident-sheet-title"] button',
  ).evaluateAll(
    (elements) => elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { width: box.width, height: box.height };
    }),
  );
  expect(touchTargetSizes.length).toBeGreaterThan(0);
  for (const size of touchTargetSizes) {
    expect(size.width).toBeGreaterThanOrEqual(44);
    expect(size.height).toBeGreaterThanOrEqual(44);
  }

  const sheetButtons = sheet.locator("button:not([disabled])");
  const firstSheetButton = sheetButtons.first();
  const lastSheetButton = sheetButtons.last();
  await lastSheetButton.focus();
  await page.keyboard.press("Tab");
  await expect(firstSheetButton).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(page.locator("#mobile-alerts-trigger")).toBeFocused();

  await page.locator("#mobile-alerts-trigger").click();
  const alertsSheet = page.locator('[role="dialog"][aria-labelledby="mobile-alerts-sheet-title"]');
  await expect(alertsSheet).toBeVisible();
  await alertsSheet.locator("ul button").first().click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Expand incident" }).click();
  await expect(sheet.getByRole("button", { name: "Collapse incident" })).toBeVisible();
  const expandedHeight = await sheet.evaluate((element) => element.getBoundingClientRect().height);
  expect(expandedHeight).toBeLessThanOrEqual((await page.evaluate(() => window.innerHeight)) * 0.72 + 1);

  await sheet.getByRole("button", { name: "OPEN OPERATIONS" }).click();
  const drawer = page.getByRole("dialog", { name: "Operations" });
  await expect(drawer).toBeVisible();
  const drawerFocusable = drawer.locator(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  const firstDrawerFocusable = drawerFocusable.first();
  const lastDrawerFocusable = drawerFocusable.last();
  await lastDrawerFocusable.focus();
  await page.keyboard.press("Tab");
  await expect(firstDrawerFocusable).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});

test("Facilities tabs move with arrow keys and expose truthful facility data", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "live-operations-1680");
  await installResQCityFixture(page);
  await openRoute(page, ROUTES[5]);

  const hospitalsTab = page.getByRole("tab", { name: /Hospitals/ });
  const evacuationTab = page.getByRole("tab", { name: /Evacuation Centers/ });
  await expect(hospitalsTab).toHaveAttribute("aria-selected", "true");
  await hospitalsTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(evacuationTab).toBeFocused();
  await expect(evacuationTab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Pansol Covered Court")).toBeVisible();
  await expect(page.getByText(/marked synthetic/i).first()).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(hospitalsTab).toBeFocused();
  await expect(hospitalsTab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Quezon City General Hospital")).toBeVisible();
});

test("History auto-selects the incident archive source and filters audit rows", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "live-operations-1680");
  await installResQCityFixture(page);
  await openRoute(page, ROUTES[6]);

  const incidentArchive = page.getByRole("tab", { name: "Incident Archive" });
  await incidentArchive.click();
  await expect(incidentArchive).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: /INC-E2E-5002/ })).toBeVisible();

  const auditTab = page.getByRole("tab", { name: "Operator Audit" });
  await auditTab.click();
  await expect(auditTab).toHaveAttribute("aria-selected", "true");
  const historyRecords = page.getByRole("list", { name: "History records" });
  await expect(historyRecords).toBeVisible();
  await expect(historyRecords.getByRole("listitem")).toHaveCount(1);
  await expect(historyRecords).toContainText("AUDIT_RECORDED");
  await expect(historyRecords).not.toContainText("STATUS_CHANGE");
  await expect(page.getByRole("list", { name: "Returned record timeline" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("list", { name: "Returned record timeline" })).toContainText(/Audit Recorded/i);
  await expect(page.getByRole("list", { name: "Returned record timeline" })).not.toContainText(/Status Change/i);
});
