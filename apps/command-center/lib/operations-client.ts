import { io, type Socket } from "socket.io-client";

import type { OperationsEvent } from "./operations-state";
import type { OperationsSnapshot } from "./operations-types";
import type {
  AdminAuditEntry,
  AdminDeleteResult,
  AdminReferenceData,
  AdminResponderRecord,
  AssignAdminCapabilityInput,
  CreateAdminHoldingInput,
  CreateAdminResponderInput,
  InventoryMovementRecord,
  UpdateAdminResponderInput,
  AdminResourceRecord,
  AdminStaffUser,
  AdminTeamRecord,
  AdminVehicleRecord,
  CreateAdminResourceInput,
  CreateAdminStaffInput,
  CreateAdminTeamInput,
  CreateAdminVehicleInput,
  ExternalFloodEvidence,
  ExternalFloodFacts,
  ExternalGdacsEvidence,
  ExternalGdacsFacts,
  ExternalSeismicEvidence,
  ExternalSeismicFacts,
  ExternalSyntheticSensorEvidence,
  ExternalSyntheticSensorFacts,
  ExternalWeatherEvidence,
  ExternalWeatherFacts,
  GdacsAlertSummary,
  IntelligenceAiAssessmentEnvelope,
  IntelligenceAiKnowledgeCitationRef,
  IntelligenceAssessmentRecord,
  IntelligenceCorroborationDetail,
  IntelligenceEligibleResourceCandidate,
  IntelligenceEvidenceItem,
  IntelligenceEvidenceQuality,
  IntelligenceExternalEvidence,
  IntelligenceRagCitation,
  IntelligenceRuleResult,
  IntelligenceSpatialContext,
  IntelligenceStructuredAiAssessment,
  IntelligenceSubtypeConfidence,
  IntelligenceVerification,
  IntelligenceWorkItem,
  OperationalBarangayResolution,
  OperationalDispatchDetail,
  OperationalIncidentDetail,
  OperationalNearbyHospital,
  OperationalNearbyIncident,
  OperationalNearbyReport,
  OperationalSuitableEvacuationCenter,
  OperationalSuitableTeam,
  OperatorSession,
  OperationalSnapshot,
  ReportIntelligenceResponse,
  ResetAdminStaffPasswordResponse,
  ResourceReceiveIssueInput,
  ResourceTransferInput,
  RunDirectIntelligenceResponse,
  SeismicEventSummary,
  SyntheticSensorReading,
  UpdateAdminResourceInput,
  UpdateAdminStaffInput,
  UpdateAdminStaffResult,
  UpdateAdminTeamInput,
  UpdateAdminVehicleInput,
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
  "intelligence.updated",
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

export type AdminDeletableKind = "team" | "vehicle" | "resource" | "responder" | "holding";

const ADMIN_DELETE_PATHS: Record<AdminDeletableKind, string> = {
  team: "teams",
  vehicle: "vehicles",
  resource: "resources",
  responder: "responders",
  holding: "inventory-holdings",
};

export type OperationsClient = {
  baseUrl: string;
  session(): OperatorSession | null;
  login(username: string, password: string): Promise<OperatorSession>;
  fetchMe(): Promise<{ user: OperatorSession["user"] }>;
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
  reserveForDispatch(dispatchId: number, inventoryId: number, quantity: number): Promise<unknown>;
  loadDispatchSupply(dispatchId: number, resourceCode: string, quantity: number): Promise<unknown>;
  issueReserved(dispatchId: number, allocationId: number, quantity: number): Promise<unknown>;
  releaseReserved(dispatchId: number, allocationId: number): Promise<unknown>;
  fetchReportIntelligence(sosReportId: number | string): Promise<ReportIntelligenceResponse>;
  retryReportIntelligence(sosReportId: number | string): Promise<IntelligenceWorkItem>;
  runReportIntelligenceOnce(sosReportId: number | string, force?: boolean): Promise<RunDirectIntelligenceResponse>;
  fetchAdminStaff(query?: { search?: string; role?: string; status?: string }): Promise<AdminStaffUser[]>;
  fetchAdminStaffMember(userId: number): Promise<AdminStaffUser>;
  createAdminStaff(input: CreateAdminStaffInput): Promise<AdminStaffUser>;
  updateAdminStaff(userId: number, input: UpdateAdminStaffInput): Promise<UpdateAdminStaffResult>;
  resetAdminStaffPassword(userId: number, password: string): Promise<ResetAdminStaffPasswordResponse>;
  fetchAdminAudit(query?: { entityType?: string; actionType?: string; limit?: number }): Promise<AdminAuditEntry[]>;
  createAdminTeam(input: CreateAdminTeamInput): Promise<AdminTeamRecord>;
  updateAdminTeam(teamId: number, input: UpdateAdminTeamInput): Promise<AdminTeamRecord>;
  createAdminVehicle(input: CreateAdminVehicleInput): Promise<AdminVehicleRecord>;
  updateAdminVehicle(vehicleId: number, input: UpdateAdminVehicleInput): Promise<AdminVehicleRecord>;
  fetchAdminResources(): Promise<AdminResourceRecord[]>;
  createAdminResource(input: CreateAdminResourceInput): Promise<AdminResourceRecord>;
  updateAdminResource(resourceId: number, input: UpdateAdminResourceInput): Promise<AdminResourceRecord>;
  fetchAdminReference(): Promise<AdminReferenceData>;
  fetchBackupSnapshot(): Promise<unknown>;
  fetchAdminResponders(): Promise<AdminResponderRecord[]>;
  createAdminResponder(input: CreateAdminResponderInput): Promise<AdminResponderRecord>;
  updateAdminResponder(responderId: number, input: UpdateAdminResponderInput): Promise<AdminResponderRecord>;
  assignAdminCapability(responderId: number, capabilityCode: string, input: AssignAdminCapabilityInput): Promise<AdminResponderRecord>;
  removeAdminCapability(responderId: number, capabilityCode: string): Promise<AdminResponderRecord>;
  createAdminHolding(input: CreateAdminHoldingInput): Promise<{ inventoryId: number }>;
  deleteAdminRecord(kind: AdminDeletableKind, id: number): Promise<AdminDeleteResult>;
  fetchInventoryMovements(inventoryId: number): Promise<InventoryMovementRecord[]>;
  receiveResourceStock(input: ResourceReceiveIssueInput): Promise<unknown>;
  issueResourceStock(input: ResourceReceiveIssueInput): Promise<unknown>;
  transferResourceStock(input: ResourceTransferInput): Promise<unknown>;
  subscribe(
    onEvent: (event: OperationsEvent) => void,
    onConnection: (state: OperationsConnectionState) => void,
    onOperationalEvent?: (event: OperationalEvent) => void,
  ): () => void;
};

const SESSION_KEY = "resqcity.command-center.operator-session";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * The build points at a loopback API. When the dashboard is opened from a public host
 * (the demo tunnel), that address would be the visitor's own machine, so the API and
 * realtime socket are reached through the dashboard's own origin instead.
 */
export function resolveApiBaseUrl(configured: string | undefined, pageHostname?: string, pageOrigin?: string): string {
  const base = (configured?.trim() || "http://localhost:3000").replace(/\/+$/, "");
  if (!pageHostname || !pageOrigin || LOOPBACK_HOSTS.has(pageHostname)) return base;
  try {
    return LOOPBACK_HOSTS.has(new URL(base).hostname) ? pageOrigin : base;
  } catch {
    return base;
  }
}

function getApiBaseUrl(): string {
  const page = typeof window === "undefined" ? undefined : window.location;
  return resolveApiBaseUrl(process.env.NEXT_PUBLIC_API_URL, page?.hostname, page?.origin);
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

function sanitizeServerMessage(body: unknown): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { message, error } = body as { message?: unknown; error?: unknown };
  const candidate = message ?? (isRecord(error) ? error.message : error);
  const raw = Array.isArray(candidate)
    ? candidate.filter((item): item is string => typeof item === "string").join("; ")
    : typeof candidate === "string"
      ? candidate.trim()
      : "";
  if (!raw || /\b(ORA-|SELECT\s+|INSERT\s+|UPDATE\s+|DELETE\s+|ECONNREFUSED)\b/i.test(raw)) {
    return null;
  }
  return raw;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asSafeBoolean(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === "string") {
    const normalized = value.trim().toUpperCase();
    return normalized === "TRUE" || normalized === "Y";
  }
  return false;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const entry of value) {
    const text = asNonEmptyString(entry);
    if (text) items.push(text);
  }
  return items;
}

function asEnumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | null {
  const str = asNonEmptyString(value);
  if (!str) return null;
  return (allowed as readonly string[]).includes(str) ? (str as T) : null;
}

export function normalizeWorkItem(raw: unknown): IntelligenceWorkItem {
  if (!isRecord(raw)) {
    throw new OperationsClientError("The intelligence work item payload was invalid.");
  }
  const statusCode = asNonEmptyString(raw.statusCode) ?? asNonEmptyString(raw.status) ?? "PENDING";
  return {
    workItemId: asFiniteNumber(raw.workItemId) ?? undefined,
    workKey: asNonEmptyString(raw.workKey),
    sosReportId: asFiniteNumber(raw.sosReportId) ?? undefined,
    statusCode,
    status: statusCode,
    attemptCount: asFiniteNumber(raw.attemptCount) ?? 0,
    maxAttempts: asFiniteNumber(raw.maxAttempts) ?? 3,
    leaseToken: asNonEmptyString(raw.leaseToken),
    leaseOwner: asNonEmptyString(raw.leaseOwner),
    leaseExpiresAt: asNonEmptyString(raw.leaseExpiresAt),
    nextRetryAt: asNonEmptyString(raw.nextRetryAt),
    lastError: asNonEmptyString(raw.lastError),
    correlationId: asNonEmptyString(raw.correlationId),
    completedAt: asNonEmptyString(raw.completedAt),
    createdAt: asNonEmptyString(raw.createdAt),
    updatedAt: asNonEmptyString(raw.updatedAt),
    executionMode: asNonEmptyString(raw.executionMode),
  };
}

function normalizeVerification(
  raw: unknown,
  fallbackRuleVersion: string,
): IntelligenceVerification | null {
  if (!isRecord(raw)) return null;
  const priorityIndicator = asNonEmptyString(raw.priorityIndicator) ?? "MEDIUM";
  const ruleResults: IntelligenceRuleResult[] = Array.isArray(raw.ruleResults)
    ? raw.ruleResults
        .filter(isRecord)
        .map((rule) => {
          const ruleId =
            asNonEmptyString(rule.ruleId) ??
            asNonEmptyString(rule.ruleCode) ??
            "RULE";
          const label =
            asNonEmptyString(rule.label) ??
            asNonEmptyString(rule.ruleCode) ??
            ruleId;
          const outcome = asNonEmptyString(rule.outcome) ?? "INDETERMINATE";
          const detail =
            asNonEmptyString(rule.detail) ??
            asNonEmptyString(rule.explanation) ??
            "";
          return { ruleId, label, outcome, detail };
        })
    : [];

  let corroborationDetail: IntelligenceCorroborationDetail | null = null;
  if (isRecord(raw.corroborationDetail)) {
    corroborationDetail = {
      compatibleNearbyReports:
        asFiniteNumber(raw.corroborationDetail.compatibleNearbyReports) ?? 0,
      ignoredUnrelatedReports:
        asFiniteNumber(raw.corroborationDetail.ignoredUnrelatedReports) ?? 0,
      deduplicatedReports:
        asFiniteNumber(raw.corroborationDetail.deduplicatedReports) ?? 0,
      independenceNote:
        asNonEmptyString(raw.corroborationDetail.independenceNote) ?? "",
    };
  }

  return {
    ruleVersion: asNonEmptyString(raw.ruleVersion) ?? fallbackRuleVersion,
    assessedAt: asNonEmptyString(raw.assessedAt),
    verificationState: asNonEmptyString(raw.verificationState) ?? "NEEDS_REVIEW",
    priorityIndicator,
    urgencyLevel: asNonEmptyString(raw.urgencyLevel) ?? priorityIndicator,
    credibilityLevel: asNonEmptyString(raw.credibilityLevel) ?? "INDETERMINATE",
    abuseRiskLevel: asNonEmptyString(raw.abuseRiskLevel) ?? "LOW",
    evidenceQuality: asEnumValue<IntelligenceEvidenceQuality>(raw.evidenceQuality, [
      "STRONG",
      "MODERATE",
      "LIMITED",
      "INSUFFICIENT",
    ]),
    inferredHazardSubtype: asNonEmptyString(raw.inferredHazardSubtype),
    subtypeConfidence: asEnumValue<IntelligenceSubtypeConfidence>(
      raw.subtypeConfidence,
      ["EXPLICIT", "INFERRED", "UNCERTAIN"],
    ),
    corroborationDetail,
    ruleResults,
    supportingReasons: asStringArray(raw.supportingReasons),
    missingEvidence: asStringArray(raw.missingEvidence),
    limitations: asStringArray(raw.limitations),
    autoVerified: false,
  };
}

