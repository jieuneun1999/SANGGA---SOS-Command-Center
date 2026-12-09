import type { Page } from "@playwright/test";

import type { OperationsSnapshot } from "../lib/operations-types";
import type {
  OperationalDispatch,
  OperationalDispatchDetail,
  OperationalIncident,
  OperationalIncidentDetail,
  OperationalInventory,
  OperationalResponder,
  OperationalSnapshot,
  OperationalTeam,
  OperationalVehicle,
  OperatorSession,
} from "../lib/operational-types";

export const ADMIN_SESSION = {
  accessToken: "e2e-admin-session",
  expiresIn: 3600,
  tokenType: "Bearer",
  user: {
    userId: 9901,
    username: "e2e-admin",
    displayName: "E2E Admin",
    role: "ADMIN",
  },
} satisfies OperatorSession;

export const DISPATCHER_SESSION = {
  accessToken: "e2e-dispatcher-session",
  expiresIn: 3600,
  tokenType: "Bearer",
  user: {
    userId: 9902,
    username: "e2e-dispatcher",
    displayName: "E2E Dispatcher",
    role: "OPERATOR",
  },
} satisfies OperatorSession;

const ALERT_RECEIVED = "2026-09-21T10:00:00.000Z";
const ALERT_VERIFIED = "2026-09-21T09:42:00.000Z";

export const E2E_SNAPSHOT = {
  sosInbox: [
    {
      id: 7001,
      reference: "SOS-E2E-7001",
      clientReportId: "client-e2e-7001",
      emergencyType: "FLOOD",
      peopleCount: 4,
      description: "E2E fixture report for a flooded residential lane.",
      status: "RECEIVED",
      reportedAt: ALERT_RECEIVED,
      receivedAt: ALERT_RECEIVED,
      gpsAccuracyMeters: 8,
      connectivityCode: "ONLINE",
      transportCode: "HTTPS",
      coordinates: { latitude: 14.6768, longitude: 121.0564 },
      barangayId: 11,
      barangayDisplayName: "Pansol",
      districtNo: 3,
      deviceId: 17001,
    },
    {
      id: 7002,
      reference: "SOS-E2E-7002",
      clientReportId: "client-e2e-7002",
      emergencyType: "MEDICAL",
      peopleCount: 1,
      description: "E2E fixture report for a medical response check.",
      status: "VERIFIED",
      reportedAt: ALERT_VERIFIED,
      receivedAt: ALERT_VERIFIED,
      gpsAccuracyMeters: 12,
      connectivityCode: "ONLINE",
      transportCode: "HTTPS",
      coordinates: { latitude: 14.6509, longitude: 121.0431 },
      barangayId: 12,
      barangayDisplayName: "Loyola Heights",
      districtNo: 4,
      deviceId: 17002,
    },
  ],
  responders: [
    {
      id: 8101,
      teamId: 4101,
      vehicleCode: "QC-E2E-01",
      vehicleType: "Rescue truck",
      teamCode: "TEAM-E2E-01",
      teamName: "Pansol Response Unit",
      status: "AVAILABLE",
      coordinates: { latitude: 14.6721, longitude: 121.0514 },
    },
    {
      id: 8102,
      teamId: 4102,
      vehicleCode: "QC-E2E-02",
      vehicleType: "Ambulance",
      teamCode: "TEAM-E2E-02",
      teamName: "Loyola Medical Unit",
      status: "AVAILABLE",
      coordinates: { latitude: 14.6498, longitude: 121.0473 },
    },
  ],
  evacuationCenters: [
    {
      id: 5101,
      code: "EVAC-E2E-01",
      name: "Pansol Covered Court",
      status: "OPEN",
      statusLabel: "Open",
      capacity: 240,
      occupied: 86,
      available: 154,
      coordinates: { latitude: 14.6782, longitude: 121.0582 },
      address: "Pansol, Quezon City",
      contactNumber: "+63 2 8000 7001",
      barangayId: 11,
      barangayDisplayName: "Pansol",
      districtNo: 3,
      publicSiteId: 6101,
      operationalValuesSynthetic: "true",
    },
    {
      id: 5102,
      code: "EVAC-E2E-02",
      name: "Loyola Heights Gymnasium",
      status: "OPEN",
      statusLabel: "Open",
      capacity: 180,
      occupied: 24,
      available: 156,
      coordinates: { latitude: 14.652, longitude: 121.0442 },
      address: "Loyola Heights, Quezon City",
      contactNumber: "+63 2 8000 7002",
      barangayId: 12,
      barangayDisplayName: "Loyola Heights",
      districtNo: 4,
      publicSiteId: 6102,
      operationalValuesSynthetic: "true",
    },
  ],
  hospitals: [
    {
      id: 5201,
      code: "HOSP-E2E-01",
      name: "Quezon City General Hospital",
      ownershipCode: "PUBLIC",
      status: "OPERATIONAL",
      address: "Seminary Road, Quezon City",
      contactText: "+63 2 8000 7101",
      barangayId: 11,
      barangayDisplayName: "Pansol",
      districtNo: 3,
      isActive: "Y",
      coordinates: { latitude: 14.6736, longitude: 121.0499 },
    },
    {
      id: 5202,
      code: "HOSP-E2E-02",
      name: "Loyola Medical Center",
      ownershipCode: "PRIVATE",
      status: "OPERATIONAL",
      address: "Katipunan Avenue, Quezon City",
      contactText: "+63 2 8000 7102",
      barangayId: 12,
      barangayDisplayName: "Loyola Heights",
      districtNo: 4,
      isActive: "Y",
      coordinates: { latitude: 14.6499, longitude: 121.0461 },
    },
  ],
  statusCounts: { RECEIVED: 1, VERIFIED: 1 },
} satisfies OperationsSnapshot;

