import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { installResQCityFixture } from "./fixtures";

test("signed-in reload replays SANGGA without showing a login form or losing the route", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await installResQCityFixture(page);
  await page.goto("/overview");
  const introduction = page.getByTestId("session-introduction");
  await expect(introduction).toBeVisible();
  await expect(page.getByTestId("operator-login")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(introduction).toBeHidden();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  const headerDescriptor = page.getByTestId("top-status-bar").locator("[data-brand-descriptor]");
  await expect(headerDescriptor).toHaveText("Command Center");
  await expect(headerDescriptor).toHaveCSS("font-weight", "500");
  await expect(headerDescriptor).toHaveCSS("text-align", "left");
  await expect(page.getByTestId("top-status-bar").locator("[data-brand-line-sweep]")).toHaveCSS("opacity", "0");
  expect(await headerDescriptor.evaluate(node => node.scrollWidth > node.clientWidth)).toBe(false);
  const headerOut = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("motion");
  await mkdir(headerOut, { recursive: true });
  await page.getByTestId("top-status-bar").screenshot({ path: path.join(headerOut, "header-lockup.png") });
  await page.reload();
  await expect(introduction).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(introduction).toBeHidden();
  await expect(page).toHaveURL(/\/overview$/);
  await page.getByRole("link", { name: "Incidents", exact: true }).click();
  await expect(page).toHaveURL(/\/incidents$/);
  await expect(introduction).toBeHidden();
  await expect(page.getByTestId("workspace-content")).toHaveAttribute("data-phase", "ready");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByTestId("operator-login")).toHaveAttribute("data-phase", "settled");
  const out = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("motion");
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, "restored-session.json"), JSON.stringify({ fixtureOnly: true, reloadReplaysIntro: true, routePreserved: true, loginFormMounted: false, routineNavigationReplaysIntro: false }, null, 2));
});

test("workspace changes exit and enter, rapid choices settle, and Back and reduced motion work", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await installResQCityFixture(page);
  await page.goto("/overview");
  await expect(page.getByTestId("session-introduction")).toBeVisible();
  await page.keyboard.press("Enter");
  const main = page.getByTestId("workspace-content");
  await expect(main).toHaveAttribute("data-phase", "ready");
  await page.evaluate(() => {
    const target = document.querySelector('[data-testid="workspace-content"]')!;
    (window as unknown as { motionPhases: string[] }).motionPhases = [];
    new MutationObserver(() => {
      (window as unknown as { motionPhases: string[] }).motionPhases.push(target.getAttribute("data-phase")!);
    }).observe(target, { attributes: true, attributeFilter: ["data-phase"] });
  });
  await page.getByRole("link", { name: "Incidents", exact: true }).click();
  await expect(page).toHaveURL(/\/incidents$/);
  await expect(main).toHaveAttribute("data-phase", "ready");
  const phases = await page.evaluate(() => (window as unknown as { motionPhases: string[] }).motionPhases);
  expect(phases).toContain("exiting");
  expect(phases).toContain("entering");
  await page.evaluate(() => {
    const links = document.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Operator workspaces"] a');
    links[1].click();
    links[2].click();
  });
  await expect(main).toHaveAttribute("data-phase", "ready");
  await expect(page).toHaveURL(/\/incidents$/);
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/incidents$/);
  await expect(main).toHaveAttribute("data-phase", "ready");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(main).toHaveCSS("opacity", "1");
  expect(await main.evaluate(element => element.getAnimations().length)).toBe(0);
  const out = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("motion");
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: path.join(out, "workspace-overview.png") });
  await writeFile(path.join(out, "workspace-transitions.json"), JSON.stringify({ fixtureOnly: true, phases, exitMs: 120, entranceMs: 220, rapidCancellation: true, browserBack: true, reducedMotion: true }, null, 2));
});

test("navy atmosphere moves behind crisp content and supports pause and reduced motion", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await installResQCityFixture(page, { operatorSession: null });
  await page.goto("/");
  await expect(page.getByTestId("operator-login")).toHaveAttribute("data-phase", "intro");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("operator-login")).toHaveAttribute("data-phase", "settled");
  const background = page.getByTestId("operator-login-background");
  const style = () => background.evaluate(element => {
    const css = getComputedStyle(element, "::before");
    return { transform: css.transform, filter: css.filter, duration: css.animationDuration, state: css.animationPlayState };
  });
  const initial = await style();
  expect(initial.duration).toBe("16s");
  expect(initial.filter).toBe("none");
  await page.getByRole("button", { name: "Pause background motion", exact: true }).click();
  await expect(background).toHaveAttribute("data-paused", "true");
  expect((await style()).state).toBe("paused");
  await page.getByRole("button", { name: "Resume background motion", exact: true }).click();
  expect((await style()).state).toBe("running");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect((await style()).state).toBe("paused");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await background.evaluate(element => getComputedStyle(element, "::before").animationName)).toBe("none");
  const out = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("motion");
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, "atmosphere.json"), JSON.stringify({ initial, manualPause: true, hiddenDocumentPause: true, reducedMotion: true, runtimeBlur: false, fixtureOnly: true }, null, 2));
});

test("Live Operations skeleton follows the actual snapshot request", async ({ page }, info) => {
  await installResQCityFixture(page);
  let release = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/operations/snapshot", async route => {
    if (route.request().method() === "GET") await pending;
    await route.fallback();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  try {
    await expect(page.getByRole("status", { name: "Loading operations snapshot", exact: true })).toBeVisible();
    const out = process.env.RESQCITY_LOGIN_EVIDENCE_DIR ?? info.outputPath("motion");
    await mkdir(out, { recursive: true });
    await page.screenshot({ path: path.join(out, "actual-snapshot-loading.png") });
  } finally { release(); }
  await expect(page.getByRole("status", { name: "Loading operations snapshot", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Medical Emergency/ }).first()).toBeVisible();
});
