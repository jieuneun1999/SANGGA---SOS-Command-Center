import { afterEach, describe, expect, it, vi } from "vitest";

import { createOperationsClient } from "./operations-client";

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
});