export const E2E_INCIDENTS: OperationalIncident[] = [
  {
    incidentId: 5001,
    incidentReference: "INC-E2E-5001 · SOS-E2E-7001",
    incidentTypeCode: "FLOOD",
    title: "Flood response · SOS-E2E-7001",
    summary: "Flooded residential lane requires a verified response team.",
    statusCode: "IN_PROGRESS",
    priorityCode: "HIGH",
    coordinates: { latitude: 14.6768, longitude: 121.0564 },
    linkedReportCount: 1,
    linkedReportIds: [7001],
    activeDispatchCount: 1,
    latestStatusChangeAt: ALERT_RECEIVED,
  },
  {
    incidentId: 5002,
    incidentReference: "INC-E2E-5002 · SOS-E2E-7002",
    incidentTypeCode: "MEDICAL",
    title: "Medical response · SOS-E2E-7002",
    summary: "Terminal fixture incident retained for history acceptance.",
    statusCode: "RESOLVED",
    priorityCode: "MEDIUM",
    coordinates: { latitude: 14.6509, longitude: 121.0431 },
    linkedReportCount: 1,
    linkedReportIds: [7002],
    activeDispatchCount: 0,
    latestStatusChangeAt: "2026-09-21T09:50:00.000Z",
  },
];

export const E2E_DISPATCHES: OperationalDispatch[] = [
  {
    dispatchId: 6001,
    dispatchReference: "DSP-E2E-6001",
    incidentId: 5001,
    incidentReference: E2E_INCIDENTS[0].incidentReference,
    teamId: 4101,
    teamCode: "TEAM-E2E-01",
    responderId: 8101,
    responderCode: "RESP-E2E-01",
    vehicleId: 8101,
    vehicleCode: "QC-E2E-01",
    statusCode: "EN_ROUTE",
    requestedAt: ALERT_RECEIVED,
    updatedAt: "2026-09-21T10:04:00.000Z",
  },
  {
    dispatchId: 6002,
    dispatchReference: "DSP-E2E-6002",
    incidentId: 5002,
    incidentReference: E2E_INCIDENTS[1].incidentReference,
    teamId: 4102,
    teamCode: "TEAM-E2E-02",
    responderId: 8102,
    responderCode: "RESP-E2E-02",
    vehicleId: 8102,
    vehicleCode: "QC-E2E-02",
    statusCode: "COMPLETED",
    requestedAt: "2026-09-21T09:40:00.000Z",
    updatedAt: "2026-09-21T09:49:00.000Z",
  },
];

export const E2E_TEAMS: OperationalTeam[] = [
  {
    teamId: 4101,
    teamCode: "TEAM-E2E-01",
    teamName: "Pansol Response Unit",
    statusCode: "AVAILABLE",
    availableResponderCount: 3,
    activeDispatchCount: 1,
    baseLocation: { latitude: 14.6721, longitude: 121.0514 },
  },
  {
    teamId: 4102,
    teamCode: "TEAM-E2E-02",
    teamName: "Loyola Medical Unit",
    statusCode: "AVAILABLE",
    availableResponderCount: 2,
    activeDispatchCount: 0,
    baseLocation: { latitude: 14.6498, longitude: 121.0473 },
  },
];

export const E2E_RESPONDERS: OperationalResponder[] = [
  {
    responderId: 8101,
    responderCode: "RESP-E2E-01",
    displayName: "Alex Rivera",
    teamId: 4101,
    teamCode: "TEAM-E2E-01",
    statusCode: "AVAILABLE",
  },
  {
    responderId: 8102,
    responderCode: "RESP-E2E-02",
    displayName: "Jamie Santos",
    teamId: 4102,
    teamCode: "TEAM-E2E-02",
    statusCode: "AVAILABLE",
  },
];

