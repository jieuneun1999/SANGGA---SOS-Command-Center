import type { Page } from "@playwright/test";
import type { OperationalIncident, OperationalIncidentDetail, OperationalDispatch, OperationalDispatchDetail } from "../lib/operational-types";
import { installResQCityFixture, E2E_SNAPSHOT, E2E_DISPATCHES } from "./fixtures";

export const C07_INCIDENTS: OperationalIncident[] = ["FIRE", "TRAFFIC", "MEDICAL", "FLOOD", "HAZARD", "POLICE", "UTILITY_OUTAGE", "FIRE", "OTHER", "TRAFFIC", "NATURAL_DISASTER"].map((type, index) => ({
  incidentId: 7100 + index, incidentReference: `SIM-INC-${String(118 - index).padStart(4, "0")}`,
  incidentTypeCode: type, title: ["Residential fire", "Road traffic accident", "Medical emergency", "Flood response", "Utility hazard", "Police response", "Power interruption", "Community fire", "Assistance request", "Road collision", "Evacuation pressure"][index],
  summary: "Synthetic local UI fixture. Returned incident record for History review; no real emergency.",
  statusCode: index % 2 ? "RESOLVED" : "CLOSED", priorityCode: index % 3 ? "MEDIUM" : "HIGH",
  coordinates: { latitude: 14.676 + index * .001, longitude: 121.043 + index * .001 }, linkedReportCount: index === 0 ? 1 : 0, activeDispatchCount: 0,
  latestStatusChangeAt: new Date(Date.parse("2026-10-28T06:14:00Z") - index * 86400000).toISOString(),
}));
export const C07_DISPATCHES: OperationalDispatch[] = C07_INCIDENTS.slice(0, 7).map((incident, index) => ({
  ...E2E_DISPATCHES[1], dispatchId: 8100 + index, dispatchReference: `SIM-DSP-${224 - index}`, incidentId: incident.incidentId, incidentReference: incident.incidentReference,
  statusCode: index === 2 ? "CANCELLED" : "COMPLETED", teamCode: index === 1 ? null : "SIM-TEAM-01", responderCode: index === 1 ? null : "SIM-UNIT-01", vehicleCode: index === 1 ? null : "SIM-VEHICLE-01",
  requestedAt: "2026-10-28T02:32:00Z", updatedAt: incident.latestStatusChangeAt,
}));
export function c07IncidentDetail(incident: OperationalIncident): OperationalIncidentDetail {
  const dayOffset = incident.incidentId - 7100;
  const shift = (value: string) => new Date(Date.parse(value) - dayOffset * 86400000).toISOString();
  return { ...incident, linkedReports: incident.incidentId === 7100 ? [{ sosReportId: 9100, sosReference: "SIM-SOS-9100", emergencyType: "FIRE", statusCode: "VERIFIED", peopleCount: 2, description: "Synthetic fire report", reportedAt: shift("2026-10-28T02:24:00Z"), receivedAt: shift("2026-10-28T02:25:00Z"), coordinates: incident.coordinates, linkType: "PRIMARY" }] : [],
    timeline: [
      { eventId: 1, eventType: "STATUS", actionType: "INCIDENT_OPENED", priorStatusCode: null, statusCode: "OPEN", occurredAt: shift("2026-10-28T02:24:00Z"), actorUserId: null, actorUsername: null, reason: null, correlationId: null },
      { eventId: 2, eventType: "AUDIT", actionType: "INCIDENT_ACKNOWLEDGED", priorStatusCode: "OPEN", statusCode: "ACKNOWLEDGED", occurredAt: shift("2026-10-28T02:28:00Z"), actorUserId: 9901, actorUsername: "synthetic-operator", reason: "Returned local test acknowledgement.", correlationId: "synthetic-c07-2" },
      { eventId: 3, eventType: "STATUS", actionType: "INCIDENT_RESOLVED", priorStatusCode: "IN_PROGRESS", statusCode: "RESOLVED", occurredAt: shift("2026-10-28T05:48:00Z"), actorUserId: 9901, actorUsername: "synthetic-operator", reason: null, correlationId: null },
      { eventId: 4, eventType: "AUDIT", actionType: "INCIDENT_CLOSED", priorStatusCode: "RESOLVED", statusCode: incident.statusCode, occurredAt: incident.latestStatusChangeAt, actorUserId: 9901, actorUsername: "synthetic-operator", reason: "Synthetic incident record reviewed and archived.", correlationId: "synthetic-c07-4" },
    ],
  };
}
export function c07DispatchDetail(dispatch: OperationalDispatch): OperationalDispatchDetail {
 return { ...dispatch, resourceAllocations: [{ allocationId: 1, dispatchId: dispatch.dispatchId, inventoryId: 99999, quantityReserved: 2, quantityIssued: 1, statusCode: "RETURNED" }], timeline: [
  { eventId: 10, eventType: "HISTORY", actionType: "DISPATCH_COMPLETED", priorStatusCode: "ARRIVED", statusCode: dispatch.statusCode, occurredAt: dispatch.updatedAt, actorUserId: 9901, actorUsername: "synthetic-operator", reason: "Synthetic completion.", correlationId: "synthetic-dispatch-10" },
  { eventId: 11, eventType: "AUDIT", actionType: "DISPATCH_REVIEWED", priorStatusCode: null, statusCode: dispatch.statusCode, occurredAt: null, actorUserId: null, actorUsername: null, reason: null, correlationId: null },
 ] };
}
export async function installC07Fixture(page: Page, { empty = false, noAudit = false }: { empty?: boolean; noAudit?: boolean } = {}) {
 await installResQCityFixture(page);
 await page.clock.setFixedTime(new Date("2026-10-28T07:00:00Z"));
 await page.route("**/api/**", async route => {
  if (route.request().method() !== "GET") return route.fallback();
  const pathname = new URL(route.request().url()).pathname;
  const incidentMatch = pathname.match(/^\/api\/incidents\/(\d+)$/);
  const dispatchMatch = pathname.match(/^\/api\/dispatches\/(\d+)$/);
  const incident = incidentMatch ? C07_INCIDENTS.find(item => item.incidentId === Number(incidentMatch[1])) : null;
  const dispatch = dispatchMatch ? C07_DISPATCHES.find(item => item.dispatchId === Number(dispatchMatch[1])) : null;
  let result: unknown = pathname === "/api/incidents" ? (empty ? [] : C07_INCIDENTS) : pathname === "/api/dispatches" ? (empty ? [] : C07_DISPATCHES) : pathname === "/api/operations/snapshot" ? E2E_SNAPSHOT : incident ? c07IncidentDetail(incident) : dispatch ? c07DispatchDetail(dispatch) : undefined;
  if (noAudit && incident) result = { ...c07IncidentDetail(incident), timeline: c07IncidentDetail(incident).timeline.filter(entry => entry.eventType !== "AUDIT") };
  if (result === undefined) return route.fallback();
  await route.fulfill({ json: result, headers: { "access-control-allow-origin": route.request().headers().origin || "http://127.0.0.1:3100", "cache-control": "no-store" } });
 });
}