function normalizeWeatherFacts(raw: Record<string, unknown>): ExternalWeatherFacts {
  return {
    temperatureC: asFiniteNumber(raw.temperatureC),
    precipitationMm: asFiniteNumber(raw.precipitationMm),
    rainMm: asFiniteNumber(raw.rainMm),
    weatherCode: asFiniteNumber(raw.weatherCode),
    weatherDescription:
      asNonEmptyString(raw.weatherDescription) ?? asNonEmptyString(raw.condition),
    windSpeedKmh: asFiniteNumber(raw.windSpeedKmh),
    windGustsKmh: asFiniteNumber(raw.windGustsKmh),
    past1hPrecipitationMm: asFiniteNumber(raw.past1hPrecipitationMm),
    past3hPrecipitationMm: asFiniteNumber(raw.past3hPrecipitationMm),
    past6hPrecipitationMm: asFiniteNumber(raw.past6hPrecipitationMm),
    past24hPrecipitationMm: asFiniteNumber(raw.past24hPrecipitationMm),
    forecast3hPrecipitationMm: asFiniteNumber(raw.forecast3hPrecipitationMm),
    forecast6hPrecipitationMm: asFiniteNumber(raw.forecast6hPrecipitationMm),
    forecast24hPrecipitationMm: asFiniteNumber(raw.forecast24hPrecipitationMm),
    maxForecastWindKmh: asFiniteNumber(raw.maxForecastWindKmh),
    maxForecastGustKmh: asFiniteNumber(raw.maxForecastGustKmh),
  };
}

function normalizeWeatherEvidence(raw: unknown): ExternalWeatherEvidence | null {
  if (!isRecord(raw)) return null;
  const isStructured =
    "status" in raw || "normalizedFacts" in raw || "provider" in raw;
  if (!isStructured) {
    return {
      status: "AVAILABLE",
      provider: "Open-Meteo",
      sourceClass: "WEATHER_MODEL",
      synthetic: false,
      cached: false,
      sourceUrl: null,
      observationTime: null,
      retrievalTime: null,
      freshness: "UNKNOWN",
      normalizedFacts: normalizeWeatherFacts(raw),
      limitations: [],
    };
  }
  return {
    status:
      asNonEmptyString(raw.status) === "AVAILABLE" ? "AVAILABLE" : "UNAVAILABLE",
    provider: asNonEmptyString(raw.provider) ?? "Open-Meteo",
    sourceClass: asNonEmptyString(raw.sourceClass) ?? "WEATHER_MODEL",
    synthetic: asSafeBoolean(raw.synthetic),
    cached: typeof raw.cached === "boolean" ? raw.cached : undefined,
    sourceUrl: asNonEmptyString(raw.sourceUrl),
    observationTime: asNonEmptyString(raw.observationTime),
    retrievalTime: asNonEmptyString(raw.retrievalTime),
    freshness: asNonEmptyString(raw.freshness) ?? "UNKNOWN",
    normalizedFacts: isRecord(raw.normalizedFacts)
      ? normalizeWeatherFacts(raw.normalizedFacts)
      : null,
    limitations: asStringArray(raw.limitations),
  };
}

function normalizeFloodEvidence(raw: unknown): ExternalFloodEvidence | null {
  if (!isRecord(raw)) return null;
  let normalizedFacts: ExternalFloodFacts | null = null;
  if (isRecord(raw.normalizedFacts)) {
    const f = raw.normalizedFacts;
    normalizedFacts = {
      latestDischargeM3s: asFiniteNumber(f.latestDischargeM3s),
      previousDischargeM3s: asFiniteNumber(f.previousDischargeM3s),
      forecastPeakDischargeM3s: asFiniteNumber(f.forecastPeakDischargeM3s),
      ensembleMeanM3s: asFiniteNumber(f.ensembleMeanM3s),
      ensembleMaxM3s: asFiniteNumber(f.ensembleMaxM3s),
      ensembleMinM3s: asFiniteNumber(f.ensembleMinM3s),
      trend: asNonEmptyString(f.trend) ?? "INSUFFICIENT_DATA",
      units: asNonEmptyString(f.units) ?? "m³/s",
      modelResolution: asNonEmptyString(f.modelResolution) ?? "GloFAS",
      latestDate: asNonEmptyString(f.latestDate),
      forecastPeakDate: asNonEmptyString(f.forecastPeakDate),
    };
  }
  return {
    status:
      asNonEmptyString(raw.status) === "AVAILABLE" ? "AVAILABLE" : "UNAVAILABLE",
    provider: asNonEmptyString(raw.provider) ?? "Open-Meteo Flood / GloFAS",
    sourceClass: asNonEmptyString(raw.sourceClass) ?? "WEATHER_MODEL",
    synthetic: asSafeBoolean(raw.synthetic),
    sourceUrl: asNonEmptyString(raw.sourceUrl),
    observationTime: asNonEmptyString(raw.observationTime),
    retrievalTime: asNonEmptyString(raw.retrievalTime),
    freshness: asNonEmptyString(raw.freshness) ?? "UNKNOWN",
    normalizedFacts,
    limitations: asStringArray(raw.limitations),
  };
}

function normalizeGdacsEvidence(raw: unknown): ExternalGdacsEvidence | null {
  if (!isRecord(raw)) return null;
  let normalizedFacts: ExternalGdacsFacts | null = null;
  if (isRecord(raw.normalizedFacts)) {
    const alerts: GdacsAlertSummary[] = Array.isArray(raw.normalizedFacts.alerts)
      ? raw.normalizedFacts.alerts
          .filter(isRecord)
          .map((alert) => ({
            eventId: asNonEmptyString(alert.eventId) ?? "",
            eventType: asNonEmptyString(alert.eventType) ?? "",
            eventName: asNonEmptyString(alert.eventName) ?? "GDACS Alert",
            alertLevel: asNonEmptyString(alert.alertLevel) ?? "Unknown",
            fromDate: asNonEmptyString(alert.fromDate),
            toDate: asNonEmptyString(alert.toDate),
            dateModified: asNonEmptyString(alert.dateModified),
            country: asNonEmptyString(alert.country),
            distanceKm: asFiniteNumber(alert.distanceKm),
            severityText: asNonEmptyString(alert.severityText),
            reportUrl: asNonEmptyString(alert.reportUrl),
          }))
      : [];
    normalizedFacts = {
      alertCount: asFiniteNumber(raw.normalizedFacts.alertCount) ?? alerts.length,
      alerts,
    };
  }
  return {
    status:
      asNonEmptyString(raw.status) === "AVAILABLE" ? "AVAILABLE" : "UNAVAILABLE",
    matchStatus: asNonEmptyString(raw.matchStatus) ?? "UNAVAILABLE",
    provider: asNonEmptyString(raw.provider) ?? "GDACS",
    sourceClass: asNonEmptyString(raw.sourceClass) ?? "INTERNATIONAL_AUTH",
    synthetic: asSafeBoolean(raw.synthetic),
    sourceUrl: asNonEmptyString(raw.sourceUrl),
    observationTime: asNonEmptyString(raw.observationTime),
    retrievalTime: asNonEmptyString(raw.retrievalTime),
    freshness: asNonEmptyString(raw.freshness) ?? "UNKNOWN",
    normalizedFacts,
    limitations: asStringArray(raw.limitations),
  };
}