export const E2E_VEHICLES: OperationalVehicle[] = [
  {
    vehicleId: 8101,
    vehicleCode: "QC-E2E-01",
    vehicleType: "Rescue truck",
    teamId: 4101,
    statusCode: "AVAILABLE",
  },
  {
    vehicleId: 8102,
    vehicleCode: "QC-E2E-02",
    vehicleType: "Ambulance",
    teamId: 4102,
    statusCode: "AVAILABLE",
  },
];

export const E2E_INVENTORY: OperationalInventory[] = [
  {
    inventoryId: 9101,
    resourceCode: "MED-KIT-E2E",
    resourceName: "Emergency medical kit",
    categoryCode: "MEDICAL",
    categoryLabel: "Medical supplies",
    unitOfMeasure: "kit",
    holderType: "TEAM",
    holderCode: "TEAM-E2E-02",
    holderName: "Loyola Medical Unit",
    quantityOnHand: 18,
    quantityReserved: 2,
    availableQuantity: 16,
    updatedAt: "2026-09-21T09:30:00.000Z",
  },
  {
    inventoryId: 9102,
    resourceCode: "WATER-E2E",
    resourceName: "Drinking water",
    categoryCode: "RELIEF",
    categoryLabel: "Relief supplies",
    unitOfMeasure: "case",
    holderType: "WAREHOUSE",
    holderCode: "WH-E2E-01",
    holderName: "Quezon City Response Warehouse",
    quantityOnHand: 80,
    quantityReserved: 10,
    availableQuantity: 70,
    updatedAt: "2026-09-21T09:25:00.000Z",
  },
];

export const E2E_OPERATIONAL_SNAPSHOT = {
  incidents: E2E_INCIDENTS,
  dispatches: E2E_DISPATCHES,
  teams: E2E_TEAMS,
  responders: E2E_RESPONDERS,
  vehicles: E2E_VEHICLES,
  inventory: E2E_INVENTORY,
} satisfies OperationalSnapshot;

const linkedReport = {
  sosReportId: 7001,
  sosReference: "SOS-E2E-7001",
  emergencyType: "FLOOD",
  statusCode: "RECEIVED",
  peopleCount: 4,
  description: "E2E fixture report for a flooded residential lane.",
  reportedAt: ALERT_RECEIVED,
  receivedAt: ALERT_RECEIVED,
  coordinates: { latitude: 14.6768, longitude: 121.0564 },
  linkType: "PRIMARY",
};

const terminalLinkedReport = {
  ...linkedReport,
  sosReportId: 7002,
  sosReference: "SOS-E2E-7002",
  emergencyType: "MEDICAL",
  statusCode: "VERIFIED",
  peopleCount: 1,
  description: "E2E fixture report for a medical response check.",
  reportedAt: ALERT_VERIFIED,
  receivedAt: ALERT_VERIFIED,
  coordinates: { latitude: 14.6509, longitude: 121.0431 },
};

export const E2E_INCIDENT_DETAILS: Record<number, OperationalIncidentDetail> = {
  5001: {
    ...E2E_INCIDENTS[0],
    linkedReports: [linkedReport],
    timeline: [
      {
        eventId: 9501,
        eventType: "STATUS",
        actionType: "STATUS_CHANGE",
        statusCode: "IN_PROGRESS",
        priorStatusCode: "ACKNOWLEDGED",
        occurredAt: "2026-09-21T10:03:00.000Z",
        actorUserId: 9901,
        actorUsername: "e2e-admin",
        reason: "E2E fixture status transition.",
        correlationId: "corr-e2e-9501",
      },
      {
        eventId: 9502,
        eventType: "AUDIT",
        actionType: "INCIDENT_REVIEWED",
        statusCode: "IN_PROGRESS",
        priorStatusCode: "ACKNOWLEDGED",
        occurredAt: "2026-09-21T10:03:30.000Z",
        actorUserId: 9901,
        actorUsername: "e2e-admin",
        reason: "E2E fixture audit event.",
        correlationId: "corr-e2e-9502",
      },
    ],
  },
  5002: {
    ...E2E_INCIDENTS[1],
    linkedReports: [terminalLinkedReport],
    timeline: [
      {
        eventId: 9601,
        eventType: "STATUS",
        actionType: "STATUS_CHANGE",
        statusCode: "RESOLVED",
        priorStatusCode: "IN_PROGRESS",
        occurredAt: "2026-09-21T09:49:00.000Z",
        actorUserId: 9901,
        actorUsername: "e2e-admin",
        reason: "E2E fixture status closure.",
        correlationId: "corr-e2e-9601",
      },
      {
        eventId: 9602,
        eventType: "AUDIT",
        actionType: "AUDIT_RECORDED",
        statusCode: "RESOLVED",
        priorStatusCode: "IN_PROGRESS",
        occurredAt: "2026-09-21T09:50:00.000Z",
        actorUserId: 9901,
        actorUsername: "e2e-admin",
        reason: "E2E fixture audit record.",
        correlationId: "corr-e2e-9602",
      },
    ],
  },
};

