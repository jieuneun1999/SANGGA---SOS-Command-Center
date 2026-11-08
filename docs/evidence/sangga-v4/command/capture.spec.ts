// Captures C01-C07 and their state variants from the running Command Center with the
// repository's E2E fixtures. Every non-GET request is rejected by those fixtures.
// SANGGA_CAPTURE_DIR selects the output folder; the project name supplies the viewport.
import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { installResQCityFixture } from "../../../../apps/command-center/e2e/fixtures";
import { installC03Fixture } from "../../../../apps/command-center/e2e/c03-fixture";
import { installC04Fixture } from "../../../../apps/command-center/e2e/c04-fixture";
import { installC05Fixture } from "../../../../apps/command-center/e2e/c05-fixture";
import { installC06Fixture } from "../../../../apps/command-center/e2e/c06-fixture";
import { installC07Fixture } from "../../../../apps/command-center/e2e/c07-fixture";

const out = process.env.SANGGA_CAPTURE_DIR ?? "tmp/v4-evidence/command";

async function settle(page: Page, map = false) {
  await expect(page.getByRole("navigation", { name: /workspace/i })).toBeVisible();
  if (map) await expect(page.locator("[data-map-loading-state]").first()).toHaveAttribute("data-map-loading-state", "ready", { timeout: 60_000 }).catch(() => undefined);
  await page.waitForTimeout(map ? 2500 : 900);
}

async function shot(page: Page, name: string) {
  const size = page.viewportSize()!;
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}-${size.width}x${size.height}.png`) });
}

async function tab(page: Page, name: string | RegExp) {
  await page.getByRole("tab", { name, exact: typeof name === "string" }).first().click();
  await page.waitForTimeout(700);
}

test("C01 Live Operations and Operations Drawer", async ({ page }) => {
  await installResQCityFixture(page);
  await page.goto("/");
  await settle(page, true);
  await shot(page, "c01-live-operations");
  const open = page.getByRole("button", { name: "OPEN OPERATIONS", exact: true }).first();
  if (await open.isVisible().catch(() => false)) {
    await open.click();
    await expect(page.getByRole("dialog", { name: "Operations" })).toBeVisible();
    await page.waitForTimeout(700);
    await shot(page, "c01-operations-drawer");
  }
});

test("C02 Overview", async ({ page }) => {
  await installResQCityFixture(page);
  await page.goto("/overview");
  await settle(page);
  await shot(page, "c02-overview");
});

test("C03 Incidents tabs", async ({ page }) => {
  await installC03Fixture(page);
  await page.goto("/incidents");
  await settle(page, true);
  await shot(page, "c03-incidents-overview");
  for (const name of ["Timeline", "Units"]) {
    await tab(page, name);
    await shot(page, `c03-incidents-${name.toLowerCase()}`);
  }
});

test("C04 Dispatches", async ({ page }) => {
  await installC04Fixture(page);
  await page.goto("/dispatches");
  await settle(page);
  await shot(page, "c04-dispatches-approved");
});

test("C05 Resources tabs", async ({ page }) => {
  await installC05Fixture(page);
  await page.goto("/resources");
  await settle(page);
  await shot(page, "c05-resources-teams");
  await tab(page, /Vehicles/);
  await shot(page, "c05-resources-vehicles");
  await tab(page, /Equipment & Supplies/);
  await shot(page, "c05-resources-equipment");
});

test("C06 Facilities tabs", async ({ page }) => {
  await installC06Fixture(page);
  await page.goto("/facilities");
  await settle(page, true);
  await shot(page, "c06-facilities-hospitals");
  await tab(page, /Evacuation Centers/);
  await page.waitForTimeout(1500);
  await shot(page, "c06-facilities-evacuation");
});

test("C07 History scopes", async ({ page }) => {
  await installC07Fixture(page);
  await page.goto("/history");
  await settle(page);
  await shot(page, "c07-history-event");
  for (const [name, slug] of [["Incident Archive", "incident-archive"], ["Dispatch History", "dispatch"], ["Operator Audit", "audit"]]) {
    await tab(page, name);
    await shot(page, `c07-history-${slug}`);
  }
});
