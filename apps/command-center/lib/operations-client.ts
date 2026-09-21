import { io, type Socket } from "socket.io-client";

import type { OperationsEvent } from "./operations-state";
import type { OperationsSnapshot } from "./operations-types";
import type {
  OperationalBarangayResolution,
  OperationalDispatchDetail,
  OperationalIncidentDetail,
  OperationalNearbyHospital,
  OperationalNearbyIncident,
  OperationalSuitableEvacuationCenter,
  OperationalSuitableTeam,
  OperatorSession,
  OperationalSnapshot,
} from "./operational-types";

export type OperationsConnectionState =
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export const OPERATIONAL_EVENT_NAMES = [
  "incident.created",
  "incident.updated",
  "incident.report-linked",
  "dispatch.created",
  "dispatch.updated",
  "asset.team.updated",
  "asset.vehicle.updated",
  "resource.inventory.updated",
  "resource.allocation.updated",
] as const;

export type OperationalEventName = (typeof OPERATIONAL_EVENT_NAMES)[number];

export type OperationalEvent = {
  eventId?: string;
  eventName: OperationalEventName;
  occurredAt?: string;
  correlationId?: string;
  entityId?: number;
  entityVersion?: number;
  updatedAt?: string;
  payload?: Record<string, unknown>;
};

export class OperationsClientError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "OperationsClientError";
    this.status = status;
  }
}

export type OperationsClient = {
  baseUrl: string;
  session(): OperatorSession | null;
  login(username: string, password: string): Promise<OperatorSession>;
  logout(): void;
  fetchSnapshot(signal?: AbortSignal): Promise<OperationsSnapshot>;
  fetchOperationalSnapshot(): Promise<OperationalSnapshot>;
  fetchIncidentDetail(incidentId: number): Promise<OperationalIncidentDetail>;
  fetchDispatchDetail(dispatchId: number): Promise<OperationalDispatchDetail>;
  resolveBarangay(input: { latitude: number; longitude: number }): Promise<OperationalBarangayResolution>;
  fetchNearbyIncidents(input: { latitude: number; longitude: number; radiusMeters?: number }): Promise<OperationalNearbyIncident[]>;
  fetchSuitableTeams(input: { incidentId: number; capabilityCode?: string; limit?: number }): Promise<OperationalSuitableTeam[]>;
  fetchNearbyHospitals(input: { incidentId: number; limit?: number }): Promise<OperationalNearbyHospital[]>;
  fetchSuitableEvacuationCenters(input: { incidentId: number; requiredCapacity?: number; limit?: number }): Promise<OperationalSuitableEvacuationCenter[]>;
  acknowledge(sosReportId: string | number): Promise<unknown>;
  createIncidentFromReport(input: {
    sosReportId: number;
    title: string;
    summary: string | null;
    priorityCode: string;
  }): Promise<OperationalIncidentDetail>;
  linkReport(
    incidentId: number,
    input: { sosReportId: number; linkType: "PRIMARY" | "RELATED" | "DUPLICATE" },
  ): Promise<OperationalIncidentDetail>;
  setPriority(incidentId: number, priorityCode: string): Promise<OperationalIncidentDetail>;
  transitionStatus(
    incidentId: number,
    input: { statusCode: string; changeReason: string },
  ): Promise<OperationalIncidentDetail>;
  createDispatch(input: {
    incidentId: number;
    teamId: number;
    responderId: number | null;
    vehicleId: number | null;
  }): Promise<OperationalDispatchDetail>;
  approveDispatch(
    dispatchId: number,
    resourceRequests: Array<{ inventoryId: number; quantity: number }>,
  ): Promise<OperationalDispatchDetail>;
  progressDispatch(
    dispatchId: number,
    action: "en-route" | "arrived" | "complete" | "cancel",
  ): Promise<OperationalDispatchDetail>;
  issueReserved(dispatchId: number, allocationId: number, quantity: number): Promise<unknown>;
  releaseReserved(dispatchId: number, allocationId: number): Promise<unknown>;
  subscribe(
    onEvent: (event: OperationsEvent) => void,
    onConnection: (state: OperationsConnectionState) => void,
    onOperationalEvent?: (event: OperationalEvent) => void,
  ): () => void;
};

const SESSION_KEY = "resqcity.command-center.operator-session";

function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  return (configured || "http://localhost:3000").replace(/\/+$/, "");
}

function readSession(): OperatorSession | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.sessionStorage.getItem(SESSION_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value) as OperatorSession;
    return parsed?.accessToken && parsed.user ? parsed : null;
  } catch {
    return null;
  }
}

function positiveId(value: string | number): string {
  const normalized = String(value);
  if (!/^[1-9]\d*$/.test(normalized)) {
    throw new OperationsClientError("Select a valid operational record first.", 400);
  }
  return normalized;
}