function normalizeSeismicEvidence(raw: unknown): ExternalSeismicEvidence | null {
  if (!isRecord(raw)) return null;
  const isStructured =
    "status" in raw || "normalizedFacts" in raw || "provider" in raw;
  if (!isStructured) {
    const legacyMax = asFiniteNumber(raw.maxMagnitudeNearby);
    return {
      status: "AVAILABLE",
      provider: "USGS Earthquake Hazards Program",
      sourceClass: "INTERNATIONAL_AUTH",
      synthetic: false,
      sourceUrl: null,
      observationTime: null,
      retrievalTime: null,
      freshness: "RECENT_7D",
      normalizedFacts: {
        eventCount: legacyMax !== null ? 1 : 0,
        maxMagnitude: legacyMax,
        events: [],
      },
      limitations: [],
    };
  }

  let normalizedFacts: ExternalSeismicFacts | null = null;
  if (isRecord(raw.normalizedFacts)) {
    const events: SeismicEventSummary[] = Array.isArray(raw.normalizedFacts.events)
      ? raw.normalizedFacts.events
          .filter(isRecord)
          .map((event) => ({
            eventId: asNonEmptyString(event.eventId) ?? "",
            magnitude: asFiniteNumber(event.magnitude) ?? 0,
            place: asNonEmptyString(event.place) ?? "Nearby region",
            time: asNonEmptyString(event.time) ?? "",
            distanceKm: asFiniteNumber(event.distanceKm),
            depthKm: asFiniteNumber(event.depthKm),
            hoursBeforeReport: asFiniteNumber(event.hoursBeforeReport),
            correlationTier:
              asNonEmptyString(event.correlationTier) ?? "BACKGROUND_HISTORY",
          }))
      : [];
    normalizedFacts = {
      eventCount: asFiniteNumber(raw.normalizedFacts.eventCount) ?? events.length,
      maxMagnitude: asFiniteNumber(raw.normalizedFacts.maxMagnitude),
      events,
    };
  }

  return {
    status:
      asNonEmptyString(raw.status) === "AVAILABLE" ? "AVAILABLE" : "UNAVAILABLE",
    provider: asNonEmptyString(raw.provider) ?? "USGS Earthquake Hazards Program",
    sourceClass: asNonEmptyString(raw.sourceClass) ?? "INTERNATIONAL_AUTH",
    synthetic: asSafeBoolean(raw.synthetic),
    sourceUrl: asNonEmptyString(raw.sourceUrl),
    observationTime: asNonEmptyString(raw.observationTime),
    retrievalTime: asNonEmptyString(raw.retrievalTime),
    freshness: asNonEmptyString(raw.freshness) ?? "UNKNOWN",
    normalizedFacts,
    limitations: asStringArray(raw.limitations),
  };
}

function normalizeSyntheticSensors(
  raw: unknown,
): ExternalSyntheticSensorEvidence | null {
  if (!isRecord(raw)) return null;
  let normalizedFacts: ExternalSyntheticSensorFacts | null = null;
  if (isRecord(raw.normalizedFacts)) {
    const readings: SyntheticSensorReading[] = Array.isArray(
      raw.normalizedFacts.readings,
    )
      ? raw.normalizedFacts.readings
          .filter(isRecord)
          .map((reading) => ({
            sensorId: asNonEmptyString(reading.sensorId) ?? "SYN-SENSOR",
            locationLabel:
              asNonEmptyString(reading.locationLabel) ?? "Simulated QC Station",
            barangayName: asNonEmptyString(reading.barangayName) ?? "",
            latitude: asFiniteNumber(reading.latitude),
            longitude: asFiniteNumber(reading.longitude),
            distanceKm: asFiniteNumber(reading.distanceKm),
            observationTime: asNonEmptyString(reading.observationTime),
            waterLevelMeters: asFiniteNumber(reading.waterLevelMeters) ?? 0,
            rainGaugeMmHr: asFiniteNumber(reading.rainGaugeMmHr),
            unit: asNonEmptyString(reading.unit) ?? "m",
            sensorStatus: asNonEmptyString(reading.sensorStatus) ?? "ONLINE",
            illustrativeThresholdMeters:
              asFiniteNumber(reading.illustrativeThresholdMeters) ?? 0,
            illustrativeThresholdLabel:
              asNonEmptyString(reading.illustrativeThresholdLabel) ??
              "Illustrative academic threshold",
            sourceClass: asNonEmptyString(reading.sourceClass) ?? "LOCAL_SENSOR",
            synthetic: true,
          }))
      : [];
    normalizedFacts = {
      readingCount:
        asFiniteNumber(raw.normalizedFacts.readingCount) ?? readings.length,
      readings,
    };
  }
  return {
    status:
      asNonEmptyString(raw.status) === "AVAILABLE" ? "AVAILABLE" : "UNAVAILABLE",
    enabled: asSafeBoolean(raw.enabled),
    provider:
      asNonEmptyString(raw.provider) ??
      "SANGGA Academic Simulated QC Sensor Feed",
    sourceClass: asNonEmptyString(raw.sourceClass) ?? "LOCAL_SENSOR",
    synthetic: true,
    sourceUrl: asNonEmptyString(raw.sourceUrl),
    observationTime: asNonEmptyString(raw.observationTime),
    retrievalTime: asNonEmptyString(raw.retrievalTime),
    freshness: asNonEmptyString(raw.freshness) ?? "SYNTHETIC_FIXTURE",
    normalizedFacts,
    limitations: asStringArray(raw.limitations),
  };
}

