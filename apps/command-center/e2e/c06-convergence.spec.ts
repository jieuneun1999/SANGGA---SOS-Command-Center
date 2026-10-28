import { expect, test, type Page } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { installResQCityFixture } from "./fixtures";
import { C06_HOSPITALS, C06_CENTERS, installC06Fixture } from "./c06-fixture";
import { createOperationsState } from "../lib/operations-state";
import { hasFacilityCoordinates } from "../lib/facility-symbols";

const out = process.env.RESQCITY_C06_EVIDENCE_DIR;
async function capture(page: Page, name: string) {
  if (!out) return;
  await mkdir(out, { recursive: true });
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await page.screenshot({ path: path.join(out, `${name}.png`), animations: "disabled" });
}

test("C06 historical baseline", async ({ page }) => {
  test.skip(process.env.RESQCITY_C06_BASELINE !== "1", "Historical capture only");
  await installResQCityFixture(page);
  await page.goto("/facilities");
  await expect(page.getByRole("tab", { name: /Hospitals/ })).toBeVisible();
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  await capture(page, "c06-before-hospitals");
  await page.getByRole("tab", { name: /Evacuation Centers/ }).click();
  await capture(page, "c06-before-evacuation-centers");
  await page.goto("/");
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  await capture(page, "c01-before-facilities");
});

const inspector = (page: Page) => page.getByRole("complementary", { name: "Selected Facility" });
const marker = (page: Page, key: string) => page.locator(`button[data-facility-key="${key}"]`);
async function open(page: Page) {
  await page.goto("/facilities");
  await expect(inspector(page)).toHaveAttribute("data-facility-key", "hospital:9608");
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
}

test("C06 two categories fit the reference composition and remain accessible at four sizes", async ({ page }) => {
  await installC06Fixture(page);
  const errors: string[] = [], writes: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => { if (request.url().includes("/api/") && !["GET", "OPTIONS"].includes(request.method())) writes.push(request.url()); });
  await open(page);
  const accessibility: Array<{ category: string; width: number; violations: string[] }> = [];
  // Exercise the reference hospital instead of the alphabetically first fixture row.
  await page.locator('[data-facility-row="hospital:9600"]').click();
  for (const category of ["Hospitals", "Evacuation Centers"]) {
    await page.getByRole("tab", { name: new RegExp(category) }).click();
    if (category === "Hospitals") await page.locator('[data-facility-row="hospital:9600"]').click();
    for (const [width, height] of [[1920, 1080], [1680, 945], [1440, 900], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      const map = await page.getByRole("figure").boundingBox();
      if (width >= 1440) {
        expect(map!.width / (width - 64)).toBeGreaterThan(.46);
        expect(map!.width / (width - 64)).toBeLessThan(.52);
        expect(map!.y + map!.height).toBeLessThanOrEqual(height);
        expect(await inspector(page).evaluate(node => node.scrollHeight <= node.clientHeight)).toBe(true);
      }
      await expect(page.locator('[data-facility-row][aria-pressed="true"]')).toBeInViewport();
      await expect(page.getByRole("figure").locator("figcaption")).toContainText("Quezon City facility map");
      await expect(page.getByRole("figure").locator("figcaption")).toBeVisible();
      await capture(page, `c06-${category === "Hospitals" ? "hospitals" : "evacuation-centers"}-${width}x${height}`);
      const violations = (await new AxeBuilder({ page }).analyze()).violations.map(item => item.id);
      accessibility.push({ category, width, violations });
      expect(violations).toEqual([]);
    }
    await page.setViewportSize({ width: 1920, height: 1080 });
  }
  if (out) await writeFile(path.join(out, "accessibility.json"), JSON.stringify(accessibility, null, 2));
  expect(errors).toEqual([]); expect(writes).toEqual([]);
});

