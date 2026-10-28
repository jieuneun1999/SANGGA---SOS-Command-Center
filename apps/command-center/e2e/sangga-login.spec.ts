import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { ADMIN_SESSION, installResQCityFixture } from "./fixtures";

async function openLogin(page: Page) {
  await installResQCityFixture(page, { operatorSession: null });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("operator-login")).toBeVisible();
  await page.getByRole("img", { name: "SANGGA Command Center", exact: true }).evaluate(async element => {
    await Promise.all(Array.from(element.querySelectorAll("img"), image => image.decode()));
  });
}

test("SANGGA settled login keeps one wordmark-aligned text column at five sizes", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await openLogin(page);
  const glyphBounds = await page.evaluate(async () => {
    const source = await (await fetch("/brand/sangga-wordmark.svg")).text();
    const svg = new DOMParser().parseFromString(source, "image/svg+xml").documentElement as unknown as SVGSVGElement;
    svg.style.cssText = "position:fixed;left:-10000px;top:0;visibility:hidden";
    document.body.append(svg);
    const glyphs = svg.getBBox(), viewport = svg.viewBox.baseVal;
    const inverse = svg.getCTM()!.inverse();
    let left = Infinity, right = -Infinity;
    for (const path of svg.querySelectorAll("path")) {
      const transform = inverse.multiply(path.getCTM()!);
      const length = path.getTotalLength();
      for (let index = 0; index <= 2048; index++) {
        const point = path.getPointAtLength(length * index / 2048);
        const transformed = new DOMPoint(point.x, point.y).matrixTransform(transform);
        left = Math.min(left, transformed.x); right = Math.max(right, transformed.x);
      }
    }
    const result = { glyphLeft: left, glyphRight: right, viewportLeft: viewport.x, viewportRight: viewport.x + viewport.width,
      conservativeGroupBox: { left: glyphs.x, right: glyphs.x + glyphs.width }, method: "2049 points per glyph path, transformed into SVG units" };
    svg.remove();
    return result;
  });
  expect(glyphBounds.glyphLeft).toBeGreaterThanOrEqual(glyphBounds.viewportLeft);
  expect(glyphBounds.glyphRight).toBeLessThanOrEqual(glyphBounds.viewportRight);
  const dialog = page.getByTestId("operator-login");
  await expect(dialog).toHaveAttribute("data-phase", "settled");
  await expect(page.getByLabel("Operator Username", { exact: true })).toBeFocused();
  await expect(page.getByText("Kasangga sa oras ng saklolo.", { exact: true })).toHaveAttribute("lang", "fil");
  await expect(page.getByText(/Realtime report coordination|Oracle-backed operational records/)).toHaveCount(0);
  await expect(dialog.getByRole("link")).toHaveCount(0);
  const out = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("login");
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, "glyph-bounds.json"), JSON.stringify(glyphBounds, null, 2));
  const geometry = [];
  for (const [width, height] of [[1920, 1080], [1680, 945], [1440, 900], [768, 1024], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const data = await dialog.evaluate((element, glyphs) => {
      const form = element.querySelector("form")!.getBoundingClientRect();
      const heading = element.querySelector("h2")!.getBoundingClientRect();
      const image = element.querySelector("[data-brand-lockup]")!.getBoundingClientRect();
      const descriptor = element.querySelector<HTMLElement>("[data-brand-descriptor]")!;
      const wordmark = element.querySelector("[data-brand-wordmark]")!.getBoundingClientRect();
      const visibleNameLeft = wordmark.x + (glyphs.glyphLeft - 194) * wordmark.width / 576;
      const copy = element.querySelector("[data-brand-copy]")!.getBoundingClientRect();
      const descriptorBounds = descriptor.getBoundingClientRect();
      const type = getComputedStyle(descriptor);
      const background = element.parentElement!;
      const copyLeftOffsets = Array.from(element.querySelectorAll<HTMLElement>("[data-brand-copy] h1, [data-brand-copy] p"), node => Math.abs(node.getBoundingClientRect().x - visibleNameLeft));
      return { copyLeftOffset: Math.abs(copy.x - visibleNameLeft), copyLeftOffsets, descriptor: { text: descriptor.textContent, size: type.fontSize, weight: type.fontWeight, tracking: type.letterSpacing, leftOffset: Math.abs(descriptorBounds.x - visibleNameLeft), clipped: descriptor.scrollWidth > descriptor.clientWidth }, overflow: background.scrollWidth > innerWidth, form: { x: form.x, y: form.y }, heading: { x: heading.x, y: heading.y }, logo: { x: image.x, y: image.y }, gradient: getComputedStyle(background, "::before").backgroundImage };
    }, glyphBounds);
    expect(data.overflow).toBe(false);
    expect(data.copyLeftOffset).toBeLessThan(1);
    for (const offset of data.copyLeftOffsets) expect(offset).toBeLessThan(1);
    expect(data.descriptor.text).toBe("Command Center");
    expect(data.descriptor.weight).toBe("500");
    expect(data.descriptor.leftOffset).toBeLessThan(1);
    expect(data.descriptor.clipped).toBe(false);
    const lockup = page.getByRole("img", { name: "SANGGA Command Center", exact: true });
    const lineBounds = await lockup.locator("[data-brand-line]").boundingBox();
    const brandBounds = await lockup.boundingBox();
    expect(Math.abs(lineBounds!.width - (glyphBounds.glyphRight - glyphBounds.glyphLeft) * brandBounds!.width / 770)).toBeLessThan(1);
    await expect(lockup.locator("[data-brand-line]")).toHaveCSS("opacity", "0.8");
    await expect(lockup.locator("[data-brand-line-sweep]")).toHaveCSS("opacity", "0");
    await expect(dialog.locator("[data-brand-copy]")).toHaveCSS("text-align", "left");
    expect(Math.abs(data.heading.x - data.form.x)).toBeLessThanOrEqual(1);
    expect(data.gradient.match(/radial-gradient/g)).toHaveLength(3);
    if (width > 900) {
      expect(data.form.x).toBeGreaterThan(width / 2);
      const button = await dialog.getByRole("button", { name: "Sign In", exact: true }).boundingBox();
      expect(button!.y + button!.height).toBeLessThan(height);
    }
    await page.screenshot({ path: path.join(out, `settled-${width}x${height}.png`) });
    if (width === 1920) await page.getByRole("img", { name: "SANGGA Command Center", exact: true }).screenshot({ path: path.join(out, "brand-lockup.png") });
    if (width < 900) {
      await dialog.getByRole("button", { name: "Sign In", exact: true }).scrollIntoViewIfNeeded();
      await expect(dialog.getByRole("button", { name: "Sign In", exact: true })).toBeInViewport();
      await page.screenshot({ path: path.join(out, "narrow-form.png") });
    }
    geometry.push({ width, height, ...data });
  }
  const axe = await new AxeBuilder({ page }).include('[data-testid="operator-login"]').analyze();
  expect(axe.violations).toEqual([]);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.getByLabel("Operator Username", { exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByLabel("Operator Username", { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Operator workspaces" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Close operator sign-in" })).toHaveCount(0);
  expect(errors).toEqual([]);
  await writeFile(path.join(out, "layout-accessibility.json"), JSON.stringify({ geometry, axeViolations: axe.violations.length, browserErrors: errors }, null, 2));
});

