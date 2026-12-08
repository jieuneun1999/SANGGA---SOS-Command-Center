import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { E2E_SNAPSHOT, E2E_INCIDENTS, E2E_DISPATCHES, E2E_TEAMS, E2E_RESPONDERS, E2E_VEHICLES, installResQCityFixture } from "./fixtures";

const categories = ["MEDICAL", "FIRE", "FLOOD", "TRAPPED", "OTHER", "FIRE"];
const reports = Array.from({ length: 3 }, (_, i) => ({
  ...E2E_SNAPSHOT.sosInbox[0], id: 7200 + i, reference: `SOS-C02-FIXTURE-${7200 + i}`,
  clientReportId: `c02-fixture-${i}`, emergencyType: categories[i],
  receivedAt: `2026-09-21T09:${59-i}:00.000Z`, reportedAt: `2026-09-21T09:${59-i}:00.000Z`,
}));
const incidents = Array.from({ length: 8 }, (_, i) => ({
  ...E2E_INCIDENTS[0], incidentId: 5200 + i, incidentReference: `INC-C02-FIXTURE-${5200+i}`,
  incidentTypeCode: categories[i % categories.length],
  title: ["Medical emergency", "Fire incident", "Flood response", "Hazard / Utility", "Other emergency", "Fire incident"][i % categories.length],
  summary: "Synthetic isolated Overview visual fixture; no operational action.",
  activeDispatchCount: i < 2 ? 0 : 1, statusCode: i < 2 ? "OPEN" : "IN_PROGRESS", priorityCode: i === 0 ? "CRITICAL" : "HIGH",
}));
const dispatches = Array.from({ length: 6 }, (_, i) => ({
  ...E2E_DISPATCHES[0], dispatchId: 6200+i, dispatchReference: `DSP-C02-FIXTURE-${6200+i}`,
  incidentId: incidents[i+2].incidentId, incidentReference: incidents[i+2].incidentReference,
  statusCode: i % 2 ? "ARRIVED" : "EN_ROUTE",
}));
const teams = Array.from({ length: 8 }, (_, i) => ({ ...E2E_TEAMS[0], teamId: 4200+i, teamCode: `TEAM-C02-${i}`, statusCode: "ACTIVE", activeDispatchCount: i < 6 ? 0 : 1, availableResponderCount: 2 }));
const responders = Array.from({ length: 12 }, (_, i) => ({ ...E2E_RESPONDERS[0], responderId: 8200+i, responderCode: `RESP-C02-${i}`, statusCode: i < 9 ? "AVAILABLE" : "ASSIGNED" }));
const vehicles = Array.from({ length: 10 }, (_, i) => ({ ...E2E_VEHICLES[0], vehicleId: 9200+i, vehicleCode: `VEH-C02-${i}`, statusCode: i < 7 ? "AVAILABLE" : "ASSIGNED" }));

async function fixture(page: Page, variant: "ready" | "empty" | "unavailable" = "ready") {
  await installResQCityFixture(page);
  const resources: Record<string, unknown> = {
    "/api/operations/snapshot": { ...E2E_SNAPSHOT, sosInbox: variant === "empty" ? [] : reports },
    "/api/incidents": variant === "empty" ? [] : incidents,
    "/api/dispatches": variant === "empty" ? [] : dispatches,
    "/api/assets/teams": variant === "empty" ? [] : teams,
    "/api/assets/responders": variant === "empty" ? [] : responders,
    "/api/assets/vehicles": variant === "empty" ? [] : vehicles,
  };
  await page.route("**/api/**", async route => {
    const request = route.request();
    const key = new URL(request.url()).pathname;
    if (!(key in resources)) return route.fallback();
    if (!["GET", "OPTIONS"].includes(request.method())) return route.abort();
    const headers = { "access-control-allow-origin": request.headers().origin || "http://127.0.0.1:3100", "access-control-allow-headers": "Accept, Authorization, Content-Type", "access-control-allow-methods": "GET, OPTIONS" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const unavailable = variant === "unavailable" && key !== "/api/operations/snapshot";
    await route.fulfill({ status: unavailable ? 503 : 200, headers, contentType: "application/json", body: JSON.stringify(unavailable ? { message: "Synthetic snapshot outage" } : resources[key]) });
  });
}

function audit(page: Page) {
  const errors: string[] = [], writes: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    const url = request.url();
    if (
      url.includes("/api/") &&
      !["GET", "OPTIONS"].includes(request.method()) &&
      !url.endsWith("/api/auth/logout")
    ) {
      writes.push(request.method()+" "+new URL(url).pathname);
    }
  });
  return { errors, writes };
}

