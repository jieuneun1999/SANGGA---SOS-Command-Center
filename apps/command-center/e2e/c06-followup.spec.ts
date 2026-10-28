import { expect, test } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { installResQCityFixture } from "./fixtures";

test("public hospital references plot eleven selectable source-labeled pins without writes", async ({ page }, info) => {
  const filename = process.env.RESQCITY_C06_PUBLIC_SNAPSHOT;
  if (!filename) throw new Error("Supply the facility-only read receipt for this explicit verification");
  const data = JSON.parse((await readFile(filename, "utf8")).replace(/^\uFEFF/, ""));
  await installResQCityFixture(page);
  const writes: string[] = [];
  page.on("request", request => { if (request.url().includes(":3000/") && request.method() !== "GET" && request.method() !== "OPTIONS") writes.push(request.method()); });
  await page.route("**/api/operations/snapshot*", route => route.fulfill({ json: data,
    headers: { "access-control-allow-origin": route.request().headers().origin || "*" } }));
  await page.goto("/facilities");
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('button[data-facility-key^="hospital:"]')).toHaveCount(11);
  const inspector = page.getByRole("complementary", { name: "Selected Facility" });
  const hospital = data.hospitals.find((item: { code: string }) => item.code === "QC-HOSP-002");
  await page.locator(`[data-facility-row="hospital:${hospital.id}"]`).click();
  await expect(inspector).toContainText("Quezon City General Hospital");
  await expect(inspector.getByRole("link", { name: "OpenStreetMap via Mapcarta", exact: true })).toHaveAttribute("href", /mapcarta\.com/);
  await expect(inspector).toContainText("Campus point, not a verified entrance.");
  const selected = page.locator(`button[data-facility-key="hospital:${hospital.id}"]`);
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await expect(selected).toBeInViewport();
  const canvas = await page.locator("canvas.maplibregl-canvas").elementHandle();
  await page.getByRole("tab", { name: /Evacuation Centers/ }).click();
  await expect(page.locator('button[data-facility-key^="evacuation-center:"]')).toHaveCount(24);
  await expect(page.locator('button[data-facility-key^="hospital:"]')).toHaveCount(0);
  await page.getByRole("tab", { name: /Hospitals/ }).click();
  expect(await canvas!.evaluate(node => node.isConnected)).toBe(true);
  await page.locator(`[data-facility-row="hospital:${hospital.id}"]`).click();
  const out = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("followup");
  await mkdir(out, { recursive: true });
  const checks = [];
  for (const [width, height] of [[1920, 1080], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
    expect(await inspector.evaluate(node => node.scrollHeight <= node.clientHeight)).toBe(true);
    const violations = (await new AxeBuilder({ page }).analyze()).violations;
    expect(violations).toEqual([]);
    checks.push({ width, height, axeViolations: violations.length });
    await page.screenshot({ path: path.join(out, `mapped-hospitals-${width}.png`), animations: "disabled" });
  }
  expect(writes).toEqual([]);
  await writeFile(path.join(out, "hospital-browser-verification.json"), JSON.stringify({ publicFacilityRead: true, authentication: "isolated synthetic session", hospitalPins: 11, centerPins: 24, sourceLabel: true, mapPreserved: true, writes, checks }, null, 2));
});