test("SANGGA icon assembles the centered wordmark then settles into its final position", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openLogin(page);
  const dialog = page.getByTestId("operator-login");
  await expect(dialog).toHaveAttribute("data-phase", "intro");
  await expect(page.getByLabel("Operator Username", { exact: true })).not.toBeFocused();
  const out = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("login");
  await mkdir(out, { recursive: true });
  const sample = async (time: number) => {
    await page.getByTestId("operator-login-background").evaluate((element, currentTime) => {
      for (const animation of element.getAnimations({ subtree: true })) { animation.pause(); animation.currentTime = currentTime; }
    }, time);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const bounds = await page.getByRole("img", { name: "SANGGA Command Center", exact: true }).boundingBox();
    return bounds!;
  };
  await sample(160);
  await expect(dialog.locator("[data-brand-symbol]")).toHaveCSS("opacity", "0");
  await expect(dialog.locator("[data-brand-name]")).toHaveCSS("opacity", "0");
  await page.screenshot({ path: path.join(out, "intro-atmospheric-lead-in.png") });
  const centered = await sample(770);
  const background = page.getByTestId("operator-login-background");
  const earlyAtmosphere = await background.evaluate(element => Number(getComputedStyle(element, "::before").opacity));
  expect(earlyAtmosphere).toBeLessThan(1);
  const mark = dialog.locator("[data-brand-symbol]");
  const name = dialog.locator("[data-brand-name]");
  const descriptor = dialog.locator("[data-brand-descriptor]");
  const markBounds = await mark.boundingBox();
  expect(Math.abs(markBounds!.x + markBounds!.width / 2 - 960)).toBeLessThan(1);
  await expect(name).toHaveCSS("opacity", "0");
  await expect(descriptor).toHaveCSS("opacity", "0");
  expect(Math.abs(centered.x + centered.width / 2 - 960)).toBeLessThan(1);
  expect(Math.abs(centered.y + centered.height / 2 - 540)).toBeLessThan(1);
  await page.screenshot({ path: path.join(out, "intro-centered.png") });
  await sample(1520);
  await expect(name).toHaveCSS("opacity", "1");
  await expect(descriptor).toHaveCSS("opacity", "0");
  await page.screenshot({ path: path.join(out, "intro-sangga-before-descriptor.png") });
  await sample(1820);
  const line = dialog.locator("[data-brand-line]");
  await expect(line).toHaveCSS("opacity", "1");
  await expect(line).toHaveCSS("transform", "matrix(1, 0, 0, 2, 0, 0)");
  await expect(dialog.locator("[data-brand-line-fill]")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
  const lineBounds = await line.boundingBox();
  const descriptorBounds = await descriptor.boundingBox();
  expect(lineBounds!.y + lineBounds!.height).toBeLessThan(descriptorBounds!.y);
  const sweep = dialog.locator("[data-brand-line-sweep]");
  expect(await sweep.evaluate(element => Number(getComputedStyle(element).opacity))).toBeGreaterThan(0);
  const sweepBounds = await sweep.boundingBox();
  expect(sweepBounds!.x).toBeGreaterThan(lineBounds!.x);
  expect(sweepBounds!.x).toBeLessThan(lineBounds!.x + lineBounds!.width);
  await page.screenshot({ path: path.join(out, "intro-underline-full.png") });
  const full = await sample(2160);
  await expect(name).toHaveCSS("opacity", "1");
  await expect(descriptor).toHaveCSS("opacity", "1");
  const assembledMark = await mark.boundingBox();
  expect(assembledMark!.x).toBeLessThan(markBounds!.x);
  expect(Math.abs(full.x - centered.x)).toBeLessThan(1);
  await expect(line).toHaveCSS("opacity", "0.8");
  await expect(sweep).toHaveCSS("opacity", "0");
  expect(await background.evaluate(element => Number(getComputedStyle(element, "::before").opacity))).toBeGreaterThan(earlyAtmosphere);
  await page.screenshot({ path: path.join(out, "intro-progress-full.png") });
  const midway = await sample(2620);
  expect(midway.x).toBeLessThan(centered.x);
  await page.screenshot({ path: path.join(out, "intro-moving.png") });
  const dividerOpacity = () => dialog.locator("section").first().evaluate(element => Number(getComputedStyle(element, "::after").opacity));
  expect(await dividerOpacity()).toBe(0);
  await sample(2920);
  expect(await dividerOpacity()).toBeGreaterThan(0);
  expect(await dividerOpacity()).toBeLessThan(1);
  await page.screenshot({ path: path.join(out, "intro-divider-fading.png") });
  await background.evaluate(element => { for (const animation of element.getAnimations({ subtree: true })) animation.play(); });
  await expect(dialog).toHaveAttribute("data-phase", "settled");
  await expect(page.getByLabel("Operator Username", { exact: true })).toBeFocused();
  const finalBounds = await page.getByRole("img", { name: "SANGGA Command Center", exact: true }).boundingBox();
  expect(finalBounds!.x).toBeLessThan(midway.x);
  expect(await dialog.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(line).toHaveCSS("opacity", "0.8");
  await expect(sweep).toHaveCSS("opacity", "0");
  expect(await dividerOpacity()).toBe(1);
  expect(await background.evaluate(element => getComputedStyle(element, "::before").opacity)).toBe("1");
  await page.screenshot({ path: path.join(out, "intro-final.png") });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveAttribute("data-phase", "settled");
  await page.keyboard.press("Escape");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(dialog).toHaveAttribute("data-phase", "intro");
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveAttribute("data-phase", "settled");
  await writeFile(path.join(out, "motion.json"), JSON.stringify({ centered, midway, finalBounds, controlledFrameSampling: true, durationMs: 3300, leadInMs: 320, logoMovementMs: 896, singleUnderlineSweep: true, progressRepresents: "Brand introduction only", replayAfterReopen: false, replayAfterReload: true }, null, 2));
});

test("SANGGA intro supports Enter, pointer, Escape and preference changes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openLogin(page);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("operator-login")).toHaveAttribute("data-phase", "settled");
  await expect(page.getByLabel("Operator Username", { exact: true })).toBeFocused();
  for (const action of ["pointer", "preference", "escape", "resize"]) {
    await page.keyboard.press("Escape");
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("operator-login")).toHaveAttribute("data-phase", "intro");
    if (action === "pointer") await page.getByTestId("operator-login").click({ position: { x: 20, y: 20 } });
    if (action === "preference") await page.emulateMedia({ reducedMotion: "reduce" });
    if (action === "escape") {
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("operator-login")).toHaveAttribute("data-phase", "settled");
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
    if (action === "resize") await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByTestId("operator-login")).toHaveAttribute("data-phase", "settled");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
});

