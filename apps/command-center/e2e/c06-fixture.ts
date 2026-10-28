import type { Page, WebSocketRoute } from "@playwright/test";
import { E2E_SNAPSHOT, installResQCityFixture } from "./fixtures";
import type { OperationsHospital, OperationsEvacuationCenter } from "../lib/operations-types";

export const C06_HOSPITALS: OperationsHospital[] = ["Quezon City General Hospital", "Novaliches District Hospital", "Rosario Maclang Bautista General Hospital", "Philippine Heart Center", "East Avenue Medical Center", "Philippine Children’s Medical Center", "Lung Center of the Philippines", "National Kidney and Transplant Institute", "District Nine Hospital", "Synthetic Hospital Annex", "Synthetic Referral Hospital"].map((name, index) => ({ ...E2E_SNAPSHOT.hospitals[0], id: String(9600 + index), name, code: `SIM-HOS-QC-${String(index + 1).padStart(3, "0")}`, coordinates: { latitude: 14.65 + index * .008, longitude: 121.025 + (index % 4) * .015 } }));
export const C06_CENTERS: OperationsEvacuationCenter[] = ["Bahay Toro Covered Court", "Pansol Evacuation Center", "Commonwealth Community Shelter", "Project 6 Community Center", "Synthetic School Evacuation Site", "Fairview Evacuation Center", "Payatas Covered Court", "District Eight Shelter"].map((name, index) => ({ ...E2E_SNAPSHOT.evacuationCenters[0], id: String(9700 + index), name, code: `SIM-EVAC-${index + 1}`, capacity: 240, occupied: 86 + index, available: 154 - index, coordinates: { latitude: 14.66 + index * .008, longitude: 121.03 + (index % 3) * .02 }, operationalValuesSynthetic: "TRUE" }));

export async function installC06Fixture(page: Page, overrides: { hospitals?: OperationsHospital[]; evacuationCenters?: OperationsEvacuationCenter[] } = {}) {
  await installResQCityFixture(page);
  const data = { hospitals: structuredClone(C06_HOSPITALS), evacuationCenters: structuredClone(C06_CENTERS), ...overrides };
  let socket: WebSocketRoute | undefined;
  await page.routeWebSocket(url => url.pathname === "/socket.io/", ws => {
    socket = ws;
    ws.onMessage(message => { if (typeof message === "string" && message.startsWith("40")) ws.send('40{"sid":"c06-synthetic-session"}'); });
    ws.send('0{"sid":"c06-synthetic","upgrades":[],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}');
  });
  await page.route("**/api/operations/snapshot*", async route => {
    if (route.request().method() !== "GET") return route.fallback();
    // Match the numeric IDs supplied at the existing HTTP boundary.
    const hospitals = data.hospitals.map(record => ({ ...record, id: Number(record.id) }));
    const evacuationCenters = data.evacuationCenters.map(record => ({ ...record, id: Number(record.id) }));
    await route.fulfill({ json: { ...E2E_SNAPSHOT, hospitals, evacuationCenters }, headers: { "access-control-allow-origin": route.request().headers().origin || "*" } });
  });
  return { data, refresh: () => socket?.close({ code: 1012, reason: "Synthetic public snapshot reconnect" }) };
}
