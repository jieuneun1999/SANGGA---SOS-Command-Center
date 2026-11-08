import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { installResQCityFixture } from "./fixtures";

test("C01 keeps fast pans interactive while new geographic tiles arrive", async ({ page }) => {
  await installResQCityFixture(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  let releaseTiles!: () => void;
  let pendingTiles = 0;
  const tilesReleased = new Promise<void>((resolve) => { releaseTiles = resolve; });
  await page.route(/https:\/\/tiles\.openfreemap\.org\/.*\.pbf$/, async (route) => {
    if (!route.request().url().includes("/fonts/")) {
      pendingTiles++;
      await tilesReleased;
    }
    await route.continue();
  });
  try {
    const box = (await page.locator("canvas.maplibregl-canvas").boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.6, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => pendingTiles).toBeGreaterThan(0);
    await expect(page.getByText("Loading map detail…", { exact: true })).toBeVisible();
    await expect(page.locator('[data-camera-latitude]')).toHaveAttribute("aria-hidden", "false");
    await expect(page.getByRole("button", { name: "Zoom in", exact: true })).toBeEnabled();
    await expect(page.locator('[data-map-loading-state="ready"]')).toHaveCSS("visibility", "hidden");
  } finally {
    releaseTiles();
  }
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Loading map detail…", { exact: true })).toBeHidden();
});

test("C01 reveals the initial map only after tiles and layout have settled", async ({ page }, testInfo) => {
  if (process.env.RESQCITY_LIVE_READONLY === "1") {
    await page.route("**/api/**", (route) => ["GET", "OPTIONS"].includes(route.request().method()) ? route.continue() : route.abort());
  } else {
    await installResQCityFixture(page);
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let releaseTiles!: () => void;
  const tilesReleased = new Promise<void>((resolve) => { releaseTiles = resolve; });
  await page.route(/https:\/\/tiles\.openfreemap\.org\/.*\.pbf$/, async (route) => {
    if (!route.request().url().includes("/fonts/")) await tilesReleased;
    await route.continue();
  });
  await page.addInitScript(() => {
    const state = window as typeof window & { firstMapReveal?: string | null; mapReveal?: { animation: string; duration: string; filter: string } };
    const observer = new MutationObserver(() => {
      const map = document.querySelector('[data-camera-latitude][aria-hidden="false"]');
      if (!map) return;
      state.firstMapReveal = map.getAttribute("data-map-idle");
      const style = getComputedStyle(map);
      state.mapReveal = { animation: style.animationName, duration: style.animationDuration, filter: style.filter };
      observer.disconnect();
    });
    observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-hidden"] });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loader = page.locator('[data-map-loading-state="initializing"]');
  await expect(loader).toBeVisible();
  await expect(loader).toContainText("Preparing the operations map");
  await expect(page.locator('[data-camera-latitude]')).toHaveAttribute("aria-hidden", "true");
  const loadingAnimation = () => loader.locator('span[aria-hidden="true"]').evaluate((signal) => getComputedStyle(signal, "::after").animationName);
  expect(await loadingAnimation()).toContain("map-loading-turn");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await loadingAnimation()).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const out = process.env.RESQCITY_C01_EVIDENCE_DIR ?? testInfo.outputPath("c01-convergence");
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: path.join(out, process.env.RESQCITY_LIVE_READONLY === "1" ? "map-loader-live-private.png" : "map-loader.png") });
  releaseTiles();
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  const firstRevealIdle = await page.evaluate(() => (window as typeof window & { firstMapReveal?: string | null }).firstMapReveal);
  await testInfo.attach("initial-map-readiness", { body: JSON.stringify({ firstRevealIdle }), contentType: "application/json" });
  expect(firstRevealIdle).toBe("true");
  const reveal = await page.evaluate(() => (window as typeof window & { mapReveal?: { animation: string; duration: string; filter: string } }).mapReveal);
  expect(reveal?.animation).toContain("map-reveal");
  expect(reveal?.duration).toBe("0.42s");
  expect(reveal?.filter).toContain("blur(");
  await expect(page.locator('[data-camera-latitude]')).toHaveCSS("filter", "none");
  await writeFile(path.join(out, "map-reveal-verification.json"), JSON.stringify({ firstRevealIdle, reveal, afterRevealFilter: "none" }, null, 2));
  await expect(page.locator('[data-map-loading-state="ready"]')).toHaveCSS("visibility", "hidden");
});

test("C01 markers stay anchored while dragging with motion enabled", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await installResQCityFixture(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-map-idle="true"]')).toBeVisible({ timeout: 60_000 });
  const canvas = page.locator("canvas.maplibregl-canvas");
  const box = (await canvas.boundingBox())!;
  await page.evaluate(() => {
    const frames: { error: number; inline: string }[] = [];
    const state = window as typeof window & { markerSamples: typeof frames; markerSampling: boolean };
    state.markerSamples = frames;
    state.markerSampling = true;
    const started = performance.now();
    const sample = () => {
      for (const marker of document.querySelectorAll<HTMLElement>(".maplibregl-marker")) {
        const translated = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(marker.style.transform);
        if (!translated) continue;
        const actual = new DOMMatrixReadOnly(getComputedStyle(marker).transform);
        const expectedX = Number(translated[1]) - marker.offsetWidth / 2;
        const expectedY = Number(translated[2]) - marker.offsetHeight / 2;
        frames.push({ error: Math.hypot(actual.m41 - expectedX, actual.m42 - expectedY), inline: marker.style.transform });
      }
      if (state.markerSampling && performance.now() - started < 30_000) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.65, { steps: 30 });
  await page.mouse.up();
  const result = await page.evaluate(() => {
    const state = window as typeof window & { markerSamples: { error: number; inline: string }[]; markerSampling: boolean };
    state.markerSampling = false;
    return { samples: state.markerSamples.length, positions: new Set(state.markerSamples.map((frame) => frame.inline)).size,
      maxErrorPx: Math.max(...state.markerSamples.map((frame) => frame.error)) };
  });
  await testInfo.attach("marker-anchor-measurement", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
  expect(result.samples).toBeGreaterThan(20);
  expect(result.positions).toBeGreaterThan(10);
  expect(result.maxErrorPx).toBeLessThan(1.5);

  const received = page.getByRole("button", { name: "FLOOD SOS SOS-E2E-7001; received", exact: true });
  const verified = page.getByRole("button", { name: "MED SOS SOS-E2E-7002; verified", exact: true });
  const pulse = await received.evaluate((marker) => ({
    animation: getComputedStyle(marker, "::before").animationName,
    duration: getComputedStyle(marker, "::before").animationDuration,
    iterations: getComputedStyle(marker, "::before").animationIterationCount,
    symbolOpacity: getComputedStyle(marker).opacity,
    positionTransition: getComputedStyle(marker).transitionProperty,
  }));
  expect(pulse.animation).toContain("marker-pulse");
  expect(pulse.duration).toBe("3s");
  expect(pulse.iterations).toBe("infinite");
  expect(pulse.symbolOpacity).toBe("1");
  expect(pulse.positionTransition).not.toContain("transform");
  expect(await verified.evaluate((marker) => getComputedStyle(marker, "::before").animationName)).toBe("none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await received.evaluate((marker) => getComputedStyle(marker, "::before").animationName)).toBe("none");
  await expect(page.locator('[data-camera-latitude]')).toHaveCSS("animation-name", "none");
  await expect(page.locator('[data-camera-latitude]')).toHaveCSS("filter", "none");
  const out = process.env.RESQCITY_C01_EVIDENCE_DIR ?? testInfo.outputPath("c01-convergence");
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, "marker-motion-verification.json"), JSON.stringify({
    synthetic: true, realTiles: true, normalMotionDrag: result, receivedHalo: pulse,
    verifiedHalo: "none", reducedMotionHalo: "none", apiWritesAllowed: false,
  }, null, 2));
});

test("C01 preserves real-map interactions and fits the review viewports", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await installResQCityFixture(page);
  const errors: string[] = [];
  const consoleErrors: string[] = [];
  const writes: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/") && !["GET", "OPTIONS"].includes(request.method())) {
      writes.push(`${request.method()} ${new URL(request.url()).pathname}`);
    }
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const map = page.getByTestId("live-operations-map");
  const queue = page.getByTestId("live-operations-queue");
  const inspector = page.getByTestId("live-operations-inspector");
  const camera = page.locator("[data-camera-latitude]");
  const idleMap = page.locator('[data-map-idle="true"]');
  await expect(idleMap).toBeVisible({ timeout: 60_000 });

  await queue.getByRole("button", { name: /Medical Emergency.*SOS-E2E-7002/ }).click();
  await expect(inspector).toContainText("Loyola Heights");
  await expect(camera).toHaveAttribute("data-camera-latitude", "14.650900");
  await expect(camera).toHaveAttribute("data-camera-longitude", "121.043100");
  await expect(camera).toHaveAttribute("data-camera-pitch", "0.00");
  const medicalMarker = map.getByRole("button", { name: "MED SOS SOS-E2E-7002; verified", exact: true });
  await expect(medicalMarker).toHaveAttribute("aria-current", "true");
  await medicalMarker.hover();
  await expect(medicalMarker).toHaveAttribute("title", "MED · SOS-E2E-7002");
  await expect(inspector).toContainText("SOS-E2E-7002");

  const normalWidth = (await map.boundingBox())!.width;
  const inspectorWidth = (await inspector.boundingBox())!.width;
  await page.getByRole("button", { name: "Focus map", exact: true }).click();
  // The map absorbs the inspector column and its 12 px V4 gutter.
  await expect.poll(async () => (await map.boundingBox())!.width).toBe(normalWidth + inspectorWidth + 12);
  await expect(inspector).toBeHidden();
  await expect(camera).toHaveAttribute("data-camera-latitude", "14.650900");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("button", { name: "Switch to perspective view", exact: true }).click();
  await expect(camera).toHaveAttribute("data-camera-pitch", "30.00");
  await expect(camera).toHaveAttribute("data-camera-bearing", "0.00");
  await expect(idleMap).toBeVisible();
  const out = process.env.RESQCITY_C01_EVIDENCE_DIR ?? testInfo.outputPath("c01-convergence");
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: path.join(out, "perspective-1920x1080.png"), fullPage: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(camera).toHaveAttribute("data-camera-pitch", "0.00");
  await expect(page.getByRole("button", { name: "Switch to perspective view", exact: true })).toBeDisabled();
  await expect(page.locator('[data-map-mode="2d"]')).toBeVisible();
  await page.screenshot({ path: path.join(out, "focus-map-1920x1080.png"), fullPage: true });
  await page.getByRole("button", { name: "Show report panel", exact: true }).click();
  await expect(inspector).toBeVisible();

  await page.getByRole("searchbox", { name: "Search SOS reports" }).fill("Pansol");
  await expect(queue.getByRole("button", { name: /SOS-E2E-/ })).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Search SOS reports" }).fill("unmatched-query");
  await expect(queue.getByText("No matching reports", { exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search SOS reports" }).fill("");
  await queue.getByRole("button", { name: "Received 1", exact: true }).click();
  await expect(queue.getByRole("button", { name: /SOS-E2E-/ })).toHaveCount(1);
  await queue.getByRole("button", { name: "All reports 2", exact: true }).click();
  await expect(queue.getByRole("button", { name: /SOS-E2E-/ })).toHaveCount(2);
  await page.getByRole("checkbox", { name: "Hospitals", exact: true }).uncheck();
  await expect(map.getByRole("img", { name: /Quezon City General Hospital/ })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Hospitals", exact: true }).check();
  await expect(map.getByRole("img", { name: /Quezon City General Hospital/ })).toHaveCount(1);
  await inspector.getByRole("button", { name: "OPEN OPERATIONS", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Operations", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Operations", exact: true })).toBeHidden();
  await inspector.getByRole("button", { name: "View on map", exact: true }).click();
  await expect(camera).toHaveAttribute("data-camera-latitude", "14.650900");
  await page.getByRole("button", { name: "Recenter Quezon City map", exact: true }).click();
  await expect(camera).toHaveAttribute("data-camera-latitude", "14.676000");
  await map.getByRole("button", { name: "FLOOD SOS SOS-E2E-7001; received", exact: true }).click();
  await expect(inspector).toContainText("SOS-E2E-7001");
  await expect(camera).toHaveAttribute("data-camera-latitude", "14.676800");
  await expect(camera).toHaveAttribute("data-camera-longitude", "121.056400");
  await queue.getByRole("button", { name: /Medical Emergency.*SOS-E2E-7002/ }).click();
  await page.getByRole("button", { name: "Recenter Quezon City map", exact: true }).click();
  await expect(camera).toHaveAttribute("data-camera-latitude", "14.676000");

  const measurements = [];
  // SANGGA Command V4: content width minus 12 px padding each side, the queue and inspector columns (340/380, 304/332, 256/stacked) and 12 px gutters.
  for (const [width, height, mapWidth, mapHeight] of [[1920, 1080, 1076, 948], [1680, 945, 836, 813], [1440, 900, 680, 768], [1024, 768, 656, 656]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => (await map.boundingBox())!.width).toBe(mapWidth);
    await expect.poll(async () => (await map.boundingBox())!.height).toBe(mapHeight);
    await expect(idleMap).toBeVisible({ timeout: 60_000 });
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    measurements.push(await page.evaluate(() => {
      const rect = (id: string) => {
        const box = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      };
      return { viewport: { width: innerWidth, height: innerHeight }, map: rect("live-operations-map"),
        queue: rect("live-operations-queue"), inspector: rect("live-operations-inspector"),
        overflow: document.documentElement.scrollWidth > innerWidth };
    }));
    expect(measurements.at(-1)!.overflow).toBe(false);
    await page.screenshot({ path: path.join(out, `after-${width}x${height}.png`), fullPage: true });
  }
  await page.getByRole("link", { name: "Report details", exact: true }).click();
  await expect(page.getByRole("heading", { name: "SELECTED REPORT", exact: true })).toBeInViewport();
  await inspector.getByRole("button", { name: "View on map", exact: true }).focus();
  await expect(inspector.getByRole("button", { name: "View on map", exact: true })).toBeInViewport();
  await page.screenshot({ path: path.join(out, "narrow-report-details-1024x768.png"), fullPage: true });
  await inspector.getByRole("button", { name: "View on map", exact: true }).click();
  await expect(map).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1680, height: 945 });
  const accessibility = await new AxeBuilder({ page })
    .exclude("canvas.maplibregl-canvas")
    .exclude(".maplibregl-ctrl-attrib")
    .exclude('.maplibregl-map[aria-hidden="true"]')
    .analyze();
  const severe = accessibility.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
  await writeFile(path.join(out, "browser-verification.json"), JSON.stringify({
    synthetic: true, realTiles: true, mapFocusWidth: normalWidth + 320, measurements,
    errors, consoleErrors, writes, accessibility: { severeViolations: severe, incomplete: accessibility.incomplete.map((item) => item.id) },
  }, null, 2));
  expect(errors).toEqual([]);
  expect(consoleErrors.filter((message) => message.includes("[ResQCity] MapLibre error"))).toEqual([]);
  expect(writes).toEqual([]);
  expect(severe).toEqual([]);
});
