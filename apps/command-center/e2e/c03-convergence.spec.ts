import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { C03_INCIDENTS, c03Detail, installC03Fixture } from "./c03-fixture";

const title = "Residential fire in Project 6";
const tabNames = ["Overview", "Timeline", "Units", "Reports"] as const;
const root = 'section[aria-labelledby="incidents-title"]';
const out = process.env.RESQCITY_C03_EVIDENCE_DIR;

async function capture(page: Page, name: string) {
  if (!out) return;
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `${name}.png`) });
}

async function open(page: Page) {
  await page.goto("/incidents", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeEnabled();
}

test("C03 coherent four-tab presentation, truthful payload and keyboard access", async ({ page }) => {
  await installC03Fixture(page);
  const writes: string[] = [], errors: string[] = [];
  page.on("request", request => { if (request.url().includes("/api/") && !["GET", "OPTIONS"].includes(request.method())) writes.push(request.url()); });
  page.on("pageerror", error => errors.push(error.message));
  await open(page);
  await expect(page.getByRole("list", { name: "Incidents matching filters" }).getByRole("button")).toHaveCount(9);
  await expect(page.getByText("Recorded counts may overlap.")).toBeVisible();
  await expect(page.locator('[data-map-loading-state]')).toHaveAttribute("data-map-loading-state", "ready", { timeout: 45_000 });
  const mapPreview = page.getByRole("application", { name: "Interactive incident location map preview" });
  await expect(mapPreview).toHaveAttribute("data-camera-latitude", "14.657800");
  await expect(mapPreview).toHaveAttribute("data-camera-longitude", "121.043200");
  const registerBounds = await page.getByRole("list", { name: "Incidents matching filters" }).boundingBox();
  const finalRow = await page.getByRole("list", { name: "Incidents matching filters" }).getByRole("button").last().boundingBox();
  expect(finalRow!.y + finalRow!.height).toBeLessThanOrEqual(registerBounds!.y + registerBounds!.height);
  const map = await page.locator("canvas.maplibregl-canvas").elementHandle();
  const geometry: { tab: string; header: Awaited<ReturnType<Locator["boundingBox"]>> }[] = [];
  for (const name of tabNames) {
    await page.getByRole("tab", { name, exact: true }).click();
    await expect(page.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    if (name === "Timeline") {
      await expect(page.locator('[data-event-type="STATUS"]')).toHaveCount(3);
      const audit = page.locator('[data-event-type="AUDIT"]');
      await expect(audit).toContainText("Incident reviewed");
      await expect(audit).toContainText("Actor not recorded");
      await expect(audit).not.toContainText("→");
    }
    if (name === "Units") {
      await expect(page.getByRole("table", { name: "Incident units" })).toContainText("DSP-E2E-6001");
      await expect(page.getByRole("table")).toContainText("En Route", { ignoreCase: true });
      await expect(page.getByRole("button", { name: /Assign|Dispatch|Reassign/ })).toHaveCount(0);
    }
    if (name === "Reports") {
      await page.getByRole("tabpanel").locator("details summary").first().click();
      await expect(page.getByText("Synthetic fire report at a residential address.")).toBeVisible();
      await expect(page.getByRole("tabpanel")).toContainText("Primary");
      await expect(page.getByRole("tabpanel")).toContainText("VERIFIED", { ignoreCase: true });
    }
    geometry.push({ tab: name, header: await page.locator('[class*="detailHeader"]').boundingBox() });
    await capture(page, `c03-${name.toLowerCase()}-1920x1080`);
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);
    expect(await page.getByRole("tabpanel").evaluate(el => getComputedStyle(el).animationName)).toBe("none");
  }
  expect(geometry.every(item => JSON.stringify(item.header) === JSON.stringify(geometry[0].header))).toBe(true);
  await page.getByRole("tab", { name: "Reports", exact: true }).focus();
  await page.keyboard.press("Home");
  await expect(page.getByRole("tab", { name: "Overview", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Timeline", exact: true })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Reports", exact: true })).toBeFocused();
  expect(await map!.evaluate(el => el.isConnected)).toBe(true);
  expect(errors).toEqual([]); expect(writes).toEqual([]);
  if (out) await writeFile(path.join(out, "four-tabs-checks.json"), JSON.stringify({ synthetic: true, actualBrowser: true, geometry, axeViolations: [], writes, errors, retainedMap: true }, null, 2));
});

test("C03 responsive geometry, filters, selection and reachable controls", async ({ page }) => {
  await installC03Fixture(page); await open(page);
  await expect(page.locator('[data-map-loading-state]')).toHaveAttribute("data-map-loading-state", "ready", { timeout: 45_000 });
  for (const [width, height] of [[1680, 945], [1440, 900], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await page.getByRole("tab", { name: "Overview", exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    for (const name of tabNames) await expect(page.getByRole("tab", { name, exact: true })).toBeInViewport();
    await capture(page, `c03-overview-${width}x${height}`);
    await page.getByRole("button", { name: "Set Priority", exact: true }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "Set Priority", exact: true })).toBeInViewport();
    await capture(page, `c03-controls-${width}x${height}`);
    await page.getByRole("tab", { name: "Units", exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  }
  await page.getByRole("searchbox", { name: "Search incidents" }).fill("Batasan");
  await expect(page.getByRole("list", { name: "Incidents matching filters" }).getByRole("button")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Medical emergency in Batasan", exact: true })).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await page.getByRole("combobox", { name: "Type", exact: true }).selectOption("FIRE");
  await expect(page.getByRole("list", { name: "Incidents matching filters" }).getByRole("button")).toHaveCount(2);
  await page.getByRole("combobox", { name: "Priority", exact: true }).selectOption("LOW");
  await expect(page.getByRole("heading", { name: "Grass fire near La Mesa", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("CLOSED");
  await expect(page.getByRole("heading", { name: "No incident selected", exact: true })).toBeVisible();
});

test("C03 empty, unavailable, loading, detail failure and retry states", async ({ page }) => {
  await installC03Fixture(page, { empty: true });
  await page.goto("/incidents", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "No incident selected" })).toBeVisible();
  await capture(page, "c03-empty-register");
  await page.unroute("**/api/**");
  await installC03Fixture(page);
  let fail = true, release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/incidents/5014", async route => {
    await pending;
    if (fail) return route.fulfill({ status: 503, json: { message: "Synthetic incident detail outage" }, headers: { "access-control-allow-origin": "*" } });
    return route.fallback();
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("status", { name: "Loading incident detail" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeDisabled();
  await capture(page, "c03-detail-loading"); release();
  await expect(page.locator(root).getByRole("alert")).toHaveText("The operations service is unavailable.");
  await capture(page, "c03-detail-error");
  fail = false;
  await page.getByRole("button", { name: "Retry incident detail" }).click();
  await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeEnabled();
  await page.getByRole("list", { name: "Incidents matching filters" }).getByRole("button", { name: /SIM-INC-013/ }).click();
  await page.getByRole("tab", { name: "Units", exact: true }).click();
  await expect(page.getByText("No dispatch assignments for this incident.")).toBeVisible();
  await capture(page, "c03-no-units");
  await page.getByRole("tab", { name: "Reports", exact: true }).click();
  await expect(page.getByRole("tabpanel", { name: "Reports", exact: true }).getByText("No linked SOS reports returned for this incident.")).toBeVisible();
  await capture(page, "c03-no-linked-reports");
  await page.getByRole("tab", { name: "Timeline", exact: true }).click();
  await expect(page.getByText("No timeline events returned for this incident.")).toBeVisible();
});

test("C03 unavailable coordinates and protected entry are truthful", async ({ page }) => {
  await installC03Fixture(page);
  await page.route("**/api/incidents/5014", route => route.fulfill({ json: { ...c03Detail(C03_INCIDENTS[0]), coordinates: { latitude: null, longitude: null } }, headers: { "access-control-allow-origin": "*" } }));
  await open(page);
  await expect(page.getByText("Location unavailable", { exact: true })).toBeVisible();
  await expect(page.locator("canvas.maplibregl-canvas")).toHaveCount(0);
  await capture(page, "c03-no-location");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByTestId("operator-login")).toBeVisible();
  await expect(page.locator(root)).toHaveCount(0);
  await capture(page, "c03-auth-required");
});

test("C03 operational snapshot outage can recover without invented records", async ({ page }) => {
  await installC03Fixture(page);
  await page.route("**/api/incidents", async route => {
    if (route.request().method() !== "GET") return route.fallback();
    const retryRequested = await page.evaluate(() => document.documentElement.dataset.c03RetryRequested === "true");
    return retryRequested ? route.fallback() : route.fulfill({ status: 503, json: { message: "Synthetic snapshot outage" }, headers: { "access-control-allow-origin": "*" } });
  });
  await page.goto("/incidents", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Operational incident records are unavailable.", { exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Incidents matching filters" })).toHaveCount(0);
  await capture(page, "c03-snapshot-unavailable");
  const retry = page.getByRole("button", { name: "Retry loading incidents" });
  await retry.evaluate(button => button.addEventListener("click", () => { document.documentElement.dataset.c03RetryRequested = "true"; }, { capture: true, once: true }));
  await retry.click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
});

test("C03 valid status and priority actions reconcile and report failures in isolated mocks", async ({ page }) => {
  await installC03Fixture(page);
  let incident = { ...C03_INCIDENTS[0] }, fail = false;
  const commands: { path: string; body: unknown }[] = [];
  await page.route("**/api/incidents/**", async route => {
    const request = route.request(), pathname = new URL(request.url()).pathname;
    if (request.method() === "GET" && pathname === "/api/incidents/5014") return route.fulfill({ json: c03Detail(incident), headers: { "access-control-allow-origin": "*" } });
    if (request.method() !== "POST") return route.fallback();
    commands.push({ path: pathname, body: request.postDataJSON() });
    if (fail) return route.fulfill({ status: 409, json: { message: "Synthetic incident conflict; refresh and retry." }, headers: { "access-control-allow-origin": "*" } });
    const body = request.postDataJSON();
    incident = { ...incident, ...(pathname.endsWith("/status") ? { statusCode: body.statusCode } : { priorityCode: body.priorityCode }) };
    return route.fulfill({ json: c03Detail(incident), headers: { "access-control-allow-origin": "*" } });
  });
  await open(page);
  await expect(page.getByRole("button", { name: "Set Priority", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Update Status", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Incident status updated." })).toBeVisible();
  await expect(page.locator("#incident-status-target option")).toHaveText(["Select next status", "Closed"]);
  await page.getByLabel("Set priority to", { exact: true }).selectOption("CRITICAL");
  await page.getByRole("button", { name: "Set Priority", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Incident priority updated." })).toBeVisible();
  expect(commands).toHaveLength(2);
  expect(commands[0]).toEqual({ path: "/api/incidents/5014/status", body: { statusCode: "RESOLVED", changeReason: "Operator advanced incident status from the Incidents workspace." } });
  expect(commands[1]).toEqual({ path: "/api/incidents/5014/priority", body: { priorityCode: "CRITICAL" } });
  fail = true;
  await page.getByLabel("Set priority to", { exact: true }).selectOption("LOW");
  await page.getByRole("button", { name: "Set Priority", exact: true }).click();
  await expect(page.locator(root).getByRole("alert")).toHaveText("Oracle rejected the action because operational state changed. Refresh and review it.");
  await capture(page, "c03-action-conflict");
  await page.getByRole("list", { name: "Incidents matching filters" }).getByRole("button", { name: /SIM-INC-008/ }).click();
  await expect(page.locator("#incident-status-target")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeDisabled();
});

test("C03 pending mutation cannot replace another selection or enable a concurrent action", async ({ page }) => {
  await installC03Fixture(page); await open(page);
  let mutated = false, refreshing = false, release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/incidents/5014/status", async route => { if (route.request().method() !== "POST") return route.fallback(); mutated = true; await route.fulfill({ json: c03Detail({ ...C03_INCIDENTS[0], statusCode: "RESOLVED" }), headers: { "access-control-allow-origin": "*" } }); });
  await page.route("**/api/incidents/5014", async route => { if (mutated && route.request().method() === "GET") { refreshing = true; await pending; } await route.fallback(); });
  try {
    await page.getByRole("button", { name: "Update Status", exact: true }).click();
    await expect.poll(() => refreshing).toBe(true);
    await page.getByRole("list", { name: "Incidents matching filters" }).getByRole("button", { name: /SIM-INC-013/ }).click();
    await expect(page.getByRole("heading", { name: "Medical emergency in Batasan", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeDisabled();
    release();
    await expect(page.getByRole("button", { name: "Update Status", exact: true })).toBeEnabled();
    await expect(page.getByRole("heading", { name: "Medical emergency in Batasan", exact: true })).toBeVisible();
    await expect(page.getByRole("tabpanel")).toContainText("Medical Emergency");
    await expect(page.getByText("Incident status updated.", { exact: true })).toHaveCount(0);
  } finally { release(); }
});

test("universal compact rail retains geometry and selection across all seven workspaces", async ({ page }) => {
  await installC03Fixture(page); await open(page);
  const rail = page.getByRole("navigation", { name: "Operator workspaces" });
  for (const [name, pathname] of [["Live Operations", "/"], ["Overview", "/overview"], ["Incidents", "/incidents"], ["Dispatches", "/dispatches"], ["Resources", "/resources"], ["Facilities", "/facilities"], ["History", "/history"]]) {
    await rail.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${pathname === "/" ? "/" : pathname}$`));
    await expect(rail.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    expect((await rail.boundingBox())!.width).toBe(76);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  }
});

test("C03 tab motion uses a short reveal and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await installC03Fixture(page);
  await page.goto("/incidents", { waitUntil: "domcontentloaded" });
  if (await page.getByRole("button", { name: "Skip introduction" }).isVisible()) await page.getByRole("button", { name: "Skip introduction" }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Timeline", exact: true }).click();
  expect(await page.getByRole("tabpanel").evaluate(el => getComputedStyle(el).animationDuration)).toBe("0.18s");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.getByRole("tabpanel").evaluate(el => getComputedStyle(el).animationName)).toBe("none");
});