test("C02 matches the approved composition across desktop sizes", async ({ page }, info) => {
  await fixture(page);
  const observed = audit(page);
  await page.goto("/overview");
  await expect(page.getByRole("list", { name: "Needs Attention records" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByRole("list", { name: "Active Response records" }).getByRole("listitem")).toHaveCount(6);
  await expect(page.locator('[data-tone="attention"][data-availability]')).toContainText("5");
  await expect(page.locator('[data-tone="responding"][data-availability]')).toContainText("6");
  await expect(page.locator('[data-tone="capacity"][data-availability]')).toContainText("6");
  await expect(page.locator('[data-tone="capacity"][data-availability]')).toContainText("9");
  await expect(page.locator('[data-tone="critical"][data-availability]')).toContainText("1");
  await expect(page.getByRole("meter")).toHaveCount(3);
  await expect(page.getByRole("meter").nth(0)).toHaveAttribute("value", "6");
  await expect(page.getByRole("meter").nth(0)).toHaveAttribute("max", "8");
  const medicalIcon = page.locator('[data-category="MEDICAL"]').first();
  expect(await medicalIcon.evaluate(el=>getComputedStyle(el.firstElementChild!).maskImage)).toContain("heart-pulse.svg");
  await expect(medicalIcon).toHaveCSS("color","rgb(255, 77, 94)");
  await expect(page.getByText(/^ETA$/)).toHaveCount(0);
  await expect(page.getByText(/Equipment Sets|Facilities \(Primary\)/)).toHaveCount(0);
  const out = process.env.RESQCITY_C02_EVIDENCE_DIR ?? info.outputPath("c02");
  await mkdir(out, { recursive: true });
  const geometry = [];
  for (const [width,height] of [[1920,1080],[1680,945],[1440,900],[1024,768]]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#overview-title')).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Operator workspaces" }).getByRole("link", { name: "Overview", exact: true })).toHaveAttribute("aria-current", "page");
    const bounds = await page.evaluate(() => {
      const rect = (selector: string) => { const r = document.querySelector(selector)!.getBoundingClientRect(); return { x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom }; };
      return { page: rect('section[aria-labelledby="overview-title"]'), attention: rect('section[aria-labelledby="overview-attention-title"]'), responses: rect('section[aria-labelledby="overview-responses-title"]'), readiness: rect('section[aria-labelledby="overview-readiness-title"]'), overflow: document.documentElement.scrollWidth > innerWidth };
    });
    expect(bounds.overflow).toBe(false);
    if (width > 1150) {
      expect(bounds.attention.y).toBe(bounds.responses.y);
      expect(bounds.attention.bottom).toBe(bounds.responses.bottom);
      expect(bounds.attention.width / (bounds.attention.width+bounds.responses.width)).toBeGreaterThan(.55);
      expect(bounds.attention.width / (bounds.attention.width+bounds.responses.width)).toBeLessThan(.58);
      expect(bounds.readiness.bottom).toBeLessThanOrEqual(height);
      const heading = await page.getByRole("heading", {name:"Operational Readiness",exact:true}).boundingBox();
      const firstLabel = await page.getByText("Response Teams",{exact:true}).boundingBox();
      expect(Math.abs(heading!.x-firstLabel!.x)).toBeLessThanOrEqual(1);
    }
    await page.screenshot({ path: path.join(out,`overview-${width}x${height}.png`), fullPage: true });
    if (width === 1920) {
      const lastRow = await page.getByRole("list", { name:"Active Response records" }).getByRole("listitem").last().boundingBox();
      expect(lastRow!.y+lastRow!.height).toBeLessThanOrEqual(bounds.responses.bottom);
    }
    if (width === 1024) {
      await page.locator('#overview-readiness-title').scrollIntoViewIfNeeded();
      await expect(page.getByRole("link",{name:"View resources",exact:true})).toBeInViewport();
      await page.screenshot({path:path.join(out,"overview-1024-readiness.png")});
    }
    geometry.push({width,height,...bounds});
  }
  await page.setViewportSize({ width:1920,height:1080 });
  await expect(page.locator('section[aria-labelledby="overview-title"]')).toHaveCSS("background-image", "none");
  const materials = await page.getByTestId("workspace-content").evaluate(el=>{
    const style = getComputedStyle(el);
    return { background:style.backgroundImage, filter:style.filter, backdrop:style.backdropFilter };
  });
  expect(materials.background.match(/radial-gradient/g)).toHaveLength(3);
  expect(materials.filter).toBe("none"); expect(materials.backdrop).toBe("none");
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
  await page.getByRole("button", { name: "Refresh", exact:true }).focus();
  const focus = await page.getByRole("button", { name: "Refresh", exact:true }).evaluate(el => getComputedStyle(el).outlineStyle);
  expect(focus).not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name:"Refresh", exact:true })).toBeEnabled();
  expect(observed.errors).toEqual([]); expect(observed.writes).toEqual([]);
  await writeFile(path.join(out,"browser-verification.json"), JSON.stringify({ synthetic:true, realApplication:true, geometry, materials, ...observed, accessibility:accessibility.violations, keyboardRefresh:true, readinessHeadingAligned:true },null,2));
});