export const E2E_DISPATCH_DETAILS: Record<number, OperationalDispatchDetail> = {
  6001: {
    ...E2E_DISPATCHES[0],
    resourceAllocations: [],
    timeline: [
      {
        eventId: 9701,
        eventType: "HISTORY",
        actionType: "DISPATCH_EN_ROUTE",
        statusCode: "EN_ROUTE",
        priorStatusCode: "APPROVED",
        occurredAt: "2026-09-21T10:04:00.000Z",
        actorUserId: 9901,
        actorUsername: "e2e-admin",
        reason: "E2E fixture dispatch movement.",
        correlationId: "corr-e2e-9701",
      },
      {
        eventId: 9702,
        eventType: "AUDIT",
        actionType: "DISPATCH_AUDIT",
        statusCode: "EN_ROUTE",
        priorStatusCode: "APPROVED",
        occurredAt: "2026-09-21T10:04:30.000Z",
        actorUserId: 9901,
        actorUsername: "e2e-admin",
        reason: "E2E fixture dispatch audit.",
        correlationId: "corr-e2e-9702",
      },
    ],
  },
  6002: {
    ...E2E_DISPATCHES[1],
    resourceAllocations: [],
    timeline: [
      {
        eventId: 9801,
        eventType: "HISTORY",
        actionType: "DISPATCH_COMPLETED",
        statusCode: "COMPLETED",
        priorStatusCode: "ARRIVED",
        occurredAt: "2026-09-21T09:49:00.000Z",
        actorUserId: 9901,
        actorUsername: "e2e-admin",
        reason: "E2E fixture dispatch completion.",
        correlationId: "corr-e2e-9801",
      },
      {
        eventId: 9802,
        eventType: "AUDIT",
        actionType: "AUDIT_RECORDED",
        statusCode: "COMPLETED",
        priorStatusCode: "ARRIVED",
        occurredAt: "2026-09-21T09:50:00.000Z",
        actorUserId: 9901,
        actorUsername: "e2e-admin",
        reason: "E2E fixture dispatch audit.",
        correlationId: "corr-e2e-9802",
      },
    ],
  },
};

