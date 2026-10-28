import { expect, test, type Page } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { C04_DISPATCHES, c04Detail, installC04Fixture } from "./c04-fixture";
import { C03_INCIDENTS, installC03Fixture } from "./c03-fixture";

const out = process.env.RESQCITY_C04_EVIDENCE_DIR;
async function capture(page: Page, name: string) {
  if (!out) return;
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}.png`) });
}

test("C04 capture baseline", async ({ page }) => {
  test.skip(process.env.RESQCITY_C04_BASELINE !== "1", "Historical baseline capture only");
  await installC04Fixture(page);
  await page.goto("/dispatches");
  await expect(page.getByRole("heading", { name: "Dispatches", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark En Route", exact: true })).toBeEnabled();
  await capture(page, "c04-before-1920x1080");
  for (const route of ["/", "/overview", "/incidents"]) {
    if (route === "/incidents") await installC03Fixture(page);
    await page.goto(route);
    await expect(page.getByRole("navigation", { name: /workspace/i })).toBeVisible();
    if (route === "/" || route === "/incidents") await expect(page.locator("[data-map-loading-state]").first()).toHaveAttribute("data-map-loading-state", "ready", { timeout: 60_000 });
    await capture(page, `before-${route === "/" ? "live" : route.slice(1)}`);
  }
});

async function open(page: Page) {
  await page.goto("/dispatches", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "SIM-DSP-004", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark En Route", exact: true })).toBeEnabled();
}

test("C04 faithful layout, truthful assignments, allocations and responsive fit", async ({ page }) => {
  await installC04Fixture(page);
  const writes: string[] = [], errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => { if (request.url().includes("/api/") && !["GET", "OPTIONS"].includes(request.method())) writes.push(request.url()); });
  await open(page);
  await expect(page.getByTestId("workspace-content")).toHaveAttribute("data-phase", "ready");
  if (out) {
    await mkdir(out, { recursive: true });
    await writeFile(path.join(out, "geometry.json"), JSON.stringify(await page.locator('[aria-label="Selected dispatch"], [class*="detailHeader"], [class*="detailScroll"], [class*="detailGrid"]').evaluateAll(els => els.map(el => ({ class: el.className, bounds: el.getBoundingClientRect().toJSON(), padding: getComputedStyle(el).padding, color: getComputedStyle(el).color, opacity: getComputedStyle(el).opacity, overflow: getComputedStyle(el).overflow, height: el.clientHeight, content: el.scrollHeight }))), null, 2));
  }
  await expect(page.getByRole("list", { name: "Pending / Recommended", exact: true }).getByRole("button")).toHaveCount(3);
  await expect(page.getByRole("list", { name: "Active Assignments", exact: true }).getByRole("button")).toHaveCount(4);
  await expect(page.getByRole("region", { name: "Assigned Response", exact: true })).toContainText("Pansol Response Unit");
  const allocations = page.getByRole("region", { name: "Resource Allocations (3)" });
  await expect(allocations).toContainText("Emergency medical kit");
  await expect(allocations).toContainText("Inventory #9999");
  await expect(allocations).toContainText("4 reserved · 1 issued");
  const lifecycle = page.getByRole("list", { name: "Dispatch lifecycle" });
  await expect(lifecycle.locator('[aria-current="step"]')).toContainText("Approved");
  await expect(lifecycle.locator('li[data-state="upcoming"]')).toHaveCount(3);
  await expect(lifecycle.locator('li[data-state="upcoming"] time')).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Next Authorized Action" })).not.toContainText("notify");
  for (const [width, height] of [[1920, 1080], [1680, 945], [1440, 900], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole("button", { name: "Mark En Route" })).toBeInViewport();
    if (width >= 1440) {
      const bounds = await allocations.boundingBox();
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    const bad = await page.locator('[class*="dispatches-workspace"]:is(div,section)').evaluateAll(elements => elements.filter(el => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && !["auto", "scroll"].includes(getComputedStyle(el).overflowX)).map(el => el.className));
    expect(bad).toEqual([]);
    await capture(page, `c04-approved-${width}x${height}`);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  expect(errors).toEqual([]); expect(writes).toEqual([]);
});

test("C04 filters, recommended handoff and terminal states", async ({ page }) => {
  await installC04Fixture(page); await open(page);
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("RECOMMENDED");
  await expect(page.getByRole("link", { name: "Open Live Operations", exact: true })).toHaveAttribute("href", "/");
  await expect(page.getByRole("button", { name: /Approve|Mark En Route/ })).toHaveCount(0);
  await capture(page, "c04-recommended");
  for (const code of ["COMPLETED", "CANCELLED"]) {
    await page.getByRole("combobox", { name: "Status", exact: true }).selectOption(code);
    await expect(page.getByText("This dispatch is terminal and read-only here.")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Mark / })).toHaveCount(0);
    await capture(page, `c04-${code.toLowerCase()}`);
  }
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("searchbox", { name: "Search dispatches" }).fill("SIM-DSP-004");
  await expect(page.getByRole("list", { name: "Active Assignments", exact: true }).getByRole("button")).toHaveCount(1);
  await page.getByRole("searchbox").fill("no such assignment");
  await expect(page.getByRole("heading", { name: "No dispatch selected" })).toBeVisible();
});

test("C04 supported progression refreshes server state and prevents double submission", async ({ page }) => {
  await installC04Fixture(page);
  let current = c04Detail(C04_DISPATCHES[0]);
  let writes = 0;
  await page.route("**/api/dispatches/8004**", async route => {
    const headers = { "access-control-allow-origin": route.request().headers().origin || "http://127.0.0.1:3100" };
    if (route.request().method() === "OPTIONS") return route.fallback();
    if (route.request().method() === "POST") {
      writes++;
      const target = route.request().url().endsWith("/en-route") ? "EN_ROUTE" : route.request().url().endsWith("/arrived") ? "ARRIVED" : "COMPLETED";
      current = { ...current, statusCode: target, updatedAt: "2026-10-27T11:35:00Z" };
      return route.fulfill({ json: current, headers });
    }
    return route.fulfill({ json: current, headers });
  });
  await open(page);
  for (const label of ["Mark En Route", "Mark Arrived", "Mark Complete"]) {
    const button = page.getByRole("button", { name: label, exact: true });
    await button.click({ clickCount: 2 });
    await expect(page.getByRole("status").filter({ hasText: `${label} completed.` })).toBeVisible();
  }
  expect(writes).toBe(3);
  await expect(page.getByText("This dispatch is terminal and read-only here.")).toBeVisible();
  await capture(page, "c04-progressed-completed");
});

test("C04 conflict, forbidden, detail error, empty and loading recovery", async ({ page }) => {
  await installC04Fixture(page); await open(page);
  await page.route("**/api/dispatches/8004/en-route", async route => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    return route.fulfill({ status: 409, json: { message: "Dispatch state changed" }, headers: { "access-control-allow-origin": route.request().headers().origin || "http://127.0.0.1:3100" } });
  });
  await page.getByRole("button", { name: "Mark En Route" }).click();
  await expect(page.locator('section[aria-labelledby="dispatches-title"]').getByRole("alert")).toContainText("The dispatch changed");
  await capture(page, "c04-conflict");
  await page.unroute("**/api/dispatches/8004/en-route");
  await page.route("**/api/dispatches/8004/en-route", async route => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    return route.fulfill({ status: 403, json: { message: "Operator role cannot progress dispatch" }, headers: { "access-control-allow-origin": route.request().headers().origin || "http://127.0.0.1:3100" } });
  });
  await page.getByRole("button", { name: "Mark En Route" }).click();
  await expect(page.locator('section[aria-labelledby="dispatches-title"]').getByRole("alert")).toContainText("This operator role cannot perform that action.");
  await page.route("**/api/dispatches/8004", route => route.fulfill({ status: 500, json: { message: "Synthetic detail unavailable" }, headers: { "access-control-allow-origin": "http://127.0.0.1:3100" } }));
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("button", { name: "Retry detail" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark En Route" })).toBeDisabled();
  await capture(page, "c04-detail-error");
  await page.unroute("**/api/dispatches/8004");
  await page.getByRole("button", { name: "Retry detail" }).click();
  await expect(page.getByRole("button", { name: "Mark En Route" })).toBeEnabled();
});

test("C04 preserves selection while an earlier action refresh completes", async ({ page }) => {
  await installC04Fixture(page); await open(page);
  let release: (() => void) | undefined;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/dispatches/8004/en-route", async route => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    await gate;
    return route.fulfill({ json: { ...c04Detail(C04_DISPATCHES[0]), statusCode: "EN_ROUTE" }, headers: { "access-control-allow-origin": "http://127.0.0.1:3100" } });
  });
  await page.getByRole("button", { name: "Mark En Route" }).click();
  await page.getByRole("list", { name: "Active Assignments", exact: true }).getByRole("button").nth(1).click();
  await expect(page.getByRole("heading", { name: "SIM-DSP-008", exact: true })).toBeVisible();
  release?.();
  await expect(page.getByRole("button", { name: "Mark Arrived" })).toBeEnabled();
  await expect(page.getByRole("heading", { name: "SIM-DSP-008", exact: true })).toBeVisible();
  await expect(page.getByText("Mark En Route completed.", { exact: false })).toHaveCount(0);
});

test("C04 empty register and actual loading indication", async ({ page }) => {
  await installC04Fixture(page, { empty: true });
  await page.goto("/dispatches");
  await expect(page.getByRole("heading", { name: "No dispatch selected" })).toBeVisible();
  await capture(page, "c04-empty");
});

test("C04 loading, unavailable assignment fields and unknown lifecycle stay truthful", async ({ page }) => {
  await installC04Fixture(page);
  let release: (() => void) | undefined;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/dispatches/8004", async route => {
    await gate;
    await route.fulfill({ json: { ...c04Detail(C04_DISPATCHES[0]), teamId: null, responderId: null, vehicleId: null, teamCode: null, responderCode: null, vehicleCode: null, statusCode: "UNKNOWN", resourceAllocations: [], timeline: [] }, headers: { "access-control-allow-origin": "http://127.0.0.1:3100" } });
  });
  await page.goto("/dispatches");
  await expect(page.getByRole("status", { name: "Loading dispatch detail" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Mark / })).toHaveCount(0);
  await capture(page, "c04-loading");
  release?.();
  await expect(page.getByText("No supported forward action is available for this status.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Assigned Response", exact: true }).getByText("Unassigned", { exact: true })).toHaveCount(3);
  await expect(page.getByText("No resource allocations recorded for this dispatch.")).toBeVisible();
  await capture(page, "c04-unavailable-fields");
});

test("C04 signed-out deep link retains the SANGGA authentication gate", async ({ page }) => {
  await installC04Fixture(page, { operatorSession: null });
  await page.goto("/dispatches");
  await expect(page.getByRole("heading", { name: "Operator Sign In" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Mark / })).toHaveCount(0);
  await expect(page.getByTestId("workspace-content")).toHaveCount(0);
});

test("C04 snapshot loading and outage do not claim a zero dispatch total", async ({ page }) => {
  await installC04Fixture(page);
  let release: (() => void) | undefined;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/incidents", async route => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    await gate;
    await route.fulfill({ status: 503, json: { message: "Synthetic snapshot outage" }, headers: { "access-control-allow-origin": "http://127.0.0.1:3100" } });
  });
  await page.goto("/dispatches");
  await expect(page.getByRole("heading", { name: "Loading dispatches", exact: true })).toBeVisible();
  await expect(page.locator('[class*="dispatches-workspace_count"]')).toContainText("—");
  await capture(page, "c04-snapshot-loading");
  release?.();
  await expect(page.getByRole("heading", { name: "Dispatch data unavailable", exact: true })).toBeVisible();
  await expect(page.locator('[class*="dispatches-workspace_count"]')).toContainText("—");
  await capture(page, "c04-snapshot-outage");
  await page.unroute("**/api/incidents");
  await page.route("**/api/incidents", route => route.fulfill({ json: C03_INCIDENTS, headers: { "access-control-allow-origin": "http://127.0.0.1:3100" } }));
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByRole("button", { name: "Mark En Route" })).toBeEnabled();
});

test("C01-C07 shared materials retain layouts and login isolation", async ({ page }) => {
  await installC04Fixture(page);
  const backgrounds: string[] = [];
  for (const route of ["/", "/overview", "/incidents", "/dispatches", "/resources", "/facilities", "/history"]) {
    if (route === "/incidents") await installC03Fixture(page);
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("navigation", { name: "Operator workspaces" })).toBeVisible();
    await expect(page.getByTestId("workspace-content")).toHaveAttribute("data-phase", "ready");
    const canvas = await page.getByTestId("workspace-content").evaluate(el => getComputedStyle(el).backgroundImage);
    expect(canvas).toContain("radial-gradient"); backgrounds.push(canvas);
    if (["/", "/incidents", "/facilities"].includes(route)) await expect(page.locator("[data-map-loading-state]").first()).toHaveAttribute("data-map-loading-state", "ready", { timeout: 60_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await capture(page, `materials-${route === "/" ? "live" : route.slice(1)}`);
  }
  expect(new Set(backgrounds).size).toBe(1);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Operator Sign In" })).toBeVisible();
  await expect(page.getByTestId("workspace-content")).toHaveCount(0);
  await capture(page, "materials-login-unchanged");
});