test("C02 preserves empty, authentication and unavailable states", async ({ page }, info) => {
  await fixture(page,"empty"); const observed = audit(page);
  await page.goto("/overview");
  await expect(page.getByText("No active dispatches are in progress.")).toBeVisible();
  await expect(page.getByText("No active incidents are waiting for assignment.")).toBeVisible();
  await expect(page.getByRole("meter")).toHaveCount(0);
  const out = process.env.RESQCITY_C02_EVIDENCE_DIR ?? info.outputPath("c02"); await mkdir(out,{recursive:true});
  await page.screenshot({path:path.join(out,"overview-empty.png")});
  await page.getByRole("button",{name:"Sign out",exact:true}).click();
  await expect(page.getByTestId("operator-login")).toHaveAttribute("data-presentation", "landing");
  await expect(page.locator('#overview-title')).toHaveCount(0);
  await page.screenshot({path:path.join(out,"overview-auth-required.png")});
  await expect(page.getByLabel("Operator Username", {exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("operator-login")).toBeVisible();
  expect(observed.errors).toEqual([]); expect(observed.writes).toEqual([]);
});

test("C02 displays a truthful snapshot outage", async ({ page }, info) => {
  await fixture(page,"unavailable"); const observed = audit(page);
  await page.goto("/overview");
  await expect(page.getByText("The operational snapshot is unavailable. Refresh to try again.").first()).toBeVisible();
  await expect(page.getByRole("list",{name:"Needs Attention records"}).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("meter")).toHaveCount(0);
  await expect(page.locator('[data-tone="responding"][data-availability]')).toHaveAttribute("data-availability","unavailable");
  const out = process.env.RESQCITY_C02_EVIDENCE_DIR ?? info.outputPath("c02"); await mkdir(out,{recursive:true});
  await page.screenshot({path:path.join(out,"overview-unavailable.png")});
  expect(observed.errors).toEqual([]); expect(observed.writes).toEqual([]);
});

test("C02 preserves loading, refresh and report/workspace navigation", async ({ page }, info) => {
  await fixture(page); const observed = audit(page);
  let release!: () => void; const pending = new Promise<void>(resolve => { release=resolve; });
  await page.route("**/api/incidents",async route => { if(route.request().method()==="GET") await pending; await route.fallback(); });
  try {
    await page.goto("/overview");
    await expect(page.getByText("Loading the latest operational snapshot.",{exact:true})).toBeVisible();
    await expect(page.locator('[data-tone="responding"][data-availability]')).toContainText("—");
    const out = process.env.RESQCITY_C02_EVIDENCE_DIR ?? info.outputPath("c02"); await mkdir(out,{recursive:true});
    await page.screenshot({path:path.join(out,"overview-loading.png")});
  } finally { release(); }
  await expect(page.getByRole("list",{name:"Needs Attention records"}).getByRole("listitem")).toHaveCount(5);
  const request = page.waitForRequest(req=>req.url().includes("/api/operations/snapshot")&&req.method()==="GET");
  await page.getByRole("button",{name:"Refresh",exact:true}).click(); await request;
  await expect(page.getByRole("button",{name:"Refresh",exact:true})).toBeEnabled();
  const row = page.getByRole("list",{name:"Needs Attention records"}).getByRole("link").filter({hasText:"SOS-C02-FIXTURE-7200"});
  await row.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading",{name:"Medical Emergency",exact:true})).toBeVisible();
  await page.getByRole("navigation",{name:"Operator workspaces"}).getByRole("link",{name:"Overview",exact:true}).click();
  await expect(page.locator('#overview-title')).toBeVisible();
  await page.getByRole("link",{name:"View resources",exact:true}).click();
  await expect(page).toHaveURL(/\/resources$/);
  expect(observed.errors).toEqual([]); expect(observed.writes).toEqual([]);
});
