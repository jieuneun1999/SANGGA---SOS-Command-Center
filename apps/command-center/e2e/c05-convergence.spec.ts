import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { C05_INVENTORY, installC05Fixture } from "./c05-fixture";
import { installC04Fixture } from "./c04-fixture";
import { installResQCityFixture } from "./fixtures";

const out = process.env.RESQCITY_C05_EVIDENCE_DIR;
async function capture(page: Page, name: string) {
  if (!out) return;
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}.png`) });
}

test("C05 historical baseline capture", async ({ page }) => {
  test.skip(process.env.RESQCITY_C05_BASELINE !== "1", "Historical baseline only");
  await installResQCityFixture(page);
  await page.goto("/resources");
  await expect(page.locator("#resources-title")).toBeVisible();
  await expect(page.getByRole("button", { name: /TEAM-E2E-01/ })).toBeVisible();
  await capture(page, "c05-before-1920x1080");
});

async function open(page: Page) {
  await page.goto("/resources");
  await expect(page.getByRole("tab", { name: /Response Teams/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("workspace-content")).toHaveAttribute("data-phase", "ready");
}
const inspector = (page: Page) => page.getByRole("complementary", { name: "Selected Asset" });

test("C05 three complete categories, responsive geometry and accessibility", async ({ page }) => {
  await installC05Fixture(page);
  const errors: string[] = [], writes: string[] = [];
  const accessibility: Array<{ name: string; width: number; violations: string[] }> = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => { if (request.url().includes("/api/") && !["GET", "OPTIONS"].includes(request.method())) writes.push(request.url()); });
  await open(page);
  for (const name of ["Response Teams", "Vehicles", "Equipment & Supplies"]) {
    await page.getByRole("tab", { name: new RegExp(name) }).click();
    await expect(inspector(page)).toHaveAttribute("data-asset-key", name === "Response Teams" ? "team:9100" : name === "Vehicles" ? "vehicle:9200" : "inventory:9400");
    for (const [width, height] of [[1920, 1080], [1680, 945], [1440, 900], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      await expect(page.getByRole("tab", { name: /Equipment & Supplies/ })).toBeInViewport();
      const panel = page.getByRole("tabpanel");
      const bounds = await panel.boundingBox();
      if (width >= 1440) {
        expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height);
        await expect(inspector(page).getByRole("heading", { name: "Selected Asset", exact: true })).toBeInViewport();
        const regions = await page.locator('[class*="register_"]').first().boundingBox();
        const side = await inspector(page).boundingBox();
        expect(regions!.width / side!.width).toBeGreaterThan(1.8);
        expect(regions!.width / side!.width).toBeLessThan(2.2);
      }
      await capture(page, `c05-${name === "Response Teams" ? "teams" : name === "Vehicles" ? "vehicles" : "inventory"}-${width}x${height}`);
      accessibility.push({ name, width, violations: (await new AxeBuilder({ page }).analyze()).violations.map(item => item.id) });
    }
  }
  if (out) await writeFile(path.join(out, "accessibility.json"), JSON.stringify(accessibility, null, 2));
  expect(accessibility.filter(item => item.violations.length)).toEqual([]);
  expect(writes).toEqual([]); expect(errors).toEqual([]);
});

test("C05 category-scoped filters, reset, row selection and keyboard tabs", async ({ page }) => {
  await installC05Fixture(page); await open(page);
  const second = page.getByRole("button", { name: /SIM-TEAM-02/ });
  await second.focus(); await page.keyboard.press("Enter");
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "team:9101");
  await expect(inspector(page)).toContainText("Not ready for assignment");
  await page.getByRole("tab", { name: /Vehicles/ }).click();
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "vehicle:9200");
  await page.getByRole("tab", { name: /Response Teams/ }).click();
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "team:9101");
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("UNAVAILABLE");
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "team:9104");
  await page.getByRole("searchbox").fill("does not exist");
  await expect(inspector(page).getByRole("heading", { name: "No asset selected" })).toBeVisible();
  await capture(page, "c05-no-matches");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "team:9101");
  const tab = page.getByRole("tab", { name: /Response Teams/ });
  await tab.focus(); await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Vehicles/ })).toBeFocused();
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "vehicle:9200");
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: /Equipment & Supplies/ })).toBeFocused();
  await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("WATER");
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "inventory:9402");
  await expect(inspector(page).getByRole("region", { name: "Recorded Stock" })).toContainText("31");
  await expect(inspector(page)).toContainText("LITER");
});

test("C05 authoritative quantities, classifications, statuses and associations", async ({ page }) => {
  await installC05Fixture(page, { inventory: [{ ...C05_INVENTORY[0], quantityOnHand: 40.12567, quantityReserved: 8.12345, availableQuantity: 29.00005 }, ...C05_INVENTORY.slice(1)] }); await open(page);
  await page.getByRole("tab", { name: /Vehicles/ }).click();
  for (const [status, id] of [["AVAILABLE", "9200"], ["ASSIGNED", "9201"], ["EN_ROUTE", "9202"], ["MAINTENANCE", "9203"], ["OUT_OF_SERVICE", "9204"], ["INSPECTION", "9205"]]) {
    await page.getByRole("combobox", { name: "Status", exact: true }).selectOption(status);
    await expect(inspector(page)).toHaveAttribute("data-asset-key", `vehicle:${id}`);
  }
  await expect(inspector(page)).toContainText("Team unavailable");
  await capture(page, "c05-missing-team");
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("OUT_OF_SERVICE");
  await expect(inspector(page)).toContainText("Team unassigned");
  await capture(page, "c05-team-unassigned");
  await page.getByRole("tab", { name: /Equipment & Supplies/ }).click();
  for (const value of ["40.12567", "8.12345", "29.00005"]) await expect(inspector(page).getByRole("region", { name: "Recorded Stock" })).toContainText(value);
  await page.getByRole("combobox", { name: "Category", exact: true }).selectOption("UNCLASSIFIED");
  await expect(inspector(page)).toContainText("Classification unavailable");
  await expect(inspector(page)).toContainText("Unit unavailable");
  await expect(inspector(page)).toContainText("Responder team");
  await capture(page, "c05-unclassified");
  await expect(page.getByRole("button", { name: /Assign|Reserve|Issue|Edit|Deploy|Add Stock/i })).toHaveCount(0);
});

test("C05 refresh preserves a valid selection and resolves removed records", async ({ page }) => {
  const fixture = await installC05Fixture(page); await open(page);
  await page.getByRole("button", { name: /SIM-TEAM-03/ }).click();
  fixture.data.teams[2].teamName = "Updated synthetic team"; fixture.refresh();
  await expect(inspector(page)).toContainText("Updated synthetic team");
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "team:9102");
  fixture.data.teams.splice(2, 1); fixture.refresh();
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "team:9100");
  fixture.data.teams.splice(0); fixture.refresh();
  await expect(inspector(page).getByRole("heading", { name: "No asset selected" })).toBeVisible();
});

for (const kind of ["team", "vehicle", "inventory"] as const) {
  test(`C05 empty ${kind} category`, async ({ page }) => {
    await installC05Fixture(page, { [kind === "team" ? "teams" : kind === "vehicle" ? "vehicles" : "inventory"]: [] }); await open(page);
    await page.getByRole("tab", { name: kind === "team" ? /Response Teams/ : kind === "vehicle" ? /Vehicles/ : /Equipment & Supplies/ }).click();
    await expect(inspector(page).getByRole("heading", { name: "No asset selected" })).toBeVisible();
    await capture(page, `c05-empty-${kind}`);
  });
}

test("C05 authenticated loading and failure recover without fabricated zero counts", async ({ page }) => {
  await installC05Fixture(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let failure = true;
  await page.route("**/api/assets/teams*", async route => {
    if (route.request().method() !== "GET") return route.fallback();
    await gate;
    if (failure) return route.fulfill({ status: 503, json: { message: "Synthetic outage" }, headers: { "access-control-allow-origin": route.request().headers().origin || "*" } });
    return route.fallback();
  });
  await page.goto("/resources");
  await expect(page.getByRole("heading", { name: "Loading resources" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "—" })).toHaveCount(4);
  await capture(page, "c05-loading"); release();
  await expect(page.getByRole("heading", { name: "Resource data unavailable" })).toBeVisible();
  await capture(page, "c05-error"); failure = false;
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(inspector(page)).toHaveAttribute("data-asset-key", "team:9100");
});

test("C05 signed-out access uses the existing SANGGA landing", async ({ page }) => {
  await installResQCityFixture(page, { operatorSession: null });
  await page.goto("/resources");
  await expect(page.getByRole("heading", { name: "Operator Sign In" })).toBeVisible();
  await expect(page.getByRole("tab", { name: /Response Teams/ })).toHaveCount(0);
  await capture(page, "c05-unauthenticated");
});

test("C05 uses the exact C04 shared materials", async ({ page }) => {
  await installC04Fixture(page);
  await page.goto("/dispatches");
  await expect(page.getByRole("heading", { name: "SIM-DSP-004", exact: true })).toBeVisible();
  const before = await page.locator("main").evaluate(el => ({ atmosphere: getComputedStyle(el).backgroundImage, panel: getComputedStyle(el).getPropertyValue("--dashboard-panel") }));
  await capture(page, "c04-material-reference");
  await page.getByRole("link", { name: "Resources", exact: true }).click();
  await expect(page.getByRole("tab", { name: /Response Teams/ })).toBeVisible();
  expect(await page.locator("main").evaluate(el => ({ atmosphere: getComputedStyle(el).backgroundImage, panel: getComputedStyle(el).getPropertyValue("--dashboard-panel") }))).toEqual(before);
});
