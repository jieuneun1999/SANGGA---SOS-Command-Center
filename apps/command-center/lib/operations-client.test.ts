import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createOperationsClient,
  normalizeDirectIntelligence,
  normalizeReportIntelligence,
} from "./operations-client";

const socketHarness = vi.hoisted(() => {
  const handlers = new Map<string, (payload?: unknown) => void>();
  return {
    handlers,
    on: vi.fn((event: string, handler: (payload?: unknown) => void) => {
      handlers.set(event, handler);
    }),
    off: vi.fn((event: string) => {
      handlers.delete(event);
    }),
    disconnect: vi.fn(),
  };
});

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => socketHarness),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const session = {
  accessToken: "operator-token",
  expiresIn: 3600,
  tokenType: "Bearer" as const,
  user: {
    userId: 7,
    username: "operator",
    displayName: "Command Operator",
    role: "OPERATOR",
  },
};

afterEach(() => {
  vi.restoreAllMocks();
  socketHarness.handlers.clear();
});

describe("operations client", () => {
  it("retains deployed and assigned assets in the shared Resources and Dispatch snapshot", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/auth/login") return jsonResponse(session);
      const states = url.pathname.endsWith("/teams") ? ["ACTIVE", "DEPLOYED"]
        : url.pathname.endsWith("/responders") ? ["AVAILABLE", "ASSIGNED"]
          : url.pathname.endsWith("/vehicles") ? ["AVAILABLE", "EN_ROUTE"] : [];
      return jsonResponse(states
        .filter((_, index) => url.searchParams.get("availableOnly") !== "true" || index === 0)
        .map((statusCode) => ({ statusCode })));
    }));
    const client = createOperationsClient();
    await client.login("operator", "secret");
    const snapshot = await client.fetchOperationalSnapshot();

    expect(snapshot.teams.map((row) => row.statusCode)).toEqual(["ACTIVE", "DEPLOYED"]);
    expect(snapshot.responders.map((row) => row.statusCode)).toEqual(["AVAILABLE", "ASSIGNED"]);
    expect(snapshot.vehicles.map((row) => row.statusCode)).toEqual(["AVAILABLE", "EN_ROUTE"]);
  });

  it("logs in, attaches the bearer token, and reads the operational snapshot", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      if (path === "/api/auth/login") return jsonResponse(session);
      if (path === "/api/incidents") return jsonResponse([]);
      if (path === "/api/dispatches") return jsonResponse([]);
      if (path === "/api/assets/teams") return jsonResponse([]);
      if (path === "/api/assets/responders") return jsonResponse([]);
      if (path === "/api/assets/vehicles") return jsonResponse([]);
      if (path === "/api/resources/inventory") return jsonResponse([]);
      throw new Error(`unexpected request ${path} ${init?.method ?? "GET"}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = createOperationsClient();
    await expect(client.login("operator", "secret")).resolves.toEqual(session);
    await expect(client.fetchOperationalSnapshot()).resolves.toEqual({
      incidents: [],
      dispatches: [],
      teams: [],
      responders: [],
      vehicles: [],
      inventory: [],
    });

    const protectedCalls = fetchMock.mock.calls.slice(1);
    expect(protectedCalls).toHaveLength(6);
    for (const [, init] of protectedCalls) {
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer operator-token");
    }
  });

  it("creates an idempotent command and maps Oracle conflict responses safely", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({ incidentId: 11, incidentReference: "INC-11" }))
      .mockResolvedValueOnce(jsonResponse({ error: "state conflict" }, 409));
    vi.stubGlobal("fetch", fetchMock);

    const client = createOperationsClient();
    await client.login("operator", "secret");
    await client.createIncidentFromReport({
      sosReportId: 9,
      title: "Medical response",
      summary: null,
      priorityCode: "HIGH",
    });

    const [, commandCall] = fetchMock.mock.calls;
    const headers = new Headers(commandCall[1]?.headers);
    expect(commandCall[1]?.method).toBe("POST");
    expect(headers.get("Authorization")).toBe("Bearer operator-token");
    expect(headers.get("Idempotency-Key")).toMatch(/.+/);
    expect(headers.get("X-Correlation-Id")).toMatch(/.+/);

    await expect(
      client.setPriority(11, "CRITICAL"),
    ).rejects.toMatchObject({
      status: 409,
      message: "Oracle rejected the action because operational state changed. Refresh and review it.",
    });
  });

  it("shows the API's authored reason when an admin delete is blocked", async () => {
    const reason =
      "QA-TEAM cannot be deleted because it is referenced by 1 responder. Mark the team Unavailable to archive it.";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: "ASSET_CONFLICT", correlationId: "c-1", message: reason, retryable: false } }, 409),
      )
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: "ASSET_CONFLICT", correlationId: "c-2", message: "ORA-02292 child record found", retryable: false } }, 409),
      );
    vi.stubGlobal("fetch", fetchMock);
    const client = createOperationsClient();
    await client.login("operator", "secret");

    await expect(client.deleteAdminRecord("team", 354)).rejects.toMatchObject({ status: 409, message: reason });
    await expect(client.deleteAdminRecord("team", 354)).rejects.toMatchObject({
      status: 409,
      message: "Oracle rejected the action because operational state changed. Refresh and review it.",
    });
  });

  it("shows why Oracle refused an incident status revert", async () => {
    const reason = "Only an administrator can revert an incident status.";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({ error: { code: "FORBIDDEN", correlationId: "c-3", message: reason, retryable: false } }, 403));
    vi.stubGlobal("fetch", fetchMock);
    const client = createOperationsClient();
    await client.login("operator", "secret");

    await expect(
      client.transitionStatus(11, { statusCode: "ACKNOWLEDGED", changeReason: "Reverted: wrong stage" }),
    ).rejects.toMatchObject({ status: 403, message: reason });
  });

  it("calls POST /api/auth/logout with the bearer token and clears the local session", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(session));
    vi.stubGlobal("fetch", fetchMock);
    const client = createOperationsClient();
    await client.login("operator", "secret");
    expect(client.session()?.user.username).toBe("operator");
    client.logout();
    expect(client.session()).toBeNull();
    const logoutCall = fetchMock.mock.calls.find(
      ([input]) => new URL(String(input)).pathname === "/api/auth/logout",
    );
    expect(logoutCall).toBeDefined();
    expect(logoutCall?.[1]?.method).toBe("POST");
    expect(new Headers(logoutCall?.[1]?.headers).get("Authorization")).toBe("Bearer operator-token");
  });

  it("refuses unauthenticated Socket.IO connections and attaches auth.token once signed in", async () => {
    const { io } = await import("socket.io-client");
    vi.mocked(io).mockClear();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(session)));

    const client = createOperationsClient();
    const connectionStates: string[] = [];
    const unauthStop = client.subscribe(
      () => undefined,
      (state) => connectionStates.push(state),
    );
    expect(connectionStates).toEqual(["disconnected"]);
    expect(io).not.toHaveBeenCalled();
    unauthStop();

    await client.login("operator", "secret");
    const events: string[] = [];
    const stop = client.subscribe(
      () => undefined,
      () => undefined,
      (event) => events.push(event.eventName),
    );
    expect(io).toHaveBeenCalledWith(expect.any(String), {
      transports: ["websocket"],
      autoConnect: true,
      auth: { token: "operator-token" },
    });

    socketHarness.handlers.get("dispatch.updated")?.({
      eventName: "dispatch.updated",
      entityId: 41,
    });
    socketHarness.handlers.get("intelligence.updated")?.({
      eventName: "intelligence.updated",
      entityId: 91,
    });
    expect(events).toEqual(["dispatch.updated", "intelligence.updated"]);

    stop();
    expect(socketHarness.disconnect).toHaveBeenCalledOnce();
    expect(socketHarness.handlers.has("dispatch.updated")).toBe(false);
    expect(socketHarness.handlers.has("intelligence.updated")).toBe(false);
  });

  it("attaches Bearer token to fetchSnapshot, reconciles /api/auth/me, and surfaces backend conflicts for admin/stock routes", async () => {
    const adminSession = {
      ...session,
      user: { ...session.user, role: "ADMIN" },
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      if (path === "/api/auth/login") return jsonResponse(session);
      if (path === "/api/operations/snapshot") return jsonResponse({ sosInbox: [], responders: [], evacuationCenters: [], hospitals: [] });
      if (path === "/api/auth/me") return jsonResponse({ user: adminSession.user });
      if (path === "/api/admin/staff/7" && init?.method === "PATCH") {
        return jsonResponse({ message: "Cannot disable the last active administrator." }, 409);
      }
      if (path === "/api/intelligence/reports/42") {
        return jsonResponse({
          sosReportId: 42,
          sosReference: "SOS-42",
          sosStatus: "RECEIVED",
          status: "AVAILABLE",
          workItem: null,
          assessment: null,
        });
      }
      throw new Error(`unexpected request ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = createOperationsClient();
    await expect(client.fetchSnapshot()).rejects.toMatchObject({ status: 401 });

    await client.login("operator", "secret");
    await client.fetchSnapshot();
    const snapshotCall = fetchMock.mock.calls.find(
      ([input]) => new URL(String(input)).pathname === "/api/operations/snapshot",
    );
    expect(new Headers(snapshotCall?.[1]?.headers).get("Authorization")).toBe("Bearer operator-token");

    await expect(client.fetchMe()).resolves.toMatchObject({ user: { role: "ADMIN" } });
    expect(client.session()?.user.role).toBe("ADMIN");

    await expect(client.updateAdminStaff(7, { statusCode: "DISABLED" })).rejects.toMatchObject({
      status: 409,
      message: "Cannot disable the last active administrator.",
    });

    await expect(client.fetchReportIntelligence(42)).resolves.toMatchObject({
      sosReportId: 42,
      status: "AVAILABLE",
    });
  });

  it("loads authenticated Oracle Spatial candidates with typed query contracts", async () => {
    const spatialResponses = [
      { matchStatus: "NO_BOUNDARY_DATA", barangayId: null, barangayDisplayName: null, districtNo: null },
      [{ incidentId: 22, incidentReference: "INC-22", statusCode: "OPEN", priorityCode: "HIGH", linkedReportCount: 1, distanceMeters: 120 }],
      [{ teamId: 7, teamCode: "TEAM-7", teamName: "Medical Response", statusCode: "AVAILABLE", distanceMeters: 250, availableResponderCount: 2, capabilityCode: "MEDICAL" }],
      [{ hospitalId: 3, hospitalCode: "H-3", hospitalName: "QC General", ownershipCode: "PUBLIC", addressText: "QC", barangayDisplayName: "Bago Bantay", distanceMeters: 900 }],
      [{ evacuationCenterId: 4, centerCode: "E-4", centerName: "Covered Court", statusCode: "OPEN", capacity: 100, occupiedCapacity: 20, availableCapacity: 80, addressText: "QC", barangayDisplayName: "Bago Bantay", operationalValuesSynthetic: true, distanceMeters: 1100 }],
    ];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        const response = spatialResponses.shift();
        if (!response) throw new Error(`unexpected request ${url.pathname}`);
        expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer operator-token");
        return jsonResponse(response);
      });
    vi.stubGlobal("fetch", fetchMock);

    const client = createOperationsClient();
    await client.login("operator", "secret");
    await expect(client.resolveBarangay({ latitude: 14.676, longitude: 121.0437 })).resolves.toMatchObject({ matchStatus: "NO_BOUNDARY_DATA" });
    await expect(client.fetchNearbyIncidents({ latitude: 14.676, longitude: 121.0437 })).resolves.toHaveLength(1);
    await expect(client.fetchSuitableTeams({ incidentId: 22, capabilityCode: "MEDICAL" })).resolves.toHaveLength(1);
    await expect(client.fetchNearbyHospitals({ incidentId: 22 })).resolves.toHaveLength(1);
    await expect(client.fetchSuitableEvacuationCenters({ incidentId: 22, requiredCapacity: 3 })).resolves.toHaveLength(1);

    const paths = fetchMock.mock.calls.slice(1).map(([input]) => new URL(String(input)).pathname);
    expect(paths).toEqual([
      "/api/spatial/resolve-barangay",
      "/api/spatial/nearby-incidents",
      "/api/spatial/teams",
      "/api/spatial/hospitals",
      "/api/spatial/evacuation-centers",
    ]);
    expect(new URL(String(fetchMock.mock.calls[2][0])).search).toContain("radiusMeters=5000");
  });

  it("requires an authenticated operator and sends the bearer token for acknowledgement", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({ sosReportId: 101, status: "VERIFIED" }));
    vi.stubGlobal("fetch", fetchMock);

    const client = createOperationsClient();
    await client.login("operator", "secret");
    await client.acknowledge(101);

    const [, acknowledgeCall] = fetchMock.mock.calls;
    expect(acknowledgeCall[1]?.method).toBe("POST");
    expect(new Headers(acknowledgeCall[1]?.headers).get("Authorization")).toBe("Bearer operator-token");
    expect(acknowledgeCall[1]?.body).toBe("{}");
  });

  it("normalizes live backend intelligence responses, retry workItems, and alreadyProcessing run-once payloads", async () => {
    const backendReportPayload = {
      sosReportId: 7001,
      sosReference: "SOS-2026-7001",
      sosStatus: "RECEIVED",
      status: "AVAILABLE",
      workItem: {
        workItemId: 88,
        workKey: "sos-assess:7001",
        sosReportId: 7001,
        statusCode: "COMPLETED",
        attemptCount: 1,
        maxAttempts: 3,
        leaseToken: null,
        leaseOwner: null,
        leaseExpiresAt: null,
        nextRetryAt: null,
        lastError: null,
        correlationId: "corr-1",
        completedAt: "2026-09-21T10:01:00.000Z",
        createdAt: "2026-09-21T10:00:00.000Z",
        updatedAt: "2026-09-21T10:01:00.000Z",
      },
      assessment: {
        assessmentId: 501,
        workItemId: 88,
        sosReportId: 7001,
        assessmentStatus: "AVAILABLE",
        ruleVersion: "sangga-verify-v2.0.0",
        verification: {
          ruleVersion: "sangga-verify-v2.0.0",
          assessedAt: "2026-09-21T10:01:00.000Z",
          verificationState: "CORROBORATED",
          priorityIndicator: "HIGH",
          urgencyLevel: "HIGH",
          credibilityLevel: "HIGH",
          abuseRiskLevel: "LOW",
          evidenceQuality: "STRONG",
          inferredHazardSubtype: "FLOOD",
          subtypeConfidence: "EXPLICIT",
          corroborationDetail: {
            compatibleNearbyReports: 2,
            ignoredUnrelatedReports: 1,
            deduplicatedReports: 1,
            independenceNote: "Proximity heuristic only.",
          },
          ruleResults: [
            {
              ruleId: "GLOFAS_RIVER_DISCHARGE",
              label: "GloFAS regional river discharge context",
              outcome: "WARN",
              detail: "Rising regional modeled discharge.",
            },
          ],
          supportingReasons: ["Heavy rainfall aligned with flood report."],
          missingEvidence: [],
          limitations: ["Advisory only."],
          autoVerified: false,
        },
        externalEvidence: {
          status: "AVAILABLE",
          sosReportId: 7001,
          retrievalTime: "2026-09-21T10:00:30.000Z",
          weather: {
            status: "AVAILABLE",
            provider: "Open-Meteo",
            sourceClass: "WEATHER_MODEL",
            synthetic: false,
            cached: true,
            sourceUrl: "https://api.open-meteo.com/v1/forecast",
            observationTime: "2026-09-21T10:00:00.000Z",
            retrievalTime: "2026-09-21T10:00:30.000Z",
            freshness: "CACHED",
            normalizedFacts: {
              temperatureC: 27.1,
              precipitationMm: 14.5,
              rainMm: 14.5,
              weatherCode: 65,
              weatherDescription: "Heavy rain",
              windSpeedKmh: 22,
              windGustsKmh: 38,
              past1hPrecipitationMm: 15.2,
              past3hPrecipitationMm: 29.0,
              past6hPrecipitationMm: 36.4,
              past24hPrecipitationMm: 61.2,
              forecast3hPrecipitationMm: 12.0,
              forecast6hPrecipitationMm: 18.5,
              forecast24hPrecipitationMm: 34.0,
              maxForecastWindKmh: 28,
              maxForecastGustKmh: 45,
            },
            limitations: ["Grid weather only."],
          },
          flood: {
            status: "AVAILABLE",
            provider: "Open-Meteo Flood / GloFAS",
            sourceClass: "WEATHER_MODEL",
            synthetic: false,
            sourceUrl: "https://flood-api.open-meteo.com/v1/flood",
            observationTime: "2026-09-21T00:00:00.000Z",
            retrievalTime: "2026-09-21T10:00:30.000Z",
            freshness: "CURRENT",
            normalizedFacts: {
              latestDischargeM3s: 42.5,
              previousDischargeM3s: 30.2,
              forecastPeakDischargeM3s: 61.4,
              ensembleMeanM3s: 44.0,
              ensembleMaxM3s: 64.0,
              ensembleMinM3s: 32.0,
              trend: "RISING",
              units: "m³/s",
              modelResolution: "GloFAS v4 (~5 km / 0.05°)",
              latestDate: "2026-09-21",
              forecastPeakDate: "2026-09-22",
            },
            limitations: ["Regional river discharge only."],
          },
          gdacs: {
            status: "AVAILABLE",
            matchStatus: "MATCH_FOUND",
            provider: "GDACS",
            sourceClass: "INTERNATIONAL_AUTH",
            synthetic: false,
            sourceUrl: "https://www.gdacs.org/gdacsapi",
            observationTime: "2026-09-21T09:00:00.000Z",
            retrievalTime: "2026-09-21T10:00:30.000Z",
            freshness: "CURRENT",
            normalizedFacts: {
              alertCount: 1,
              alerts: [
                {
                  eventId: "FL-900",
                  eventType: "FL",
                  eventName: "Metro Manila Flood Alert",
                  alertLevel: "Orange",
                  fromDate: "2026-09-20",
                  toDate: "2026-09-22",
                  dateModified: "2026-09-21T09:00:00.000Z",
                  country: "Philippines",
                  distanceKm: 12.4,
                  severityText: "Orange flood alert",
                  reportUrl: null,
                },
              ],
            },
            limitations: ["Regional alert only."],
          },
          seismic: {
            status: "AVAILABLE",
            provider: "USGS Earthquake Hazards Program",
            sourceClass: "INTERNATIONAL_AUTH",
            synthetic: false,
            sourceUrl: "https://earthquake.usgs.gov/fdsnws",
            observationTime: "2026-09-21T09:50:00.000Z",
            retrievalTime: "2026-09-21T10:00:30.000Z",
            freshness: "RECENT_7D",
            normalizedFacts: {
              eventCount: 1,
              maxMagnitude: 4.1,
              events: [
                {
                  eventId: "us1000abc",
                  magnitude: 4.1,
                  place: "18km NE of Quezon City",
                  time: "2026-09-20T12:00:00.000Z",
                  distanceKm: 24.5,
                  depthKm: 10.0,
                  hoursBeforeReport: 22,
                  correlationTier: "BACKGROUND_HISTORY",
                },
              ],
            },
            limitations: ["Epicenter magnitude only."],
          },
          syntheticSensors: {
            status: "AVAILABLE",
            enabled: true,
            provider: "SANGGA Academic Simulated QC Sensor Feed",
            sourceClass: "LOCAL_SENSOR",
            synthetic: true,
            sourceUrl: "urn:sangga:synthetic:qc-flood-sensors:v1",
            observationTime: "2026-09-21T10:00:30.000Z",
            retrievalTime: "2026-09-21T10:00:30.000Z",
            freshness: "SYNTHETIC_FIXTURE",
            normalizedFacts: {
              readingCount: 1,
              readings: [
                {
                  sensorId: "SYN-QC-TULLAHAN-01",
                  locationLabel: "Tullahan River Bridge (Academic Demo Station)",
                  barangayName: "Gulod",
                  latitude: 14.7066,
                  longitude: 121.0365,
                  distanceKm: 3.1,
                  observationTime: "2026-09-21T10:00:30.000Z",
                  waterLevelMeters: 1.92,
                  rainGaugeMmHr: 18.4,
                  unit: "m",
                  sensorStatus: "ALERT_DEMO",
                  illustrativeThresholdMeters: 1.8,
                  illustrativeThresholdLabel: "Illustrative academic prototype threshold",
                  sourceClass: "LOCAL_SENSOR",
                  synthetic: true,
                },
              ],
            },
            limitations: ["Synthetic academic demonstration fixture only."],
          },
          evidenceItems: [],
          limitations: ["Combined external limitations."],
        },
        spatialContext: {
          queryMode: "REPORT_COORDINATES_SPATIAL",
          barangayResolution: {
            matchStatus: "NO_BOUNDARY_DATA",
            barangayId: null,
            barangayDisplayName: null,
            districtNo: null,
          },
          nearbyReportCount: 1,
          nearbyReports: [
            {
              sosReportId: 7002,
              sosReference: "SOS-7002",
              emergencyType: "FLOOD",
              statusCode: "RECEIVED",
              reportedAt: "2026-09-21T09:58:00.000Z",
              distanceMeters: 210,
            },
          ],
          nearbyIncidents: [],
          suitableTeams: [
            {
              teamId: 4101,
              teamCode: "TEAM-4101",
              teamName: "Pansol Response Unit",
              statusCode: "ACTIVE",
              distanceMeters: 180,
              availableResponderCount: 3,
              capabilityCode: "FLOOD_RESPONSE",
            },
          ],
          teamCapabilityFilter: "FLOOD_RESPONSE",
          teamFilterFallbackUsed: true,
          nearbyHospitals: [
            {
              hospitalId: 5201,
              hospitalCode: "H-5201",
              hospitalName: "QC General Hospital",
              ownershipCode: "PUBLIC",
              addressText: "Seminary Rd",
              barangayDisplayName: "Pansol",
              distanceMeters: 850,
            },
          ],
          suitableEvacuationCenters: [
            {
              evacuationCenterId: 5101,
              centerCode: "EV-5101",
              centerName: "Pansol Covered Court",
              statusCode: "OPEN",
              capacity: 240,
              occupiedCapacity: 86,
              availableCapacity: 154,
              addressText: "Pansol",
              barangayDisplayName: "Pansol",
              operationalValuesSynthetic: true,
              distanceMeters: 320,
            },
          ],
          limitations: ["BARANGAY_BOUNDARIES table is unseeded."],
        },
        ragCitations: [
          {
            chunkId: 12,
            chunkKey: "qc-flood-sop-01",
            chunkIndex: 0,
            chunkText: "Deploy shallow-water rescue unit and coordinate barangay DRRMC.",
            documentId: 3,
            documentKey: "qc-flood-sop",
            title: "QC DRRMO Flood SOP",
            categoryCode: "FLOOD",
            sourceName: "SANGGA QC Corpus (Academic Adaptation)",
            sourceUrl: null,
            versionTag: "v2.0.0",
            distance: 0.12,
            similarityScore: 0.88,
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
          assessedAt: "2026-09-21T10:01:00.000Z",
          assessment: {
            incidentSummary: "Rising floodwaters in Pansol residential street.",
            suggestedPriority: "HIGH",
            supportingReasons: ["Rainfall + GloFAS rise align."],
            relevantEvidence: ["Open-Meteo 15.2mm/1h"],
            uncertainty: ["Water depth requires field confirmation."],
            recommendedConsiderations: ["Verify approach lane before committing vehicle."],
            eligibleResourceCandidates: [
              {
                resourceKind: "TEAM",
                candidateId: 4101,
                label: "Pansol Response Unit",
                rationale: "Closest active unit.",
              },
            ],
            knowledgeCitations: [
              {
                chunkKey: "qc-flood-sop-01",
                relevanceNote: "Floodwater response checklist",
              },
            ],
            limitations: ["Advisory only."],
          },
          limitations: ["Advisory only."],
          usage: { promptTokens: 400, completionTokens: 150, totalTokens: 550 },
        },
        limitations: ["Advisory only."],
        modelProvider: "openrouter",
        modelName: "deepseek/deepseek-v4.1-flash",
        assessedAt: "2026-09-21T10:01:00.000Z",
      },
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path === "/api/auth/login") return jsonResponse(session);
      if (path === "/api/intelligence/reports/7001") return jsonResponse(backendReportPayload);
      if (path === "/api/intelligence/reports/7001/retry") {
        return jsonResponse({
          workItemId: 88,
          sosReportId: 7001,
          statusCode: "PENDING",
          attemptCount: 0,
          maxAttempts: 3,
          leaseToken: null,
          leaseOwner: null,
          leaseExpiresAt: null,
        });
      }
      if (path === "/api/intelligence/reports/7001/run-once") {
        return jsonResponse({
          executionMode: "DIRECT_FALLBACK",
          deduplicated: true,
          alreadyProcessing: true,
          workItem: {
            workItemId: 88,
            sosReportId: 7001,
            statusCode: "PROCESSING",
            attemptCount: 1,
            maxAttempts: 3,
            leaseToken: "lease-xyz",
            leaseOwner: "n8n-worker",
            leaseExpiresAt: "2026-09-21T10:05:00.000Z",
          },
          assessment: null,
        });
      }
      throw new Error(`unexpected ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = createOperationsClient();
    await client.login("operator", "secret");

    const intel = await client.fetchReportIntelligence(7001);
    expect(intel.workItem?.statusCode).toBe("COMPLETED");
    expect(intel.assessment?.verification?.ruleVersion).toBe("sangga-verify-v2.0.0");
    expect(intel.assessment?.verification?.evidenceQuality).toBe("STRONG");
    expect(intel.assessment?.verification?.ruleResults[0]).toEqual({
      ruleId: "GLOFAS_RIVER_DISCHARGE",
      label: "GloFAS regional river discharge context",
      outcome: "WARN",
      detail: "Rising regional modeled discharge.",
    });
    expect(intel.assessment?.externalEvidence?.weather?.cached).toBe(true);
    expect(intel.assessment?.externalEvidence?.flood?.normalizedFacts?.latestDischargeM3s).toBe(42.5);
    expect(intel.assessment?.externalEvidence?.gdacs?.matchStatus).toBe("MATCH_FOUND");
    expect(intel.assessment?.externalEvidence?.syntheticSensors?.enabled).toBe(true);
    expect(intel.assessment?.spatialContext?.teamFilterFallbackUsed).toBe(true);
    expect(intel.assessment?.ragCitations[0]?.isAcademicAdaptation).toBe(true);
    expect(intel.assessment?.aiAssessment?.promptVersion).toBe("sangga-prompt-v2.0.0");
    expect(intel.assessment?.aiAssessment?.assessment?.eligibleResourceCandidates[0]).toEqual({
      resourceKind: "TEAM",
      candidateId: 4101,
      label: "Pansol Response Unit",
      rationale: "Closest active unit.",
    });

    const retried = await client.retryReportIntelligence(7001);
    expect(retried.statusCode).toBe("PENDING");
    expect(retried.leaseToken).toBeNull();

    const direct = await client.runReportIntelligenceOnce(7001);
    expect(direct.alreadyProcessing).toBe(true);
    expect(direct.workItem?.leaseOwner).toBe("n8n-worker");
    expect(direct.workItem?.leaseToken).toBe("lease-xyz");
    expect(direct.assessment).toBeNull();

    // Also verifies legacy ruleCode/candidateType/flat-weather adaptation
    const legacyNormalized = normalizeReportIntelligence({
      sosReportId: 7002,
      sosReference: "SOS-7002",
      sosStatus: "RECEIVED",
      status: "AVAILABLE",
      workItem: { workItemId: 99, status: "COMPLETED", attemptCount: 1, maxAttempts: 3 },
      assessment: {
        assessmentStatus: "AVAILABLE",
        ruleVersion: "sangga-verify-v1.0.0",
        verification: {
          verificationState: "NEEDS_REVIEW",
          priorityIndicator: "HIGH",
          urgencyLevel: "HIGH",
          credibilityLevel: "MEDIUM",
          abuseRiskLevel: "LOW",
          ruleResults: [{ ruleCode: "LEGACY_RULE", outcome: "PASS", explanation: "Legacy detail" }],
          supportingReasons: [],
          missingEvidence: [],
          limitations: [],
          autoVerified: false,
        },
        externalEvidence: {
          status: "AVAILABLE",
          weather: { precipitationMm: 8.2, condition: "Moderate rain" },
          seismic: { maxMagnitudeNearby: 3.4 },
          limitations: [],
        },
        spatialContext: {
          queryMode: "REPORT_COORDINATES_SPATIAL",
          barangayResolution: { barangayDisplayName: "Pansol" },
          nearbyReportCount: 0,
          suitableTeams: [],
          nearbyHospitals: [],
          suitableEvacuationCenters: [],
          limitations: [],
        },
        ragCitations: [
          {
            chunkId: "legacy-1",
            documentTitle: "Legacy SOP",
            excerpt: "Legacy excerpt",
            score: 0.77,
          },
        ],
        aiAssessment: {
          status: "AVAILABLE",
          advisoryOnly: true,
          modelProvider: "google-gemini",
          modelName: "gemini-2.5-flash",
          assessedAt: "2026-09-21T10:00:00.000Z",
          assessment: {
            incidentSummary: "Legacy summary",
            suggestedPriority: "HIGH",
            supportingReasons: [],
            relevantEvidence: [],
            uncertainty: [],
            recommendedConsiderations: [],
            eligibleResourceCandidates: [
              { candidateType: "TEAM", id: 4102, name: "Loyola Medical Unit", rationale: "Legacy" },
            ],
            knowledgeCitations: ["legacy-1"],
            limitations: [],
          },
          limitations: [],
        },
        limitations: [],
        modelProvider: "google-gemini",
        modelName: "gemini-2.5-flash",
        assessedAt: "2026-09-21T10:00:00.000Z",
      },
    });
    expect(legacyNormalized.workItem?.statusCode).toBe("COMPLETED");
    expect(legacyNormalized.assessment?.verification?.ruleResults[0]).toEqual({
      ruleId: "LEGACY_RULE",
      label: "LEGACY_RULE",
      outcome: "PASS",
      detail: "Legacy detail",
    });
    expect(legacyNormalized.assessment?.externalEvidence?.weather?.normalizedFacts?.precipitationMm).toBe(8.2);
    expect(legacyNormalized.assessment?.aiAssessment?.assessment?.eligibleResourceCandidates[0]).toEqual({
      resourceKind: "TEAM",
      candidateId: 4102,
      label: "Loyola Medical Unit",
      rationale: "Legacy",
    });

    const directWrapped = normalizeDirectIntelligence(backendReportPayload);
    expect(directWrapped.executionMode).toBe("DIRECT_FALLBACK");
  });
});