test("SANGGA retains validation, error/loading states, login session and sign-out", async ({ page }, info) => {
  await openLogin(page);
  let loginCalls = 0;
  let variant: "invalid" | "forbidden" | "held" | "success" = "invalid";
  let release: (() => void) | undefined;
  let lastPayload: unknown;
  await page.route("**/api/auth/login", async route => {
    const request = route.request();
    const headers = { "access-control-allow-origin": request.headers().origin || "http://127.0.0.1:3100", "access-control-allow-headers": "Accept, Content-Type, Authorization", "access-control-allow-methods": "POST, OPTIONS" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    loginCalls++;
    lastPayload = request.postDataJSON();
    if (variant === "held") await new Promise<void>(resolve => { release = resolve; });
    const status = variant === "invalid" ? 401 : variant === "forbidden" ? 403 : 200;
    await route.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(status === 200 ? ADMIN_SESSION : { message: status === 401 ? "Invalid operator credentials." : "Operator access is not permitted." }) });
  });
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  expect(loginCalls).toBe(0);
  await page.getByLabel("Operator Username", { exact: true }).fill("synthetic-ui-operator");
  await page.getByLabel("Password", { exact: true }).fill("synthetic-ui-only");
  await page.getByRole("button", { name: "Show password", exact: true }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password", exact: true }).click();
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByTestId("operator-login").getByRole("alert")).toContainText("Operator authentication is required.");
  variant = "forbidden";
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByTestId("operator-login").getByRole("alert")).toContainText("This operator role cannot perform that action.");
  variant = "held";
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(page.getByRole("button", { name: "Signing in…" })).toBeDisabled();
  await expect(page.getByLabel("Operator Username", { exact: true })).toBeDisabled();
  await expect.poll(() => Boolean(release)).toBe(true);
  release!();
  await expect(page.getByTestId("operator-login")).toHaveCount(0);
  expect(lastPayload).toEqual({ username: "synthetic-ui-operator", password: "synthetic-ui-only" });
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  await expect(page.getByTestId("top-status-bar").getByRole("img", { name: "SANGGA Command Center", exact: true })).toHaveAttribute("data-brand-lockup", "true");
  await expect(page).toHaveTitle("SANGGA Command Center | Quezon City");
  await expect(page.locator('link[rel="icon"][href="/brand/sangga-mark.svg"]')).toHaveCount(1);
  await expect(page.getByText("ResQCity", { exact: true })).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem("resqcity.command-center.operator-session") || "null"));
  expect(stored).toEqual(ADMIN_SESSION);
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('[data-presentation="landing"]')) document.documentElement.dataset.loginFlashed = "true";
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  expect(await page.locator("html").getAttribute("data-login-flashed")).toBeNull();
  expect(loginCalls).toBe(3);
  await page.getByRole("link", { name: "Incidents", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByTestId("operator-login")).toHaveAttribute("data-presentation", "landing");
  await expect(page.getByRole("button", { name: "Operator access", exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("resqcity.command-center.operator-session"))).toBeNull();
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  const out = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("login");
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, "authentication.json"), JSON.stringify({ fixtureOnly: true, realCredentialsUsed: false, actualBackendWrites: 0, loginCalls, emptyBlocked: true, invalid401: true, forbidden403: true, loading: true, sessionSurvivesReload: true, signOutClearsSession: true }, null, 2));
});

test("SANGGA is the default entry on direct workspace links and bypasses motion on narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await installResQCityFixture(page, { operatorSession: null });
  await page.goto("/incidents");
  await expect(page.getByTestId("operator-login")).toHaveAttribute("data-presentation", "landing");
  await expect(page.getByTestId("operator-login")).toHaveAttribute("data-phase", "settled");
  await expect(page.locator("#incidents-title")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Operator workspaces" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/incidents$/);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("operator-login")).toBeVisible();
});