test("C06 list and keyboard marker selection share identity without recreating the map", async ({ page }) => {
  await installC06Fixture(page); await open(page);
  const canvas = await page.locator("canvas.maplibregl-canvas").elementHandle();
  const originalMarker = await marker(page, "hospital:9600").elementHandle();
  await page.locator('[data-facility-row="hospital:9600"]').click();
  await expect(marker(page, "hospital:9600")).toHaveAttribute("aria-pressed", "true");
  await expect(inspector(page)).toContainText("Quezon City General Hospital");
  await marker(page, "hospital:9601").focus(); await page.keyboard.press("Enter");
  await expect(page.locator('[data-facility-row="hospital:9601"]')).toHaveAttribute("aria-pressed", "true");
  await expect(inspector(page)).toHaveAttribute("data-facility-key", "hospital:9601");
  expect(await originalMarker!.evaluate(node => node.isConnected)).toBe(true);
  await expect(page.locator('[data-camera-latitude]')).toHaveAttribute("data-camera-latitude", "14.658000");
  const paths = await marker(page, "hospital:9601").locator("path").evaluateAll(nodes => nodes.map(node => node.getAttribute("d")));
  expect(await inspector(page).locator('[data-facility-symbol="hospital"] path').evaluateAll(nodes => nodes.map(node => node.getAttribute("d")))).toEqual(paths);
  expect(await page.getByLabel("Facility map legend").locator('[data-facility-symbol="hospital"] path').evaluateAll(nodes => nodes.map(node => node.getAttribute("d")))).toEqual(paths);
  await page.getByRole("tab", { name: /Hospitals/ }).focus(); await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Evacuation Centers/ })).toBeFocused();
  await expect(page.locator('button[data-facility-key^="hospital:"]')).toHaveCount(0);
  await marker(page, "evacuation-center:9701").focus(); await page.keyboard.press("Space");
  await expect(inspector(page)).toHaveAttribute("data-facility-key", "evacuation-center:9701");
  await expect(inspector(page)).toContainText("SYNTHETIC OPERATIONAL VALUES");
  expect(await canvas!.evaluate(node => node.isConnected)).toBe(true);
  expect(await marker(page, "evacuation-center:9701").evaluate(node => getComputedStyle(node).animationName)).toBe("none");
  await expect(page.getByRole("button", { name: /SOS|incident/i })).toHaveCount(0);
  await capture(page, "c06-map-selected-evacuation-center");
  const legend = page.getByLabel("Facility map legend");
  await legend.locator("summary").click(); await expect(legend).not.toHaveAttribute("open", "");
  await legend.locator("summary").click(); await expect(legend).toHaveAttribute("open", "");
});

test("C06 search reconciles the list, marker and inspector with truthful missing geometry", async ({ page }) => {
  await installC06Fixture(page, { hospitals: [{ ...C06_HOSPITALS[0], coordinates: { latitude: null, longitude: null }, address: null, contactText: null, status: null, isActive: null }, { ...C06_HOSPITALS[1], coordinates: { latitude: 95, longitude: 121 } }, ...C06_HOSPITALS.slice(2)] });
  await open(page);
  await page.getByRole("searchbox").fill("SIM-HOS-QC-001");
  await expect(inspector(page)).toHaveAttribute("data-facility-key", "hospital:9600");
  await expect(inspector(page)).toContainText("Location unavailable");
  await expect(inspector(page)).toContainText("Contact unavailable");
  await expect(inspector(page)).toContainText("Status unavailable");
  await expect(page.locator("button[data-facility-key]")).toHaveCount(0);
  await capture(page, "c06-missing-coordinates");
  await page.getByRole("searchbox").fill("no such facility");
  await expect(page.getByRole("heading", { name: "No matching facilities" })).toBeVisible();
  await expect(inspector(page).getByRole("heading", { name: "No facility selected" })).toBeVisible();
  await capture(page, "c06-no-matches");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.locator("button[data-facility-key]")).toHaveCount(9);
  await page.getByRole("tab", { name: /Evacuation Centers/ }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("");
});

test("C06 refresh preserves valid selection and reconciles removed category records", async ({ page }) => {
  const fixture = await installC06Fixture(page); await open(page);
  await page.locator('[data-facility-row="hospital:9600"]').click();
  fixture.data.hospitals[0].name = "Updated synthetic hospital"; fixture.refresh();
  await expect(inspector(page)).toContainText("Updated synthetic hospital");
  await expect(marker(page, "hospital:9600")).toHaveAttribute("aria-pressed", "true");
  fixture.data.hospitals.splice(0, 1); fixture.refresh();
  await expect(inspector(page)).toHaveAttribute("data-facility-key", "hospital:9608");
  await expect(marker(page, "hospital:9600")).toHaveCount(0);
});

test("C06 authoritative capacity includes zeros, unavailable and synthetic values", async ({ page }) => {
  await installC06Fixture(page, { evacuationCenters: [{ ...C06_CENTERS[0], capacity: 10, occupied: 12, available: 0 }, { ...C06_CENTERS[1], capacity: null, occupied: null, available: null, operationalValuesSynthetic: "FALSE" }] }); await open(page);
  await page.getByRole("tab", { name: /Evacuation Centers/ }).click();
  const capacity = inspector(page).getByRole("region", { name: "Recorded capacity" });
  await expect(capacity.getByRole("definition")).toHaveText(["10", "12", "0"]);
  await capture(page, "c06-zero-availability-synthetic");
  await page.locator('[data-facility-row="evacuation-center:9701"]').click();
  await expect(capacity.getByRole("definition")).toHaveText(["Unavailable", "Unavailable", "Unavailable"]);
  await expect(capacity).not.toContainText("SYNTHETIC");
  await capture(page, "c06-unavailable-capacity");
});