function normalizeExternalEvidence(
  raw: unknown,
): IntelligenceExternalEvidence | null {
  if (!isRecord(raw)) return null;
  const evidenceItems: IntelligenceEvidenceItem[] = Array.isArray(raw.evidenceItems)
    ? raw.evidenceItems
        .filter(isRecord)
        .map((item) => ({
          evidenceId: asNonEmptyString(item.evidenceId) ?? "",
          provider: asNonEmptyString(item.provider) ?? "",
          sourceClass: asNonEmptyString(item.sourceClass) ?? "",
          sourceUrl: asNonEmptyString(item.sourceUrl),
          hazardType: asNonEmptyString(item.hazardType) ?? "",
          observationTime: asNonEmptyString(item.observationTime),
          retrievalTime: asNonEmptyString(item.retrievalTime),
          freshness: asNonEmptyString(item.freshness) ?? "UNKNOWN",
          relevanceToSos: asNonEmptyString(item.relevanceToSos) ?? "UNAVAILABLE",
          availabilityStatus:
            asNonEmptyString(item.availabilityStatus) ?? "UNAVAILABLE",
          limitations: asStringArray(item.limitations),
          synthetic: asSafeBoolean(item.synthetic),
        }))
    : [];

  return {
    status: asNonEmptyString(raw.status) ?? "UNAVAILABLE",
    sosReportId: asFiniteNumber(raw.sosReportId),
    retrievalTime: asNonEmptyString(raw.retrievalTime),
    weather: normalizeWeatherEvidence(raw.weather),
    flood: normalizeFloodEvidence(raw.flood),
    gdacs: normalizeGdacsEvidence(raw.gdacs),
    seismic: normalizeSeismicEvidence(raw.seismic),
    syntheticSensors: normalizeSyntheticSensors(raw.syntheticSensors),
    evidenceItems,
    limitations: asStringArray(raw.limitations),
  };
}

function normalizeSpatialContext(
  raw: unknown,
): IntelligenceSpatialContext | null {
  if (!isRecord(raw)) return null;
  let barangayResolution: OperationalBarangayResolution | null = null;
  if (isRecord(raw.barangayResolution)) {
    const b = raw.barangayResolution;
    const matchStatus =
      asEnumValue<OperationalBarangayResolution["matchStatus"]>(b.matchStatus, [
        "MATCH",
        "NO_MATCH",
        "NO_BOUNDARY_DATA",
      ]) ?? (asNonEmptyString(b.barangayDisplayName) ? "MATCH" : "NO_BOUNDARY_DATA");
    barangayResolution = {
      matchStatus,
      barangayId: asFiniteNumber(b.barangayId),
      barangayDisplayName: asNonEmptyString(b.barangayDisplayName),
      districtNo: asFiniteNumber(b.districtNo),
    };
  }

  const nearbyReports: OperationalNearbyReport[] = Array.isArray(raw.nearbyReports)
    ? raw.nearbyReports
        .filter(isRecord)
        .map((r) => ({
          sosReportId: asFiniteNumber(r.sosReportId) ?? 0,
          sosReference: asNonEmptyString(r.sosReference) ?? "",
          emergencyType: asNonEmptyString(r.emergencyType) ?? "OTHER",
          statusCode: asNonEmptyString(r.statusCode) ?? "RECEIVED",
          reportedAt: asNonEmptyString(r.reportedAt),
          distanceMeters: asFiniteNumber(r.distanceMeters) ?? 0,
        }))
        .filter((r) => r.sosReportId > 0)
    : [];

  const nearbyIncidents: OperationalNearbyIncident[] = Array.isArray(
    raw.nearbyIncidents,
  )
    ? raw.nearbyIncidents
        .filter(isRecord)
        .map((inc) => ({
          incidentId: asFiniteNumber(inc.incidentId) ?? 0,
          incidentReference: asNonEmptyString(inc.incidentReference) ?? "",
          statusCode: asNonEmptyString(inc.statusCode) ?? "OPEN",
          priorityCode: asNonEmptyString(inc.priorityCode) ?? "MEDIUM",
          linkedReportCount: asFiniteNumber(inc.linkedReportCount) ?? 0,
          distanceMeters: asFiniteNumber(inc.distanceMeters) ?? 0,
        }))
        .filter((inc) => inc.incidentId > 0)
    : [];

  const suitableTeams: OperationalSuitableTeam[] = Array.isArray(raw.suitableTeams)
    ? raw.suitableTeams
        .filter(isRecord)
        .map((team) => ({
          teamId: asFiniteNumber(team.teamId) ?? 0,
          teamCode: asNonEmptyString(team.teamCode) ?? "",
          teamName: asNonEmptyString(team.teamName) ?? "Response Team",
          statusCode: asNonEmptyString(team.statusCode) ?? "ACTIVE",
          distanceMeters: asFiniteNumber(team.distanceMeters) ?? 0,
          availableResponderCount:
            asFiniteNumber(team.availableResponderCount) ?? 0,
          capabilityCode: asNonEmptyString(team.capabilityCode),
        }))
        .filter((team) => team.teamId > 0)
    : [];

  const nearbyHospitals: OperationalNearbyHospital[] = Array.isArray(
    raw.nearbyHospitals,
  )
    ? raw.nearbyHospitals
        .filter(isRecord)
        .map((hospital) => ({
          hospitalId: asFiniteNumber(hospital.hospitalId) ?? 0,
          hospitalCode: asNonEmptyString(hospital.hospitalCode) ?? "",
          hospitalName: asNonEmptyString(hospital.hospitalName) ?? "Hospital",
          ownershipCode: asNonEmptyString(hospital.ownershipCode) ?? "PUBLIC",
          addressText: asNonEmptyString(hospital.addressText) ?? "",
          barangayDisplayName: asNonEmptyString(hospital.barangayDisplayName),
          distanceMeters: asFiniteNumber(hospital.distanceMeters) ?? 0,
        }))
        .filter((hospital) => hospital.hospitalId > 0)
    : [];

  const suitableEvacuationCenters: OperationalSuitableEvacuationCenter[] =
    Array.isArray(raw.suitableEvacuationCenters)
      ? raw.suitableEvacuationCenters
          .filter(isRecord)
          .map((center) => ({
            evacuationCenterId: asFiniteNumber(center.evacuationCenterId) ?? 0,
            centerCode: asNonEmptyString(center.centerCode) ?? "",
            centerName:
              asNonEmptyString(center.centerName) ?? "Evacuation Center",
            statusCode: asNonEmptyString(center.statusCode) ?? "OPEN",
            capacity: asFiniteNumber(center.capacity) ?? 0,
            occupiedCapacity: asFiniteNumber(center.occupiedCapacity) ?? 0,
            availableCapacity: asFiniteNumber(center.availableCapacity) ?? 0,
            addressText: asNonEmptyString(center.addressText) ?? "",
            barangayDisplayName: asNonEmptyString(center.barangayDisplayName),
            operationalValuesSynthetic: asSafeBoolean(
              center.operationalValuesSynthetic,
            ),
            distanceMeters: asFiniteNumber(center.distanceMeters) ?? 0,
          }))
          .filter((center) => center.evacuationCenterId > 0)
      : [];

  return {
    queryMode: asNonEmptyString(raw.queryMode),
    barangayResolution,
    nearbyReportCount:
      asFiniteNumber(raw.nearbyReportCount) ?? nearbyReports.length,
    nearbyReports,
    nearbyIncidents,
    suitableTeams,
    teamCapabilityFilter: asNonEmptyString(raw.teamCapabilityFilter),
    teamFilterFallbackUsed: asSafeBoolean(raw.teamFilterFallbackUsed),
    nearbyHospitals,
    suitableEvacuationCenters,
    limitations: asStringArray(raw.limitations),
  };
}

