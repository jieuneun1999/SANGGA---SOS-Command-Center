import type { Page, WebSocketRoute } from "@playwright/test";
import type { OperationalInventory, OperationalResponder, OperationalTeam, OperationalVehicle } from "../lib/operational-types";
import { installResQCityFixture } from "./fixtures";

export const C05_TEAMS: OperationalTeam[] = ["Fire Suppression – District 1", "Medical Response – District 2", "Urban Search & Rescue", "Fire Suppression – District 4", "Flood Response – District 5", "HazMat Response", "Medical Response – District 1", "Rescue Support", "Community Response"].map((name, index) => ({
  teamId: 9100 + index, teamCode: `SIM-TEAM-${String(index + 1).padStart(2, "0")}`, teamName: name,
  statusCode: ["ACTIVE", "DEPLOYED", "ACTIVE", "ACTIVE", "UNAVAILABLE", "ACTIVE", "ACTIVE", "DEPLOYED", "INSPECTION"][index],
  availableResponderCount: [4, 2, 6, 4, 0, 4, 3, 1, 0][index], activeDispatchCount: index === 1 || index === 7 ? 1 : 0,
  baseLocation: { latitude: 14.64892 + index * .003, longitude: 121.03241 + index * .004 },
}));
export const C05_VEHICLES: OperationalVehicle[] = ["AVAILABLE", "ASSIGNED", "EN_ROUTE", "MAINTENANCE", "OUT_OF_SERVICE", "INSPECTION"].map((statusCode, index) => ({ vehicleId: 9200 + index, vehicleCode: `SIM-VEH-${index + 1}`, vehicleType: ["Fire engine", "Ambulance", "Rescue truck", "Utility vehicle", "Water tanker", "Support vehicle"][index], teamId: index === 4 ? null : index === 5 ? 99999 : 9100 + index, statusCode }));
export const C05_RESPONDERS: OperationalResponder[] = Array.from({ length: 4 }, (_, index) => ({ responderId: 9300 + index, responderCode: `SIM-RESP-${index + 1}`, displayName: `Synthetic Responder ${index + 1}`, teamId: 9100, teamCode: "SIM-TEAM-01", statusCode: "AVAILABLE" }));
export const C05_INVENTORY: OperationalInventory[] = ["MEDICAL", "FOOD", "WATER", "SHELTER", "EQUIPMENT", "OTHER", null].map((code, index) => ({
  inventoryId: 9400 + index, resourceCode: `SIM-STOCK-${index + 1}`, resourceName: ["Emergency medical kit", "Family food pack", "Drinking water", "Shelter set", "Portable radio", "General supplies", "Unclassified stock"][index],
  categoryCode: code, categoryLabel: code ? code.charAt(0) + code.slice(1).toLowerCase() : null, unitOfMeasure: ["KIT", "PACK", "LITER", "SET", "UNIT", "BOX", null][index], holderType: "RESPONDER_TEAM", holderCode: index === 6 ? null : "SIM-TEAM-01", holderName: index === 6 ? "" : "Fire Suppression – District 1", quantityOnHand: 40 + index, quantityReserved: 8, availableQuantity: 29 + index, updatedAt: index === 6 ? null : "2026-10-27T11:42:00Z",
}));
export type ResourceFixture = { teams: OperationalTeam[]; vehicles: OperationalVehicle[]; responders: OperationalResponder[]; inventory: OperationalInventory[] };
export async function installC05Fixture(page: Page, overrides: Partial<ResourceFixture> = {}) {
  await installResQCityFixture(page);
  const data: ResourceFixture = { teams: structuredClone(C05_TEAMS), vehicles: structuredClone(C05_VEHICLES), responders: structuredClone(C05_RESPONDERS), inventory: structuredClone(C05_INVENTORY), ...overrides };
  let socket: WebSocketRoute | undefined;
  await page.routeWebSocket(url => url.pathname === "/socket.io/", ws => {
    socket = ws;
    ws.onMessage(message => { if (typeof message === "string" && message.startsWith("40")) ws.send('40{"sid":"c05-synthetic-session"}'); if (message === "3") return; });
    ws.send('0{"sid":"c05-synthetic","upgrades":[],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}');
  });
  for (const [name, key] of [["teams", "teams"], ["responders", "responders"], ["vehicles", "vehicles"], ["inventory", "inventory"]] as const) {
    await page.route(`**/api/${name === "inventory" ? "resources" : "assets"}/${name}*`, async route => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({ json: data[key], headers: { "access-control-allow-origin": route.request().headers().origin || "http://127.0.0.1:3100" } });
    });
  }
  let version = 0;
  return { data, refresh: () => { version++; socket?.send('42' + JSON.stringify(["resource.allocation.updated", { entityId: 9400, entityVersion: version, eventId: `c05-${version}`, occurredAt: "2026-10-27T11:45:00Z" }])); } };
}