function commandId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function commandHeaders(token: string, correlationId = commandId()): HeadersInit {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    "Idempotency-Key": commandId(),
    "X-Correlation-Id": correlationId,
  };
}

function spatialQuery(values: Record<string, number | string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) query.set(key, String(value));
  }
  return query.toString();
}

export function createOperationsClient(): OperationsClient {
  const baseUrl = getApiBaseUrl();
  let currentSession = readSession();

  async function requestJson<T>(
    path: string,
    init: RequestInit = {},
    authenticated = true,
  ): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    if (authenticated && currentSession?.accessToken) {
      headers.set("Authorization", `Bearer ${currentSession.accessToken}`);
    }

    let response: Response;
    try {
      response = await fetch(`${baseUrl}${path}`, { ...init, headers });
    } catch {
      throw new OperationsClientError("The operations service could not be reached.");
    }

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // Keep driver/proxy output out of the operator surface.
    }
    if (!response.ok) {
      if (response.status === 401 && authenticated) {
        currentSession = null;
        if (typeof window !== "undefined") window.sessionStorage.removeItem(SESSION_KEY);
      }
      const message =
        response.status === 401
          ? "Operator authentication is required."
          : response.status === 403
            ? "This operator role cannot perform that action."
            : response.status === 409 || response.status === 423
              ? "Oracle rejected the action because operational state changed. Refresh and review it."
              : response.status >= 500
                ? "The operations service is unavailable."
                : "The operations request was not accepted.";
      throw new OperationsClientError(message, response.status);
    }
    return body as T;
  }

  async function requireSession(): Promise<OperatorSession> {
    if (!currentSession) {
      throw new OperationsClientError("Operator authentication is required.", 401);
    }
    return currentSession;
  }

  async function command<T>(path: string, body: unknown): Promise<T> {
    const session = await requireSession();
    return requestJson<T>(path, {
      method: "POST",
      headers: commandHeaders(session.accessToken),
      body: JSON.stringify(body),
    });
  }

  return {
    baseUrl,
    session: () => currentSession,
    async login(username, password) {
      const next = await requestJson<OperatorSession>(
        "/api/auth/login",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        },
        false,
      );
      if (!next.accessToken || !next.user) {
        throw new OperationsClientError("The API did not return an operator session.");
      }
      currentSession = next;
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      }
      return next;
    },
    logout() {
      currentSession = null;
      if (typeof window !== "undefined") window.sessionStorage.removeItem(SESSION_KEY);
    },
    async fetchSnapshot(signal) {
      return requestJson<OperationsSnapshot>("/api/operations/snapshot", { signal }, false);
    },
    async fetchOperationalSnapshot() {
      await requireSession();
      const [incidents, dispatches, teams, responders, vehicles, inventory] = await Promise.all([
        requestJson<OperationalSnapshot["incidents"]>("/api/incidents"),
        requestJson<OperationalSnapshot["dispatches"]>("/api/dispatches"),
        requestJson<OperationalSnapshot["teams"]>("/api/assets/teams?availableOnly=true"),
        requestJson<OperationalSnapshot["responders"]>("/api/assets/responders?availableOnly=true"),
        requestJson<OperationalSnapshot["vehicles"]>("/api/assets/vehicles?availableOnly=true"),
        requestJson<OperationalSnapshot["inventory"]>("/api/resources/inventory"),
      ]);
      return { incidents, dispatches, teams, responders, vehicles, inventory };
    },
    async fetchIncidentDetail(incidentId) {
      return requestJson<OperationalIncidentDetail>(`/api/incidents/${positiveId(incidentId)}`);
    },
    async fetchDispatchDetail(dispatchId) {
      return requestJson<OperationalDispatchDetail>(`/api/dispatches/${positiveId(dispatchId)}`);
    },
    async resolveBarangay(input) {
      await requireSession();
      const query = spatialQuery({ lat: input.latitude, lng: input.longitude });
      return requestJson<OperationalBarangayResolution>(`/api/spatial/resolve-barangay?${query}`);
    },
    async fetchNearbyIncidents(input) {
      await requireSession();
      const query = spatialQuery({
        lat: input.latitude,
        lng: input.longitude,
        radiusMeters: input.radiusMeters ?? 5_000,
      });
      return requestJson<OperationalNearbyIncident[]>(`/api/spatial/nearby-incidents?${query}`);
    },
    async fetchSuitableTeams(input) {
      await requireSession();
      const query = spatialQuery({
        incidentId: input.incidentId,
        capabilityCode: input.capabilityCode,
        limit: input.limit ?? 10,
      });
      return requestJson<OperationalSuitableTeam[]>(`/api/spatial/teams?${query}`);
    },
    async fetchNearbyHospitals(input) {
      await requireSession();
      const query = spatialQuery({ incidentId: input.incidentId, limit: input.limit ?? 5 });
      return requestJson<OperationalNearbyHospital[]>(`/api/spatial/hospitals?${query}`);
    },
    async fetchSuitableEvacuationCenters(input) {
      await requireSession();
      const query = spatialQuery({
        incidentId: input.incidentId,
        requiredCapacity: input.requiredCapacity,
        limit: input.limit ?? 5,
      });
      return requestJson<OperationalSuitableEvacuationCenter[]>(`/api/spatial/evacuation-centers?${query}`);
    },
    async acknowledge(sosReportId) {
      const id = positiveId(sosReportId);
      const session = await requireSession();
      return requestJson(`/api/sos/${id}/acknowledge`, {
        method: "POST",
        headers: commandHeaders(session.accessToken),
        body: "{}",
      });
    },
    async createIncidentFromReport(input) {
      return command<OperationalIncidentDetail>("/api/incidents/from-report", input);
    },
    async linkReport(incidentId, input) {
      return command<OperationalIncidentDetail>(`/api/incidents/${positiveId(incidentId)}/reports`, input);
    },
    async setPriority(incidentId, priorityCode) {
      return command<OperationalIncidentDetail>(`/api/incidents/${positiveId(incidentId)}/priority`, { priorityCode });
    },
    async transitionStatus(incidentId, input) {
      return command<OperationalIncidentDetail>(`/api/incidents/${positiveId(incidentId)}/status`, input);
    },
    async createDispatch(input) {
      const response = await command<{ dispatch: OperationalDispatchDetail }>("/api/dispatches", {
        ...input,
        resourceRequests: [],
      });
      return response.dispatch;
    },
    async approveDispatch(dispatchId, resourceRequests) {
      return command<OperationalDispatchDetail>(`/api/dispatches/${positiveId(dispatchId)}/approve`, { resourceRequests });
    },
    async progressDispatch(dispatchId, action) {
      const body = action === "cancel" ? { reason: "Operator cancelled from command center" } : {};
      return command<OperationalDispatchDetail>(`/api/dispatches/${positiveId(dispatchId)}/${action}`, body);
    },
    async issueReserved(dispatchId, allocationId, quantity) {
      const session = await requireSession();
      return requestJson(`/api/dispatches/${positiveId(dispatchId)}/allocations/${positiveId(allocationId)}/issue`, {
        method: "POST",
        headers: commandHeaders(session.accessToken),
        body: JSON.stringify({ quantity }),
      });
    },
    async releaseReserved(dispatchId, allocationId) {
      const session = await requireSession();
      return requestJson(`/api/dispatches/${positiveId(dispatchId)}/allocations/${positiveId(allocationId)}/release`, {
        method: "POST",
        headers: commandHeaders(session.accessToken),
        body: "{}",
      });
    },
    subscribe(onEvent, onConnection, onOperationalEvent) {
      let socket: Socket | null = null;
      let closed = false;
      const handleCreated = (payload: unknown) => {
        if (!closed) onEvent({ type: "sos.created", payload });
      };
      const handleUpdated = (payload: unknown) => {
        if (!closed) onEvent({ type: "sos.updated", payload });
      };
      const handleConnect = () => onConnection("connected");
      const handleDisconnect = () => onConnection("disconnected");
      const handleConnectError = () => onConnection("error");
      const operationalHandlers = new Map<OperationalEventName, (payload: unknown) => void>();
      const handleOperational = (eventName: OperationalEventName) => (payload: unknown) => {
        if (!closed) {
          onOperationalEvent?.({
            ...(typeof payload === "object" && payload !== null ? payload : {}),
            eventName,
          } as OperationalEvent);
        }
      };

      onConnection("connecting");
      socket = io(baseUrl, { transports: ["websocket"], autoConnect: true });
      socket.on("sos.created", handleCreated);
      socket.on("sos.updated", handleUpdated);
      socket.on("connect", handleConnect);
      socket.on("disconnect", handleDisconnect);
      socket.on("connect_error", handleConnectError);
      for (const eventName of OPERATIONAL_EVENT_NAMES) {
        const handler = handleOperational(eventName);
        operationalHandlers.set(eventName, handler);
        socket.on(eventName, handler);
      }

      return () => {
        closed = true;
        socket?.off("sos.created", handleCreated);
        socket?.off("sos.updated", handleUpdated);
        socket?.off("connect", handleConnect);
        socket?.off("disconnect", handleDisconnect);
        socket?.off("connect_error", handleConnectError);
        for (const [eventName, handler] of operationalHandlers) {
          socket?.off(eventName, handler);
        }
        socket?.disconnect();
        socket = null;
      };
    },
  };
}