function normalizeRagCitations(raw: unknown): IntelligenceRagCitation[] {
  if (!Array.isArray(raw)) return [];
  const citations: IntelligenceRagCitation[] = [];
  for (let idx = 0; idx < raw.length; idx += 1) {
    const entry = raw[idx];
    if (!isRecord(entry)) continue;
    const title =
      asNonEmptyString(entry.title) ??
      asNonEmptyString(entry.documentTitle) ??
      "SOP Reference";
    const chunkText =
      asNonEmptyString(entry.chunkText) ?? asNonEmptyString(entry.excerpt) ?? "";
    const sourceName =
      asNonEmptyString(entry.sourceName) ??
      asNonEmptyString(entry.sourceRef) ??
      "QC DRRMO Corpus";
    const chunkIdRaw = entry.chunkId;
    const chunkId =
      typeof chunkIdRaw === "number" || typeof chunkIdRaw === "string"
        ? chunkIdRaw
        : idx + 1;
    const chunkKey =
      asNonEmptyString(entry.chunkKey) ??
      (chunkIdRaw !== undefined && chunkIdRaw !== null
        ? String(chunkIdRaw)
        : `chunk-${idx + 1}`);
    const matchQuality = asEnumValue<"STRONG" | "MODERATE" | "WEAK">(
      entry.matchQuality,
      ["STRONG", "MODERATE", "WEAK"],
    );
    const isAcademicAdaptation =
      typeof entry.isAcademicAdaptation === "boolean"
        ? entry.isAcademicAdaptation
        : /academic adaptation/i.test(sourceName);

    citations.push({
      chunkId,
      chunkKey,
      chunkIndex: asFiniteNumber(entry.chunkIndex) ?? idx,
      chunkText,
      documentId: asFiniteNumber(entry.documentId),
      documentKey: asNonEmptyString(entry.documentKey),
      title,
      categoryCode: asNonEmptyString(entry.categoryCode),
      sourceName,
      sourceUrl: asNonEmptyString(entry.sourceUrl),
      versionTag: asNonEmptyString(entry.versionTag),
      distance: asFiniteNumber(entry.distance),
      similarityScore:
        asFiniteNumber(entry.similarityScore) ?? asFiniteNumber(entry.score),
      embeddingModel: asNonEmptyString(entry.embeddingModel),
      embeddingDimensions: asFiniteNumber(entry.embeddingDimensions),
      matchQuality,
      isAcademicAdaptation,
      sectionTitle: asNonEmptyString(entry.sectionTitle),
    });
  }
  return citations;
}

function normalizeAiAssessment(
  raw: unknown,
): IntelligenceAiAssessmentEnvelope | null {
  if (!isRecord(raw)) return null;
  let assessment: IntelligenceStructuredAiAssessment | null = null;
  if (isRecord(raw.assessment)) {
    const p = raw.assessment;
    const eligibleResourceCandidates: IntelligenceEligibleResourceCandidate[] =
      Array.isArray(p.eligibleResourceCandidates)
        ? p.eligibleResourceCandidates
            .filter(isRecord)
            .map((cand) => ({
              resourceKind:
                asNonEmptyString(cand.resourceKind) ??
                asNonEmptyString(cand.candidateType) ??
                "TEAM",
              candidateId:
                asFiniteNumber(cand.candidateId) ??
                asFiniteNumber(cand.id) ??
                0,
              label:
                asNonEmptyString(cand.label) ??
                asNonEmptyString(cand.name) ??
                "Candidate",
              rationale: asNonEmptyString(cand.rationale) ?? "",
            }))
            .filter((cand) => cand.candidateId > 0)
        : [];

    const knowledgeCitations: IntelligenceAiKnowledgeCitationRef[] =
      Array.isArray(p.knowledgeCitations)
        ? p.knowledgeCitations
            .map((ref): IntelligenceAiKnowledgeCitationRef | null => {
              if (typeof ref === "string") {
                const chunkKey = ref.trim();
                return chunkKey ? { chunkKey, relevanceNote: "" } : null;
              }
              if (isRecord(ref)) {
                const chunkKey = asNonEmptyString(ref.chunkKey);
                if (!chunkKey) return null;
                return {
                  chunkKey,
                  relevanceNote: asNonEmptyString(ref.relevanceNote) ?? "",
                };
              }
              return null;
            })
            .filter((ref): ref is IntelligenceAiKnowledgeCitationRef => ref !== null)
        : [];

    assessment = {
      incidentSummary: asNonEmptyString(p.incidentSummary) ?? "",
      suggestedPriority: asNonEmptyString(p.suggestedPriority) ?? "MEDIUM",
      supportingReasons: asStringArray(p.supportingReasons),
      relevantEvidence: asStringArray(p.relevantEvidence),
      uncertainty: asStringArray(p.uncertainty),
      recommendedConsiderations: asStringArray(p.recommendedConsiderations),
      eligibleResourceCandidates,
      knowledgeCitations,
      limitations: asStringArray(p.limitations),
    };
  }

  let usage: IntelligenceAiAssessmentEnvelope["usage"] = null;
  if (isRecord(raw.usage)) {
    usage = {
      promptTokens: asFiniteNumber(raw.usage.promptTokens),
      completionTokens: asFiniteNumber(raw.usage.completionTokens),
      totalTokens: asFiniteNumber(raw.usage.totalTokens),
    };
  }

  return {
    status: asNonEmptyString(raw.status) ?? "UNAVAILABLE",
    advisoryOnly: true,
    modelProvider: asNonEmptyString(raw.modelProvider),
    modelName: asNonEmptyString(raw.modelName),
    requestedModel: asNonEmptyString(raw.requestedModel),
    promptVersion: asNonEmptyString(raw.promptVersion),
    assessedAt: asNonEmptyString(raw.assessedAt),
    assessment,
    limitations: asStringArray(raw.limitations),
    usage,
    reason: asNonEmptyString(raw.reason),
  };
}

