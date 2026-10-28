import type { Page } from "@playwright/test";
import type { OperationalIncident, OperationalIncidentDetail, OperatorSession } from "../lib/operational-types";
import { ADMIN_SESSION, E2E_DISPATCHES, installResQCityFixture } from "./fixtures";

export const C03_INCIDENTS: OperationalIncident[] = [
  [5014, "FIRE", "Residential fire in Project 6", "HIGH", "IN_PROGRESS"],
  [5013, "MEDICAL", "Medical emergency in Batasan", "HIGH", "ACKNOWLEDGED"],
  [5012, "HAZARD", "Hazard on Commonwealth Ave", "MEDIUM", "ACKNOWLEDGED"],
  [5011, "TRAFFIC", "Vehicle collision at Elliptical Road", "HIGH", "IN_PROGRESS"],
  [5010, "FLOOD", "Flooding at Pasong Tamo", "MEDIUM", "OPEN"],
  [5009, "FIRE", "Grass fire near La Mesa", "LOW", "RESOLVED"],
  [5008, "MEDICAL", "Person in distress at Katipunan", "MEDIUM", "CLOSED"],
  [5007, "HAZARD", "Downed electric post in Fairview", "MEDIUM", "RESOLVED"],
  [5006, "TRAFFIC", "Multiple vehicle collision", "HIGH", "CLOSED"],
].map(([id, type, title, priority, status], index) => ({
  incidentId: Number(id), incidentReference: `SIM-INC-${String(Number(id) - 5000).padStart(3, "0")}`,
  incidentTypeCode: String(type), title: String(title), summary: `Synthetic local UI fixture. ${title}.`,
  priorityCode: String(priority), statusCode: String(status), coordinates: { latitude: 14.6578 + index * .001, longitude: 121.0432 + index * .001 },
  linkedReportCount: index === 0 ? 2 : 0, activeDispatchCount: index === 0 ? 1 : 0,
  latestStatusChangeAt: new Date(Date.parse("2026-10-27T11:24:00Z") - index * 45 * 60_000).toISOString(),
}));

export function c03Detail(incident: OperationalIncident): OperationalIncidentDetail {
  return {
    ...incident,
    linkedReports: incident.incidentId === 5014 ? [0, 1].map(index => ({
      sosReportId: 7014 + index, sosReference: `SOS-SYNTHETIC-${7014 + index}`, emergencyType: "FIRE", statusCode: "VERIFIED",
      peopleCount: index === 0 ? 7 : 5, description: index === 0 ? "Synthetic fire report at a residential address." : "Synthetic smoke report from a nearby street.",
      reportedAt: `2026-10-27T09:${index === 0 ? "36" : "40"}:00Z`, receivedAt: `2026-10-27T09:${index === 0 ? "37" : "41"}:00Z`,
      coordinates: incident.coordinates, linkType: index === 0 ? "PRIMARY" : "RELATED",
    })) : [],
    timeline: incident.incidentId === 5014 ? [
      { eventId: 1, eventType: "STATUS", actionType: "STATUS_CHANGE", priorStatusCode: null, statusCode: "OPEN", occurredAt: "2026-10-27T09:42:00Z", actorUserId: 9901, actorUsername: "synthetic-operator", reason: "Incident recorded from linked test reports.", correlationId: "synthetic-c03-1" },
      { eventId: 2, eventType: "STATUS", actionType: "STATUS_CHANGE", priorStatusCode: "OPEN", statusCode: "ACKNOWLEDGED", occurredAt: "2026-10-27T09:48:00Z", actorUserId: 9901, actorUsername: "synthetic-operator", reason: "Local test review completed.", correlationId: "synthetic-c03-2" },
      { eventId: 3, eventType: "STATUS", actionType: "STATUS_CHANGE", priorStatusCode: "ACKNOWLEDGED", statusCode: "IN_PROGRESS", occurredAt: incident.latestStatusChangeAt, actorUserId: 9901, actorUsername: "synthetic-operator", reason: null, correlationId: "synthetic-c03-3" },
      { eventId: 4, eventType: "AUDIT", actionType: "INCIDENT_REVIEWED", priorStatusCode: "ACKNOWLEDGED", statusCode: "IN_PROGRESS", occurredAt: "2026-10-27T11:25:00Z", actorUserId: null, actorUsername: null, reason: "Synthetic incident context reviewed.", correlationId: null },
    ] : [],
  };
}

export async function installC03Fixture(page: Page, { empty = false, operatorSession = ADMIN_SESSION }: { empty?: boolean; operatorSession?: OperatorSession | null } = {}) {
  await installResQCityFixture(page, { operatorSession });
  await page.clock.setFixedTime(new Date("2026-10-27T11:34:18Z"));
  await page.route("**/api/**", async route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: {
      "access-control-allow-origin": route.request().headers().origin || "http://127.0.0.1:3100",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "Accept, Authorization, Content-Type, Idempotency-Key, X-Correlation-Id",
    } });
    if (route.request().method() !== "GET") return route.fallback();
    const url = new URL(route.request().url());
    const detail = url.pathname.match(/^\/api\/incidents\/(\d+)$/);
    const incident = detail ? C03_INCIDENTS.find(item => item.incidentId === Number(detail[1])) : null;
    const result = url.pathname === "/api/incidents" ? (empty ? [] : C03_INCIDENTS)
      : url.pathname === "/api/dispatches" ? [{ ...E2E_DISPATCHES[0], incidentId: 5014, incidentReference: "SIM-INC-014" }]
      : incident ? c03Detail(incident) : undefined;
    if (result === undefined) return route.fallback();
    await route.fulfill({ json: result, headers: { "access-control-allow-origin": route.request().headers().origin || "http://127.0.0.1:3100", "cache-control": "no-store" } });
  });
}
