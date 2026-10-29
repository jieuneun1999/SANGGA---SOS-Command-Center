import { expect, test } from "@playwright/test";

import { E2E_INCIDENTS, E2E_RESPONDERS, E2E_TEAMS, E2E_VEHICLES, installResQCityFixture } from "./fixtures";

test("isolated C01 inspector resolves stored links after an incident title changes", async ({ page }) => {
  await installResQCityFixture(page);
  await page.route("**/api/incidents", (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return route.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(E2E_INCIDENTS.map((incident) => ({
        ...incident,
        incidentReference: `INC-RENAMED-${incident.incidentId}`,
        title: "Operator title without SOS text",
        summary: null,
      }))),
    });
  });
  await page.goto("/");
  await expect(page.locator("#queue-heading")).toBeVisible();
  await expect(page.getByRole("region", { name: "Linked incident", exact: true }))
    .toContainText("INC-RENAMED-5001");
  await expect(page.getByRole("region", { name: "Linked incident", exact: true }))
    .not.toContainText("No linked incident yet");
});

test("isolated C05 keeps deployed teams and en-route vehicles visible after assignment", async ({ page }) => {
  await installResQCityFixture(page);
  const requestedAvailability: Array<string | null> = [];
  await page.route(/\/api\/assets\/(teams|vehicles|responders)(?:\?|$)/, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const url = new URL(route.request().url());
    const availableOnly = url.searchParams.get("availableOnly");
    requestedAvailability.push(availableOnly);
    const rows = url.pathname.endsWith("/teams")
      ? E2E_TEAMS.map((row, index) => ({ ...row, statusCode: index === 0 ? "DEPLOYED" : row.statusCode }))
      : url.pathname.endsWith("/responders")
        ? E2E_RESPONDERS.map((row, index) => ({ ...row, statusCode: index === 0 ? "ASSIGNED" : row.statusCode }))
        : E2E_VEHICLES.map((row, index) => ({ ...row, statusCode: index === 0 ? "EN_ROUTE" : row.statusCode }));
    return route.fulfill({ contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(availableOnly === "true" ? rows.slice(1) : rows),
    });
  });
  await page.goto("/resources");
  await expect(page.getByRole("button", { name: /TEAM-E2E-01/ })).toBeVisible();
  await page.getByRole("button", { name: /TEAM-E2E-01/ }).click();
  await expect(page.getByRole("region", { name: "Returned Responders", exact: true })).toContainText("Alex Rivera");
  await expect(page.getByRole("region", { name: "Returned Responders", exact: true })).toContainText("ASSIGNED");
  await page.getByRole("tab", { name: /^Vehicles/ }).click();
  await expect(page.getByRole("button", { name: /QC-E2E-01/ })).toBeVisible();
  expect(requestedAvailability.length).toBeGreaterThan(0);
  expect(requestedAvailability).not.toContain("true");
});