function normalizeAssessment(raw: unknown): IntelligenceAssessmentRecord | null {
  if (!isRecord(raw)) return null;
  const fallbackRuleVersion =
    asNonEmptyString(raw.ruleVersion) ??
    (isRecord(raw.verification) ? asNonEmptyString(raw.verification.ruleVersion) : null) ??
    "sangga-verify-v2.0.0";
  return {
    assessmentId: asFiniteNumber(raw.assessmentId) ?? undefined,
    workItemId: asFiniteNumber(raw.workItemId) ?? undefined,
    sosReportId: asFiniteNumber(raw.sosReportId) ?? undefined,
    assessmentStatus: asNonEmptyString(raw.assessmentStatus) ?? "UNAVAILABLE",
    ruleVersion: fallbackRuleVersion,
    verification: normalizeVerification(raw.verification, fallbackRuleVersion),
    externalEvidence: normalizeExternalEvidence(raw.externalEvidence),
    spatialContext: normalizeSpatialContext(raw.spatialContext),
    ragCitations: normalizeRagCitations(raw.ragCitations),
    aiAssessment: normalizeAiAssessment(raw.aiAssessment),
    limitations: asStringArray(raw.limitations),
    modelProvider: asNonEmptyString(raw.modelProvider),
    modelName: asNonEmptyString(raw.modelName),
    assessedAt: asNonEmptyString(raw.assessedAt),
    createdAt: asNonEmptyString(raw.createdAt),
    updatedAt: asNonEmptyString(raw.updatedAt),
  };
}

export function normalizeReportIntelligence(
  raw: unknown,
): ReportIntelligenceResponse {
  if (!isRecord(raw)) {
    throw new OperationsClientError("The intelligence response payload was invalid.");
  }
  const workItem = isRecord(raw.workItem) ? normalizeWorkItem(raw.workItem) : null;
  const assessment = normalizeAssessment(raw.assessment);
  const status =
    asNonEmptyString(raw.status) ??
    assessment?.assessmentStatus ??
    workItem?.statusCode ??
    "NOT_QUEUED";

  return {
    sosReportId: asFiniteNumber(raw.sosReportId) ?? 0,
    sosReference: asNonEmptyString(raw.sosReference) ?? "",
    sosStatus: asNonEmptyString(raw.sosStatus) ?? "RECEIVED",
    status,
    workItem,
    assessment,
  };
}

export function normalizeDirectIntelligence(
  raw: unknown,
): RunDirectIntelligenceResponse {
  if (!isRecord(raw)) {
    throw new OperationsClientError(
      "The direct intelligence response payload was invalid.",
    );
  }
  return {
    executionMode: asNonEmptyString(raw.executionMode) ?? "DIRECT_FALLBACK",
    deduplicated: asSafeBoolean(raw.deduplicated),
    alreadyProcessing: raw.alreadyProcessing ? true : undefined,
    workItem: isRecord(raw.workItem) ? normalizeWorkItem(raw.workItem) : null,
    assessment: normalizeAssessment(raw.assessment),
  };
}