test("C06 empty categories and snapshot loading/failure recover honestly", async ({ page }) => {
  await installC06Fixture(page, { hospitals: [], evacuationCenters: [] });
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }); let failure = true;
  await page.route("**/api/operations/snapshot*", async route => {
    await gate;
    if (failure) return route.fulfill({ status: 503, json: { message: "Synthetic outage" }, headers: { "access-control-allow-origin": route.request().headers().origin || "*" } });
    return route.fallback();
  });
  await page.goto("/facilities");
  await expect(page.getByRole("heading", { name: "Loading facilities" })).toBeVisible();
  await capture(page, "c06-loading"); release();
  await expect(page.getByRole("heading", { name: "Facility data unavailable" })).toBeVisible();
  await capture(page, "c06-error"); failure = false;
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No hospitals", exact: true })).toBeVisible();
  await capture(page, "c06-empty-hospitals");
  await page.getByRole("tab", { name: /Evacuation Centers/ }).click();
  await expect(page.getByRole("heading", { name: "No evacuation centers", exact: true })).toBeVisible();
  await capture(page, "c06-empty-evacuation-centers");
});

test("C01 optional facility overlays use the same passive symbols without changing SOS selection", async ({ page }) => {
  await installResQCityFixture(page); await page.goto("/");
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  const report = page.locator('button[aria-current="true"]').first();
  const selectedName = await report.getAttribute("aria-label");
  for (const name of ["Hospitals", "Evacuation sites"]) await page.getByRole("checkbox", { name, exact: true }).uncheck();
  await expect(page.locator('[data-facility-key]')).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Hospitals", exact: true }).check();
  await expect(page.locator('[role="img"][data-facility-key^="hospital:"]')).toHaveCount(2);
  await expect(page.locator('button[data-facility-key]')).toHaveCount(0);
  await capture(page, "c01-hospital-reference-overlay");
  await page.getByRole("checkbox", { name: "Hospitals", exact: true }).uncheck();
  await page.getByRole("checkbox", { name: "Evacuation sites", exact: true }).check();
  await expect(page.locator('[role="img"][data-facility-key^="evacuation-center:"]')).toHaveCount(2);
  await capture(page, "c01-evacuation-reference-overlay");
  await page.getByRole("checkbox", { name: "Hospitals", exact: true }).check();
  await expect(page.locator('[data-facility-key]')).toHaveCount(4);
  await expect(report).toHaveAttribute("aria-label", selectedName!);
  await expect(page.getByRole("complementary", { name: /selected report/i })).toBeVisible();
  await capture(page, "c01-both-facility-overlays");
});


test("C06 unavailable basemap leaves actual facility records usable", async ({ page }) => {
  await installC06Fixture(page);
  await page.route("https://tiles.openfreemap.org/planet*", route => route.abort());
  await page.goto("/facilities");
  await expect(page.getByText("Map unavailable", { exact: true })).toBeVisible();
  await expect(inspector(page)).toContainText("District Nine Hospital");
  await page.locator('[data-facility-row="hospital:9600"]').click();
  await expect(inspector(page)).toContainText("Quezon City General Hospital");
  await capture(page, "c06-map-unavailable");
});

test("C06 reviewed public facility snapshot preserves actual coordinates and limitations", async ({ page }) => {
  const filename = process.env.RESQCITY_C06_PUBLIC_SNAPSHOT;
  test.skip(!filename, "Requires the explicitly captured read-only local public facility snapshot");
  if (!filename) return;
  const raw: unknown = JSON.parse((await readFile(filename, "utf8")).replace(/^\uFEFF/, ""));
  if (!raw || typeof raw !== "object" || !("hospitals" in raw) || !("evacuationCenters" in raw)) throw new Error("Invalid public facility snapshot receipt");
  const data = createOperationsState({ hospitals: raw.hospitals, evacuationCenters: raw.evacuationCenters });
  await installC06Fixture(page, { hospitals: data.hospitals, evacuationCenters: data.evacuationCenters });
  await page.goto("/facilities");
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  const hospital = data.hospitals.find(item => item.name?.includes("Quezon City General")) ?? data.hospitals[0];
  if (!hospital) throw new Error("No public hospital records in captured snapshot");
  await page.locator(`[data-facility-row="hospital:${hospital.id}"]`).click();
  await expect(inspector(page)).toContainText(hospital.name || hospital.code || "Name unavailable");
  await expect(page.locator(`[data-facility-row="hospital:${hospital.id}"]`)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(`[data-facility-row="hospital:${hospital.id}"]`)).toBeInViewport();
  await expect(page.locator("button[data-facility-key]")).toHaveCount(data.hospitals.filter(item => hasFacilityCoordinates(item.coordinates)).length);
  if (!hasFacilityCoordinates(hospital.coordinates)) await expect(inspector(page)).toContainText("No marker is plotted for this record.");
  await capture(page, "c06-public-hospitals-no-coordinates");
  await page.getByRole("tab", { name: /Evacuation Centers/ }).click();
  await expect(page.locator("button[data-facility-key]")).toHaveCount(data.evacuationCenters.filter(item => hasFacilityCoordinates(item.coordinates)).length);
  const center = data.evacuationCenters.find(item => item.name && !item.name.includes("\uFFFD") && hasFacilityCoordinates(item.coordinates));
  if (!center) throw new Error("No readable mapped public evacuation center in captured snapshot");
  await page.locator(`[data-facility-row="evacuation-center:${center.id}"]`).click();
  await expect(inspector(page)).toContainText(center.name || center.code || "Name unavailable");
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  await capture(page, "c06-public-evacuation-centers");
});
