import type { Page } from "@playwright/test";
import type { OperationalDispatch, OperationalDispatchDetail, OperatorSession } from "../lib/operational-types";
import { ADMIN_SESSION, E2E_DISPATCHES, installResQCityFixture } from "./fixtures";
import { C03_INCIDENTS } from "./c03-fixture";

export const C04_DISPATCHES: OperationalDispatch[] = ["APPROVED", "RECOMMENDED", "RECOMMENDED", "RECOMMENDED", "EN_ROUTE", "ARRIVED", "APPROVED", "COMPLETED", "CANCELLED"].map((statusCode, index) => ({
  ...E2E_DISPATCHES[0], dispatchId: 8004 + index, dispatchReference: `SIM-DSP-${String(4 + index).padStart(3, "0")}`,
  incidentId: C03_INCIDENTS[index].incidentId, incidentReference: C03_INCIDENTS[index].incidentReference,
  statusCode, requestedAt: "2026-10-27T09:12:00Z", updatedAt: new Date(Date.parse("2026-10-27T11:02:00Z") - index * 15 * 60_000).toISOString(),
}));

export function c04Detail(dispatch: OperationalDispatch): OperationalDispatchDetail {
  return { ...dispatch, resourceAllocations: dispatch.dispatchId === 8004 ? [
    { allocationId: 9901, dispatchId: 8004, inventoryId: 9101, quantityReserved: 2, quantityIssued: 0, statusCode: "RESERVED" },
    { allocationId: 9902, dispatchId: 8004, inventoryId: 9102, quantityReserved: 4, quantityIssued: 1, statusCode: "PARTIALLY_ISSUED" },
    { allocationId: 9903, dispatchId: 8004, inventoryId: 9999, quantityReserved: 1, quantityIssued: 0, statusCode: "RESERVED" },
  ] : [], timeline: [
    { eventId: 1, eventType: "HISTORY", actionType: "RECOMMENDED", statusCode: "RECOMMENDED", priorStatusCode: null, occurredAt: dispatch.requestedAt, actorUserId: null, actorUsername: null, reason: "Synthetic assignment recommendation recorded.", correlationId: null },
    ...(dispatch.statusCode === "RECOMMENDED" ? [] : [{ eventId: 2, eventType: "HISTORY" as const, actionType: "STATUS_CHANGE", statusCode: dispatch.statusCode, priorStatusCode: "RECOMMENDED", occurredAt: dispatch.updatedAt, actorUserId: 9901, actorUsername: "synthetic-operator", reason: "Synthetic local UI validation only.", correlationId: "c04-fixture" }]),
  ] };
}

export async function installC04Fixture(page: Page, { empty = false, operatorSession = ADMIN_SESSION }: { empty?: boolean; operatorSession?: OperatorSession | null } = {}) {
  await installResQCityFixture(page, { operatorSession });
  await page.clock.setFixedTime(new Date("2026-10-27T11:34:18Z"));
  await page.route("**/api/**", async route => {
    const headers = { "access-control-allow-origin": route.request().headers().origin || "http://127.0.0.1:3100", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "Accept, Authorization, Content-Type, Idempotency-Key, X-Correlation-Id", "cache-control": "no-store" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (route.request().method() !== "GET") return route.fallback();
    const pathname = new URL(route.request().url()).pathname;
    const match = pathname.match(/^\/api\/dispatches\/(\d+)$/);
    const dispatch = match ? C04_DISPATCHES.find(item => item.dispatchId === Number(match[1])) : null;
    const result = pathname === "/api/dispatches" ? (empty ? [] : C04_DISPATCHES) : pathname === "/api/incidents" ? C03_INCIDENTS : dispatch ? c04Detail(dispatch) : undefined;
    if (result === undefined) return route.fallback();
    await route.fulfill({ json: result, headers });
  });
}