export function createOperationsClient(): OperationsClient {
  const baseUrl = getApiBaseUrl();
  let currentSession = readSession();

  async function requestJson<T>(
    path: string,
    init: RequestInit = {},
    authenticated = true,
    options: { useServerErrorMessage?: boolean } = {},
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
      const serverMessage =
        options.useServerErrorMessage && response.status < 500
          ? sanitizeServerMessage(body)
          : null;
      const message =
        serverMessage ??
        (response.status === 401
          ? "Operator authentication is required."
          : response.status === 403
            ? "This operator role cannot perform that action."
            : response.status === 409 || response.status === 423
              ? "Oracle rejected the action because operational state changed. Refresh and review it."
              : response.status >= 500
                ? "The operations service is unavailable."
                : "The operations request was not accepted.");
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

  async function command<T>(
    path: string,
    body: unknown,
    method: "POST" | "PATCH" | "PUT" | "DELETE" = "POST",
    useServerErrorMessage = false,
  ): Promise<T> {
    const session = await requireSession();
    return requestJson<T>(
      path,
      {
        method,
        headers: commandHeaders(session.accessToken),
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      true,
      { useServerErrorMessage },
    );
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
    async fetchMe() {
      await requireSession();
      const response = await requestJson<{ user?: OperatorSession["user"] } | OperatorSession["user"]>(
        "/api/auth/me",
      );
      const user =
        response && typeof response === "object" && "user" in response && response.user
          ? response.user
          : (response as OperatorSession["user"]);
      if (!user || typeof user.username !== "string" || typeof user.role !== "string") {
        throw new OperationsClientError("The operator profile response was invalid.");
      }
      if (currentSession) {
        currentSession = {
          ...currentSession,
          user: {
            ...currentSession.user,
            ...user,
          },
        };
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentSession));
        }
      }
      return { user };
    },
    logout() {
      const token = currentSession?.accessToken;
      currentSession = null;
      if (typeof window !== "undefined") window.sessionStorage.removeItem(SESSION_KEY);
      if (token && typeof fetch === "function") {
        void fetch(`${baseUrl}/api/auth/logout`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        }).catch(() => undefined);
      }
    },
    async fetchSnapshot(signal) {
      await requireSession();
      return requestJson<OperationsSnapshot>("/api/operations/snapshot", { signal }, true);
    },
    async fetchOperationalSnapshot() {
      await requireSession();
      const [incidents, dispatches, teams, responders, vehicles, inventory] = await Promise.all([
        requestJson<OperationalSnapshot["incidents"]>("/api/incidents"),
        requestJson<OperationalSnapshot["dispatches"]>("/api/dispatches"),
        requestJson<OperationalSnapshot["teams"]>("/api/assets/teams"),
        requestJson<OperationalSnapshot["responders"]>("/api/assets/responders"),
        requestJson<OperationalSnapshot["vehicles"]>("/api/assets/vehicles"),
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
      return command<OperationalIncidentDetail>(`/api/incidents/${positiveId(incidentId)}/status`, input, "POST", true);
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
    async loadDispatchSupply(dispatchId, resourceCode, quantity) {
      return command<unknown>(`/api/dispatches/${positiveId(dispatchId)}/supplies`, { resourceCode, quantity }, "POST", true);
    },
    async reserveForDispatch(dispatchId, inventoryId, quantity) {
      return command<unknown>(`/api/dispatches/${positiveId(dispatchId)}/allocations`, { inventoryId, quantity }, "POST", true);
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
    async fetchReportIntelligence(sosReportId) {
      await requireSession();
      const raw = await requestJson<unknown>(
        `/api/intelligence/reports/${positiveId(sosReportId)}`,
        {},
        true,
        { useServerErrorMessage: true },
      );
      return normalizeReportIntelligence(raw);
    },
    async retryReportIntelligence(sosReportId) {
      const raw = await command<unknown>(
        `/api/intelligence/reports/${positiveId(sosReportId)}/retry`,
        {},
        "POST",
        true,
      );
      return normalizeWorkItem(raw);
    },
    async runReportIntelligenceOnce(sosReportId, force = false) {
      const raw = await command<unknown>(
        `/api/intelligence/reports/${positiveId(sosReportId)}/run-once`,
        { force },
        "POST",
        true,
      );
      return normalizeDirectIntelligence(raw);
    },
    async fetchAdminStaff(query = {}) {
      await requireSession();
      const qs = spatialQuery({
        search: query.search?.trim() || undefined,
        role: query.role?.trim() || undefined,
        status: query.status?.trim() || undefined,
      });
      return requestJson<AdminStaffUser[]>(
        qs ? `/api/admin/staff?${qs}` : "/api/admin/staff",
        {},
        true,
        { useServerErrorMessage: true },
      );
    },
    async fetchAdminStaffMember(userId) {
      await requireSession();
      return requestJson<AdminStaffUser>(
        `/api/admin/staff/${positiveId(userId)}`,
        {},
        true,
        { useServerErrorMessage: true },
      );
    },
    async createAdminStaff(input) {
      return command<AdminStaffUser>("/api/admin/staff", input, "POST", true);
    },
    async updateAdminStaff(userId, input) {
      const response = await command<AdminStaffUser | UpdateAdminStaffResult>(
        `/api/admin/staff/${positiveId(userId)}`,
        input,
        "PATCH",
        true,
      );
      if (response && typeof response === "object" && "staff" in response && response.staff) {
        return {
          staff: response.staff,
          sessionRevoked: Boolean(response.sessionRevoked),
        };
      }
      return {
        staff: response as AdminStaffUser,
        sessionRevoked: input.roleCode !== undefined || input.statusCode === "DISABLED",
      };
    },
    async resetAdminStaffPassword(userId, password) {
      return command<ResetAdminStaffPasswordResponse>(
        `/api/admin/staff/${positiveId(userId)}/reset-password`,
        { password },
        "POST",
        true,
      );
    },
    async fetchAdminAudit(query = {}) {
      await requireSession();
      const qs = spatialQuery({
        entityType: query.entityType?.trim() || undefined,
        actionType: query.actionType?.trim() || undefined,
        limit: query.limit,
      });
      return requestJson<AdminAuditEntry[]>(
        qs ? `/api/admin/audit?${qs}` : "/api/admin/audit",
        {},
        true,
        { useServerErrorMessage: true },
      );
    },
    async createAdminTeam(input) {
      return command<AdminTeamRecord>("/api/admin/teams", input, "POST", true);
    },
    async updateAdminTeam(teamId, input) {
      return command<AdminTeamRecord>(
        `/api/admin/teams/${positiveId(teamId)}`,
        input,
        "PATCH",
        true,
      );
    },
    async createAdminVehicle(input) {
      return command<AdminVehicleRecord>("/api/admin/vehicles", input, "POST", true);
    },
    async updateAdminVehicle(vehicleId, input) {
      return command<AdminVehicleRecord>(
        `/api/admin/vehicles/${positiveId(vehicleId)}`,
        input,
        "PATCH",
        true,
      );
    },
    async fetchAdminResources() {
      await requireSession();
      return requestJson<AdminResourceRecord[]>(
        "/api/admin/resources",
        {},
        true,
        { useServerErrorMessage: true },
      );
    },
    async createAdminResource(input) {
      return command<AdminResourceRecord>("/api/admin/resources", input, "POST", true);
    },
    async updateAdminResource(resourceId, input) {
      return command<AdminResourceRecord>(
        `/api/admin/resources/${positiveId(resourceId)}`,
        input,
        "PATCH",
        true,
      );
    },
    async fetchBackupSnapshot() {
      await requireSession();
      return requestJson<unknown>("/api/admin/backup", {}, true, { useServerErrorMessage: true });
    },
    async fetchAdminReference() {
      await requireSession();
      return requestJson<AdminReferenceData>("/api/admin/reference", {}, true, { useServerErrorMessage: true });
    },
    async fetchAdminResponders() {
      await requireSession();
      return requestJson<AdminResponderRecord[]>("/api/admin/responders", {}, true, { useServerErrorMessage: true });
    },
    async createAdminResponder(input) {
      return command<AdminResponderRecord>("/api/admin/responders", input, "POST", true);
    },
    async updateAdminResponder(responderId, input) {
      return command<AdminResponderRecord>(`/api/admin/responders/${positiveId(responderId)}`, input, "PATCH", true);
    },
    async assignAdminCapability(responderId, capabilityCode, input) {
      return command<AdminResponderRecord>(
        `/api/admin/responders/${positiveId(responderId)}/capabilities/${encodeURIComponent(capabilityCode)}`,
        input,
        "PUT",
        true,
      );
    },
    async removeAdminCapability(responderId, capabilityCode) {
      return command<AdminResponderRecord>(
        `/api/admin/responders/${positiveId(responderId)}/capabilities/${encodeURIComponent(capabilityCode)}`,
        undefined,
        "DELETE",
        true,
      );
    },
    async createAdminHolding(input) {
      return command<{ inventoryId: number }>("/api/admin/inventory-holdings", input, "POST", true);
    },
    async deleteAdminRecord(kind, id) {
      return command<AdminDeleteResult>(`/api/admin/${ADMIN_DELETE_PATHS[kind]}/${positiveId(id)}`, undefined, "DELETE", true);
    },
    async fetchInventoryMovements(inventoryId) {
      await requireSession();
      return requestJson<InventoryMovementRecord[]>(
        `/api/resources/inventory/${positiveId(inventoryId)}/movements`,
        {},
        true,
        { useServerErrorMessage: true },
      );
    },
    async receiveResourceStock(input) {
      return command<unknown>("/api/resources/receive", input, "POST", true);
    },
    async issueResourceStock(input) {
      return command<unknown>("/api/resources/issue", input, "POST", true);
    },
    async transferResourceStock(input) {
      return command<unknown>("/api/resources/transfer", input, "POST", true);
    },
    subscribe(onEvent, onConnection, onOperationalEvent) {
      const token = currentSession?.accessToken;
      if (!token) {
        onConnection("disconnected");
        return () => undefined;
      }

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
      socket = io(baseUrl, {
        transports: ["websocket"],
        autoConnect: true,
        auth: { token },
      });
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