export async function installResQCityFixture(
  page: Page,
  { operatorSession = ADMIN_SESSION }: { operatorSession?: OperatorSession | null } = {},
): Promise<void> {
  await page.clock.setFixedTime(new Date(ALERT_RECEIVED));

  await page.addInitScript((session: OperatorSession | null) => {
    if (!session) return;
    window.sessionStorage.setItem(
      "resqcity.command-center.operator-session",
      JSON.stringify(session),
    );
  }, operatorSession);

  await page.routeWebSocket(
    (url) =>
      url.pathname === "/socket.io/" &&
      url.searchParams.get("EIO") === "4" &&
      url.searchParams.get("transport") === "websocket",
    (webSocket) => {
      webSocket.onMessage((message) => {
        if (typeof message !== "string" || !message.startsWith("40")) return;
        webSocket.send(
          `44${JSON.stringify({
            message: "Realtime is unavailable in the E2E fixture.",
          })}`,
        );
      });
      webSocket.send(
        `0${JSON.stringify({
          sid: "e2e-realtime",
          upgrades: [],
          pingInterval: 25_000,
          pingTimeout: 20_000,
          maxPayload: 1_000_000,
        })}`,
      );
    },
  );

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const requestOrigin = request.headers().origin;
    const corsHeaders = {
      "access-control-allow-origin": requestOrigin || "http://localhost:3100",
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
      "access-control-allow-headers":
        "Accept, Authorization, Content-Type, Idempotency-Key, X-Correlation-Id",
      "access-control-max-age": "600",
      Vary: "Origin",
    };

    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }

    if (request.method() === "POST" && url.pathname === "/api/auth/logout") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify({ status: "ok" }),
      });
      return;
    }

    // Every HTTP API call is handled locally. Any non-GET is deliberately
    // rejected so a harness test cannot accidentally write to a real service.
    if (request.method() !== "GET") {
      await route.fulfill({
        status: 405,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify({ message: "E2E fixture does not permit writes." }),
      });
      return;
    }

    const authorization = request.headers().authorization;
    if (url.pathname === "/api/auth/me") {
      if (!authorization || !authorization.startsWith("Bearer ")) {
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          headers: corsHeaders,
          body: JSON.stringify({ message: "Unauthorized" }),
        });
        return;
      }
      const user =
        authorization === `Bearer ${DISPATCHER_SESSION.accessToken}`
          ? DISPATCHER_SESSION.user
          : operatorSession?.user ?? ADMIN_SESSION.user;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { ...corsHeaders, "cache-control": "no-store" },
        body: JSON.stringify({ user }),
      });
      return;
    }

    if (url.pathname === "/api/operations/snapshot" && (!authorization || !authorization.startsWith("Bearer "))) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify({ message: "Unauthorized" }),
      });
      return;
    }

    const json = (() => {
      switch (url.pathname) {
        case "/api/admin/staff":
          return [
            {
              userId: ADMIN_SESSION.user.userId,
              username: ADMIN_SESSION.user.username,
              email: "admin@sangga.local",
              displayName: ADMIN_SESSION.user.displayName,
              roleCode: "ADMIN",
              statusCode: "ACTIVE",
              tokenVersion: 1,
              lastLoginAt: ALERT_RECEIVED,
              createdAt: ALERT_VERIFIED,
              updatedAt: ALERT_RECEIVED,
            },
            {
              userId: DISPATCHER_SESSION.user.userId,
              username: DISPATCHER_SESSION.user.username,
              email: "dispatcher@sangga.local",
              displayName: DISPATCHER_SESSION.user.displayName,
              roleCode: "OPERATOR",
              statusCode: "ACTIVE",
              tokenVersion: 1,
              lastLoginAt: ALERT_VERIFIED,
              createdAt: ALERT_VERIFIED,
              updatedAt: ALERT_VERIFIED,
            },
          ];
        case "/api/admin/resources":
          return [
            {
              resourceId: 601,
              resourceCode: "RES-MED-KIT",
              resourceName: "Trauma Medical Kit",
              categoryCode: "MEDICAL",
              unitOfMeasure: "KIT",
              minimumStock: 10,
              isActive: true,
            },
          ];
        case "/api/admin/reference":
          return {
            capabilityTypes: [
              { code: "MEDICAL", label: "Medical" },
              { code: "WATER_RESCUE", label: "Water rescue" },
            ],
            responderStatuses: [
              { code: "AVAILABLE", label: "Available" },
              { code: "OFF_DUTY", label: "Off duty" },
            ],
            vehicleTypes: ["Ambulance", "Rescue truck"],
            unitsOfMeasure: ["KIT", "LITER", "PACK"],
            evacuationCenters: [{ evacuationCenterId: 5101, centerCode: "EVAC-E2E-01", centerName: "E2E Evacuation Center" }],
          };
        case "/api/admin/responders":
          return [
            {
              responderId: 9101,
              responderCode: "RSP-E2E-01",
              displayName: "E2E Responder One",
              teamId: 4101,
              teamCode: "TEAM-E2E-01",
              teamName: "Pansol Response Unit",
              statusCode: "AVAILABLE",
              contactNumber: null,
              activeDispatchCount: 0,
              dispatchHistoryCount: 1,
              capabilities: [
                { capabilityCode: "WATER_RESCUE", capabilityLabel: "Water rescue", proficiencyLevel: 4, certifiedAt: ALERT_VERIFIED, expiresAt: null, expired: false },
              ],
              updatedAt: ALERT_RECEIVED,
            },
            {
              responderId: 9102,
              responderCode: "RSP-E2E-02",
              displayName: "E2E Responder Two",
              teamId: 4102,
              teamCode: "TEAM-E2E-02",
              teamName: "Loyola Medical Unit",
              statusCode: "OFF_DUTY",
              contactNumber: null,
              activeDispatchCount: 0,
              dispatchHistoryCount: 0,
              capabilities: [],
              updatedAt: ALERT_RECEIVED,
            },
          ];
        case "/api/admin/audit":
          return [
            {
              auditId: 1001,
              entityType: "STAFF_USER",
              entityId: DISPATCHER_SESSION.user.userId,
              actionType: "CREATED",
              actorUserId: ADMIN_SESSION.user.userId,
              actorUsername: ADMIN_SESSION.user.username,
              actorDisplayName: ADMIN_SESSION.user.displayName,
              occurredAt: ALERT_RECEIVED,
              correlationId: "corr-e2e-admin-audit-1",
              oldValues: null,
              newValues: { roleCode: "OPERATOR", statusCode: "ACTIVE" },
              metadata: { synthetic: true },
            },
          ];
        case "/api/operations/snapshot":
          return E2E_SNAPSHOT;
        case "/api/incidents":
          return E2E_INCIDENTS;
        case "/api/dispatches":
          return E2E_DISPATCHES;
        case "/api/assets/teams":
          return E2E_TEAMS;
        case "/api/assets/responders":
          return E2E_RESPONDERS;
        case "/api/assets/vehicles":
          return E2E_VEHICLES;
        case "/api/resources/inventory":
          return E2E_INVENTORY;
        case "/api/spatial/resolve-barangay":
          return {
            matchStatus: "MATCH",
            barangayId: 11,
            barangayDisplayName: "Pansol",
            districtNo: 3,
          };
        case "/api/spatial/nearby-incidents":
          return [
            {
              incidentId: 5001,
              incidentReference: E2E_INCIDENTS[0].incidentReference,
              statusCode: "IN_PROGRESS",
              priorityCode: "HIGH",
              linkedReportCount: 1,
              distanceMeters: 240,
            },
          ];
        case "/api/spatial/teams":
          return [
            {
              teamId: 4101,
              teamCode: "TEAM-E2E-01",
              teamName: "Pansol Response Unit",
              statusCode: "AVAILABLE",
              distanceMeters: 180,
              availableResponderCount: 3,
              capabilityCode: "FLOOD_RESPONSE",
            },
          ];
        case "/api/spatial/hospitals":
          return [
            {
              hospitalId: 5201,
              hospitalCode: "HOSP-E2E-01",
              hospitalName: "Quezon City General Hospital",
              ownershipCode: "PUBLIC",
              addressText: "Seminary Road, Quezon City",
              barangayDisplayName: "Pansol",
              distanceMeters: 850,
            },
          ];
        case "/api/spatial/evacuation-centers":
          return [
            {
              evacuationCenterId: 5101,
              centerCode: "EVAC-E2E-01",
              centerName: "Pansol Covered Court",
              statusCode: "OPEN",
              capacity: 240,
              occupiedCapacity: 86,
              availableCapacity: 154,
              addressText: "Pansol, Quezon City",
              barangayDisplayName: "Pansol",
              operationalValuesSynthetic: true,
              distanceMeters: 320,
            },
          ];
        default: {
          const intelligenceMatch = url.pathname.match(/^\/api\/intelligence\/reports\/(\d+)$/);
          if (intelligenceMatch) {
            const reportId = Number(intelligenceMatch[1]);
            const reportRow = E2E_SNAPSHOT.sosInbox.find((row) => row.id === reportId);
            return {
              sosReportId: reportId,
              sosReference: reportRow?.reference ?? `SOS-E2E-${reportId}`,
              sosStatus: reportRow?.status ?? "RECEIVED",
              status: "AVAILABLE",
              workItem: {
                workItemId: reportId + 1000,
                workKey: `sos-assess:${reportId}`,
                sosReportId: reportId,
                statusCode: "COMPLETED",
                attemptCount: 1,
                maxAttempts: 3,
                leaseToken: null,
                leaseOwner: null,
                leaseExpiresAt: null,
                nextRetryAt: null,
                lastError: null,
                correlationId: `corr-e2e-${reportId}`,
                completedAt: ALERT_RECEIVED,
                createdAt: ALERT_RECEIVED,
                updatedAt: ALERT_RECEIVED,
              },
              assessment: {
                assessmentId: reportId + 2000,
                workItemId: reportId + 1000,
                sosReportId: reportId,
                assessmentStatus: "AVAILABLE",
                ruleVersion: "sangga-verify-v2.0.0",
                verification: {
                  ruleVersion: "sangga-verify-v2.0.0",
                  assessedAt: ALERT_RECEIVED,
                  verificationState: "CORROBORATED",
                  priorityIndicator: "HIGH",
                  urgencyLevel: "HIGH",
                  credibilityLevel: "HIGH",
                  abuseRiskLevel: "LOW",
                  evidenceQuality: "STRONG",
                  inferredHazardSubtype: "FLOOD",
                  subtypeConfidence: "EXPLICIT",
                  corroborationDetail: {
                    compatibleNearbyReports: 1,
                    ignoredUnrelatedReports: 0,
                    deduplicatedReports: 0,
                    independenceNote:
                      "Nearby SOS spatial proximity does not verify independent physical devices or reporters.",
                  },
                  ruleResults: [
                    {
                      ruleId: "PEOPLE_COUNT",
                      label: "Affected people count assessment",
                      outcome: "PASS",
                      detail: "Four affected citizens reported.",
                    },
                    {
                      ruleId: "GLOFAS_RIVER_DISCHARGE",
                      label: "GloFAS regional river discharge context",
                      outcome: "WARN",
                      detail:
                        "GloFAS modeled regional river discharge is 42.5 m³/s (rising); regional context only.",
                    },
                  ],
                  supportingReasons: [
                    "Valid coordinates within Quezon City coverage.",
                    "Open-Meteo precipitation aligns with flood report.",
                  ],
                  missingEvidence: [],
                  limitations: [
                    "Deterministic verification is advisory only; human operator review is required to verify SOS reports.",
                  ],
                  autoVerified: false,
                },
                externalEvidence: {
                  status: "AVAILABLE",
                  sosReportId: reportId,
                  retrievalTime: ALERT_RECEIVED,
                  weather: {
                    status: "AVAILABLE",
                    provider: "Open-Meteo",
                    sourceClass: "WEATHER_MODEL",
                    synthetic: false,
                    cached: false,
                    sourceUrl: "https://api.open-meteo.com/v1/forecast",
                    observationTime: ALERT_RECEIVED,
                    retrievalTime: ALERT_RECEIVED,
                    freshness: "CURRENT",
                    normalizedFacts: {
                      temperatureC: 27.4,
                      precipitationMm: 12.4,
                      rainMm: 12.4,
                      weatherCode: 65,
                      weatherDescription: "Heavy rain",
                      windSpeedKmh: 22,
                      windGustsKmh: 36,
                      past1hPrecipitationMm: 14.2,
                      past3hPrecipitationMm: 26.8,
                      past6hPrecipitationMm: 34.0,
                      past24hPrecipitationMm: 58.4,
                      forecast3hPrecipitationMm: 16.0,
                      forecast6hPrecipitationMm: 24.5,
                      forecast24hPrecipitationMm: 42.0,
                      maxForecastWindKmh: 26,
                      maxForecastGustKmh: 40,
                    },
                    limitations: [
                      "Open-Meteo provides modeled grid weather (~11 km resolution), not an on-street rain gauge measurement.",
                    ],
                  },
                  flood: {
                    status: "AVAILABLE",
                    provider: "Open-Meteo Flood / GloFAS",
                    sourceClass: "WEATHER_MODEL",
                    synthetic: false,
                    sourceUrl: "https://flood-api.open-meteo.com/v1/flood",
                    observationTime: "2026-09-21T00:00:00.000Z",
                    retrievalTime: ALERT_RECEIVED,
                    freshness: "CURRENT",
                    normalizedFacts: {
                      latestDischargeM3s: 42.5,
                      previousDischargeM3s: 31.0,
                      forecastPeakDischargeM3s: 58.2,
                      ensembleMeanM3s: 44.1,
                      ensembleMaxM3s: 61.0,
                      ensembleMinM3s: 33.5,
                      trend: "RISING",
                      units: "m³/s",
                      modelResolution: "GloFAS v4 (~5 km / 0.05°)",
                      latestDate: "2026-09-21",
                      forecastPeakDate: "2026-09-22",
                    },
                    limitations: [
                      "GloFAS provides regional modeled river discharge (m³/s), not street-level flood depth, QC sensor measurements, or road passability.",
                    ],
                  },
                  gdacs: {
                    status: "AVAILABLE",
                    matchStatus: "NO_MATCHING_ALERT",
                    provider: "GDACS",
                    sourceClass: "INTERNATIONAL_AUTH",
                    synthetic: false,
                    sourceUrl: "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH",
                    observationTime: ALERT_RECEIVED,
                    retrievalTime: ALERT_RECEIVED,
                    freshness: "CURRENT",
                    normalizedFacts: {
                      alertCount: 0,
                      alerts: [],
                    },
                    limitations: [
                      "GDACS provides regional disaster alerts and does not prove household-level impact; absence of a matching GDACS alert never downgrades local SOS urgency.",
                    ],
                  },
                  seismic: {
                    status: "AVAILABLE",
                    provider: "USGS Earthquake Hazards Program",
                    sourceClass: "INTERNATIONAL_AUTH",
                    synthetic: false,
                    sourceUrl: "https://earthquake.usgs.gov/fdsnws/event/1/query",
                    observationTime: ALERT_RECEIVED,
                    retrievalTime: ALERT_RECEIVED,
                    freshness: "RECENT_7D",
                    normalizedFacts: {
                      eventCount: 0,
                      maxMagnitude: null,
                      events: [],
                    },
                    limitations: [
                      "USGS provides epicenter magnitude and depth only; it does not directly measure local ground-shaking intensity or structural damage.",
                    ],
                  },
                  syntheticSensors: null,
                  evidenceItems: [],
                  limitations: [
                    "Open-Meteo provides modeled grid weather (~11 km resolution), not an on-street rain gauge measurement.",
                    "GloFAS provides regional modeled river discharge (m³/s), not street-level flood depth, QC sensor measurements, or road passability.",
                  ],
                },
                spatialContext: {
                  queryMode: "LINKED_INCIDENT_SPATIAL",
                  barangayResolution: {
                    matchStatus: "MATCH",
                    barangayId: 11,
                    barangayDisplayName: "Pansol",
                    districtNo: 3,
                  },
                  nearbyReportCount: 1,
                  nearbyReports: [],
                  nearbyIncidents: [
                    {
                      incidentId: 5001,
                      incidentReference: E2E_INCIDENTS[0].incidentReference,
                      statusCode: "IN_PROGRESS",
                      priorityCode: "HIGH",
                      linkedReportCount: 1,
                      distanceMeters: 240,
                    },
                  ],
                  suitableTeams: [
                    {
                      teamId: 4101,
                      teamCode: "TEAM-E2E-01",
                      teamName: "Pansol Response Unit",
                      statusCode: "AVAILABLE",
                      distanceMeters: 180,
                      availableResponderCount: 3,
                      capabilityCode: "FLOOD_RESPONSE",
                    },
                  ],
                  teamCapabilityFilter: "FLOOD_RESPONSE",
                  teamFilterFallbackUsed: false,
                  nearbyHospitals: [
                    {
                      hospitalId: 5201,
                      hospitalCode: "HOSP-E2E-01",
                      hospitalName: "Quezon City General Hospital",
                      ownershipCode: "PUBLIC",
                      addressText: "Seminary Road, Quezon City",
                      barangayDisplayName: "Pansol",
                      distanceMeters: 850,
                    },
                  ],
                  suitableEvacuationCenters: [
                    {
                      evacuationCenterId: 5101,
                      centerCode: "EVAC-E2E-01",
                      centerName: "Pansol Covered Court",
                      statusCode: "OPEN",
                      capacity: 240,
                      occupiedCapacity: 86,
                      availableCapacity: 154,
                      addressText: "Pansol, Quezon City",
                      barangayDisplayName: "Pansol",
                      operationalValuesSynthetic: true,
                      distanceMeters: 320,
                    },
                  ],
                  limitations: [
                    "One or more evacuation center occupancy figures carry operationalValuesSynthetic=true.",
                  ],
                },
                ragCitations: [
                  {
                    chunkId: 901,
                    chunkKey: "SOP-QC-FLD-03#1",
                    chunkIndex: 0,
                    chunkText:
                      "Assign nearest rescue team with watercraft gear when flood exceeds curb depth.",
                    documentId: 3,
                    documentKey: "SOP-QC-FLD-03",
                    title: "QC DRRMO Flood SOP",
                    categoryCode: "FLOOD",
                    sourceName:
                      "sangga-qc-corpus · PAGASA Heavy Rainfall & QCDRRMO Flood Rescue SOP (Academic Adaptation)",
                    sourceUrl: "https://www.pagasa.dost.gov.ph/",
                    versionTag: "1.0.0",
                    distance: 0.14,
                    similarityScore: 0.86,
                    embeddingModel: "nvidia/nemotron-3.5-embed-8b",
                    embeddingDimensions: 1024,
                    matchQuality: "STRONG",
                    isAcademicAdaptation: true,
                  },
                ],
                aiAssessment: {
                  status: "AVAILABLE",
                  advisoryOnly: true,
                  modelProvider: "openrouter",
                  modelName: "deepseek/deepseek-v4.1-flash",
                  requestedModel: "deepseek/deepseek-v4.1-flash",
                  promptVersion: "sangga-prompt-v2.0.0",
                  assessedAt: ALERT_RECEIVED,
                  assessment: {
                    incidentSummary: "Localized flooding report requiring dispatcher review.",
                    suggestedPriority: "HIGH",
                    supportingReasons: ["Heavy precipitation recorded nearby."],
                    relevantEvidence: [
                      "Open-Meteo precipitation 12.4 mm",
                      "GloFAS 42.5 m³/s rising",
                    ],
                    uncertainty: ["Citizen water depth estimate not yet field verified."],
                    recommendedConsiderations: [
                      "Verify flooded lane access before vehicle commitment.",
                    ],
                    eligibleResourceCandidates: [
                      {
                        resourceKind: "TEAM",
                        candidateId: 4101,
                        label: "Pansol Response Unit",
                        rationale: "Closest active team with available responders.",
                      },
                    ],
                    knowledgeCitations: [
                      {
                        chunkKey: "SOP-QC-FLD-03#1",
                        relevanceNote: "Floodwater rescue readiness",
                      },
                    ],
                    limitations: [
                      "AI assessment is strictly advisory; human operator review is required.",
                    ],
                  },
                  limitations: [
                    "AI assessment is strictly advisory; human operator review is required.",
                  ],
                  usage: {
                    promptTokens: 420,
                    completionTokens: 150,
                    totalTokens: 570,
                  },
                },
                limitations: [],
                modelProvider: "openrouter",
                modelName: "deepseek/deepseek-v4.1-flash",
                assessedAt: ALERT_RECEIVED,
                createdAt: ALERT_RECEIVED,
                updatedAt: ALERT_RECEIVED,
              },
            };
          }
          if (/^\/api\/resources\/inventory\/\d+\/movements$/.test(url.pathname)) {
            return [];
          }
          const detailMatch = url.pathname.match(/^\/api\/(incidents|dispatches)\/(\d+)$/);
          if (detailMatch) {
            const id = Number(detailMatch[2]);
            return detailMatch[1] === "incidents"
              ? E2E_INCIDENT_DETAILS[id]
              : E2E_DISPATCH_DETAILS[id];
          }
          return undefined;
        }
      }
    })();

    if (json === undefined) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify({ message: `Unmapped E2E GET: ${url.pathname}` }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { ...corsHeaders, "cache-control": "no-store" },
      body: JSON.stringify(json),
    });
  });
}
