import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import {
  ADMIN_SESSION,
  DISPATCHER_SESSION,
  installResQCityFixture,
} from "./fixtures";

test("Administrator accesses /admin tabs, passes accessibility, and never leaks password on reset", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "live-operations-1680");
  await installResQCityFixture(page, { operatorSession: ADMIN_SESSION });

  await page.route("**/api/admin/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = {
      "access-control-allow-origin": request.headers().origin || "http://localhost:3100",
      "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
      "access-control-allow-headers":
        "Accept, Authorization, Content-Type, Idempotency-Key, X-Correlation-Id",
    };
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers });
    }
    if (request.method() === "PATCH" && url.pathname === `/api/admin/staff/${ADMIN_SESSION.user.userId}`) {
      return route.fulfill({
        status: 409,
        contentType: "application/json",
        headers,
        body: JSON.stringify({ message: "Cannot disable the last active administrator." }),
      });
    }
    if (request.method() === "POST" && url.pathname === `/api/admin/staff/${DISPATCHER_SESSION.user.userId}/reset-password`) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        headers,
        body: JSON.stringify({
          userId: DISPATCHER_SESSION.user.userId,
          resetAt: "2026-09-21T10:05:00.000Z",
          status: "ok",
        }),
      });
    }
    return route.fallback();
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const topBar = page.getByTestId("top-status-bar");
  await expect(topBar).toContainText("Administrator");
  const adminLink = topBar.getByRole("link", { name: "Administration", exact: true });
  await expect(adminLink).toHaveAttribute("href", "/admin");
  await adminLink.click();

  const adminSection = page.locator('section[aria-labelledby="admin-title"]');
  await expect(page.locator("#admin-title")).toHaveText("Administration");
  await expect(page.getByText("@e2e-dispatcher")).toBeVisible();

  // Verify 409 conflict surfacing on staff mutation
  await page.getByLabel("Status").nth(1).selectOption("DISABLED");
  await page.getByRole("button", { name: "Save account changes", exact: true }).click();
  await expect(adminSection.getByRole("alert")).toContainText("Cannot disable the last active administrator.");

  // Verify password reset clears inputs and never displays plaintext secret
  await page.getByRole("button", { name: /E2E Dispatcher/ }).click();
  const secretValue = "RotateSecret#2026";
  await page.getByLabel("New password *", { exact: true }).fill(secretValue);
  await page.getByLabel("Confirm password *", { exact: true }).fill(secretValue);
  await page.getByRole("button", { name: "Reset password & revoke tokens", exact: true }).click();
  await expect(adminSection.getByRole("status")).toContainText("Password reset for @e2e-dispatcher");
  await expect(page.getByLabel("New password *", { exact: true })).toHaveValue("");
  await expect(page.locator("body")).not.toContainText(secretValue);

  // Check Master Data & Audit tabs
  await page.getByRole("tab", { name: "Resource Master Data" }).click();
  await expect(page.getByRole("button", { name: /TEAM-E2E-01/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Edit team TEAM-E2E-01" })).toBeVisible();
  await page.getByRole("button", { name: /Stock Movements/ }).click();
  await expect(page.getByRole("button", { name: "Receive stock", exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Administrative Audit" }).click();
  await expect(page.getByText("STAFF_USER #9902").first()).toBeVisible();

  const axe = await new AxeBuilder({ page }).analyze();
  const severe = axe.violations.filter(
    (item) => item.impact === "critical" || item.impact === "serious",
  );
  expect(severe).toEqual([]);
});

test("Dispatcher sees Dispatcher role, hides Administration link, and gets 403 block on /admin", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "live-operations-1680");
  await installResQCityFixture(page, { operatorSession: DISPATCHER_SESSION });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const topBar = page.getByTestId("top-status-bar");
  await expect(topBar).toContainText("Dispatcher");
  await expect(topBar.getByRole("link", { name: "Administration", exact: true })).toHaveCount(0);

  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#admin-forbidden-title")).toContainText(
    "403 · Administrator access required",
  );
  await expect(page.getByRole("link", { name: "Return to Live Operations", exact: true })).toHaveAttribute(
    "href",
    "/",
  );
  await expect(page.getByRole("tab", { name: "Staff Accounts" })).toHaveCount(0);
});

test("Operations Drawer displays advisory intelligence, separate authority badges, and pre-fills team without auto-dispatching", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "live-operations-1680");
  await installResQCityFixture(page, { operatorSession: ADMIN_SESSION });
  const writes: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.includes("/api/") && !["GET", "OPTIONS"].includes(request.method())) {
      writes.push(`${request.method()} ${new URL(url).pathname}`);
    }
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "OPEN OPERATIONS", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Operations", exact: true });
  await expect(drawer).toBeVisible();

  const apiGets: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/") && request.method() === "GET") apiGets.push(new URL(request.url()).pathname);
  });

  await expect(drawer.getByRole("tab", { name: "Assessment" })).toHaveAttribute("aria-selected", "true");
  await expect(drawer).toContainText("Automated Assessment (Advisory)");
  await expect(drawer).toContainText("Human Verification");
  await expect(drawer).toContainText("Approved Dispatch");
  await expect(drawer).toContainText("sangga-verify-v2.0.0");
  await expect(drawer).toContainText("deepseek/deepseek-v4.1-flash");
  await expect(drawer).toContainText("Deterministic urgency");
  await expect(drawer).toContainText("AI suggested priority");
  await expect(drawer).toContainText("Committed incident priority");
  await expect(drawer.getByText("Rule checks", { exact: false })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Run Direct Assessment", exact: true })).toBeHidden();
  await testInfo.attach("drawer-assessment", { body: await drawer.screenshot(), contentType: "image/png" });

  const getsBeforeTabs = apiGets.length;
  await drawer.getByRole("tab", { name: "Evidence" }).click();
  await expect(drawer).toContainText("Open-Meteo");
  await expect(drawer).toContainText("GloFAS");
  await expect(drawer).toContainText("GDACS");
  await expect(drawer).toContainText("NO_MATCHING_ALERT");
  await expect(drawer).toContainText("QC DRRMO Flood SOP");
  await expect(drawer).toContainText("Academic Adaptation");
  await testInfo.attach("drawer-evidence", { body: await drawer.screenshot(), contentType: "image/png" });
  await drawer.getByRole("tab", { name: "Dispatch" }).click();
  await testInfo.attach("drawer-dispatch", { body: await drawer.screenshot(), contentType: "image/png" });
  await drawer.getByRole("tab", { name: "Assessment" }).click();
  expect(apiGets.slice(getsBeforeTabs).filter((path) => path.includes("/intelligence/")), "Tab switches must not refetch intelligence").toEqual([]);

  const teamCandidate = drawer.getByRole("button", { name: /TEAM #4101 · Pansol Response Unit/ });
  await expect(teamCandidate).toBeVisible();
  await teamCandidate.click();
  await expect(drawer.getByRole("tab", { name: "Dispatch" })).toHaveAttribute("aria-selected", "true");
  await expect(drawer).toContainText("Advisory candidate Pansol Response Unit pre-filled");
  await drawer.getByRole("tab", { name: "Assessment" }).click();
  await expect(teamCandidate).toHaveAttribute("aria-pressed", "true");

  for (const [width, height] of [
    [1920, 1080],
    [1680, 945],
    [1440, 900],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    const hasDrawerOverflow = await drawer.evaluate((el) => {
      const body = el.querySelector<HTMLElement>('[class*="drawerBody"]') ?? el;
      return body.scrollWidth > body.clientWidth + 1;
    });
    expect(hasDrawerOverflow, `Operations Drawer overflowed horizontally at ${width}x${height}`).toBe(
      false,
    );
  }

  expect(writes).toEqual([]);
});

test("Operations Drawer surfaces active lease concurrency notice on alreadyProcessing direct fallback", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "live-operations-1680");
  await installResQCityFixture(page, { operatorSession: ADMIN_SESSION });

  await page.route("**/api/intelligence/reports/*/run-once", async (route) => {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": request.headers().origin || "http://localhost:3100",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers":
        "Accept, Authorization, Content-Type, Idempotency-Key, X-Correlation-Id",
    };
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers,
      body: JSON.stringify({
        executionMode: "DIRECT_FALLBACK",
        deduplicated: true,
        alreadyProcessing: true,
        workItem: {
          workItemId: 8001,
          workKey: "sos-assess:7001",
          sosReportId: 7001,
          statusCode: "PROCESSING",
          attemptCount: 1,
          maxAttempts: 3,
          leaseToken: "lease-e2e-1",
          leaseOwner: "n8n-worker",
          leaseExpiresAt: "2026-09-21T10:05:00.000Z",
          nextRetryAt: null,
          lastError: null,
          correlationId: "corr-e2e-7001",
          completedAt: null,
          createdAt: "2026-09-21T10:00:00.000Z",
          updatedAt: "2026-09-21T10:00:30.000Z",
        },
        assessment: null,
      }),
    });
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "OPEN OPERATIONS", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Operations", exact: true });
  await expect(drawer).toBeVisible();
  await drawer.getByText("Technical diagnostics", { exact: true }).click();
  await drawer.getByRole("button", { name: "Run Direct Assessment", exact: true }).click();
  await expect(drawer).toContainText(
    "Active intelligence worker lease in progress; showing latest queued state.",
  );
});
