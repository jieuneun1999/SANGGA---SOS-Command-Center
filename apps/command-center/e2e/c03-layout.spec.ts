import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { C03_INCIDENTS, c03Detail, installC03Fixture } from "./c03-fixture";

const out = process.env.RESQCITY_C03_LAYOUT_EVIDENCE_DIR;
async function capture(page: Page, name: string) {
  if (!out) return;
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}.png`) });
}

test("C03 normal desktop overview fits the available height with aligned panels and footer", async ({ page }) => {
  await installC03Fixture(page);
  await page.goto("/incidents", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeEnabled();
  await expect(page.locator('[data-map-loading-state]')).toHaveAttribute("data-map-loading-state", "ready", { timeout: 45_000 });
  for (const [width, height] of [[1920, 930], [1680, 900], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    const body = page.locator('[class*="detailScroll"]');
    await capture(page, `overview-${width}x${height}`);
    const measured = await body.evaluate(el => ({ content: el.scrollHeight, available: el.clientHeight }));
    if (out) await writeFile(path.join(out, `fit-${width}.json`), JSON.stringify(measured));
    expect.soft(measured.content, JSON.stringify({ width, height, ...measured })).toBeLessThanOrEqual(measured.available + 1);
    const lifecycle = await page.getByRole("region", { name: "Incident Lifecycle", exact: true }).boundingBox();
    const reports = await page.getByRole("region", { name: "Linked SOS Reports (2)", exact: true }).boundingBox();
    expect(Math.abs(lifecycle!.y - reports!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(lifecycle!.y + lifecycle!.height - reports!.y - reports!.height)).toBeLessThanOrEqual(1);
    await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeInViewport();
    await expect(page.getByRole("button", { name: "Set Priority", exact: true })).toBeInViewport();
  }
});

test("C03 register badge columns stay fixed across different priority and status lengths", async ({ page }) => {
  await installC03Fixture(page);
  const incidents = C03_INCIDENTS.map((item, index) => index === 0 ? { ...item, priorityCode: "CRITICAL" } : item);
  await page.route("**/api/incidents", route => route.request().method() === "GET" ? route.fulfill({ json: incidents, headers: { "access-control-allow-origin": "*" } }) : route.fallback());
  await page.route("**/api/incidents/5014", route => route.request().method() === "GET" ? route.fulfill({ json: c03Detail(incidents[0]), headers: { "access-control-allow-origin": "*" } }) : route.fallback());
  await page.goto("/incidents", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeEnabled();
  const positions = await page.getByRole("list", { name: "Incidents matching filters" }).getByRole("button").evaluateAll(rows => rows.map(row => {
    const badges = row.querySelectorAll<HTMLElement>('[data-kind]');
    return [...badges].map(badge => ({ x: badge.getBoundingClientRect().x, width: badge.getBoundingClientRect().width }));
  }));
  for (const row of positions) expect(row).toEqual(positions[0]);
  expect(await page.getByRole("list", { name: "Incidents matching filters" }).locator('[data-kind]').evaluateAll(badges => badges.every(badge => badge.scrollWidth <= badge.clientWidth))).toBe(true);
});

test("C03 keeps one-report panels aligned and full long content accessible without moving the footer", async ({ page }) => {
  await installC03Fixture(page);
  const longSummary = "Synthetic extended incident context. ".repeat(60);
  await page.route("**/api/incidents/5014", route => route.request().method() === "GET" ? route.fulfill({ json: { ...c03Detail(C03_INCIDENTS[0]), linkedReportCount: 1, linkedReports: c03Detail(C03_INCIDENTS[0]).linkedReports.slice(0, 1), summary: longSummary }, headers: { "access-control-allow-origin": "*" } }) : route.fallback());
  await page.setViewportSize({ width: 1920, height: 930 });
  await page.goto("/incidents", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeEnabled();
  const button = page.getByRole("button", { name: "Update Status", exact: true });
  const footer = await button.boundingBox();
  await capture(page, "long-summary-one-report");
  await expect(page.getByRole("region", { name: "Incident Summary", exact: true })).toContainText(longSummary.trim());
  const summary = page.getByRole("region", { name: "Incident summary text", exact: true });
  await summary.focus();
  await page.keyboard.press("End");
  await expect.poll(() => summary.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  const body = page.locator('[class*="detailScroll"]');
  const fit = await body.evaluate(el => ({ content: el.scrollHeight, available: el.clientHeight }));
  expect(fit.content).toBeLessThanOrEqual(fit.available + 1);
  const lifecycle = await page.getByRole("region", { name: "Incident Lifecycle", exact: true }).boundingBox();
  const reports = await page.getByRole("region", { name: "Linked SOS Reports (1)", exact: true }).boundingBox();
  expect(lifecycle!.y).toBe(reports!.y);
  expect(lifecycle!.height).toBe(reports!.height);
  for (const name of ["Timeline", "Units", "Reports", "Overview"]) {
    await page.getByRole("tab", { name, exact: true }).click();
    expect(await button.boundingBox()).toEqual(footer);
  }
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(button).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await capture(page, "compact-actions");
});
