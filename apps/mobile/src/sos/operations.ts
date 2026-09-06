export type OperationsReportStatus = "RECEIVED" | "VERIFIED" | string;

export type OperationsReport = {
  id: string;
  reference: string;
  status: OperationsReportStatus;
  emergencyType?: string | null;
  peopleCount?: number | null;
  description?: string | null;
  reportedAt?: string | null;
  receivedAt?: string | null;
  gpsAccuracyMeters?: number | null;
  connectivityCode?: string | null;
  transportCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinates?: {
    latitude?: number | null;
    longitude?: number | null;
  } | null;
};

export type OperationsSnapshot = {
  sosInbox?: unknown;
  responders?: unknown;
  evacuationCenters?: unknown;
  hospitals?: unknown;
  statusCounts?: Record<string, number>;
};

export type OperationsRuntimePlatform = "android" | "ios" | "web" | "windows" | "macos";

function defaultApiBaseUrl(platform?: OperationsRuntimePlatform): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const browserLooksAndroid =
    typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
  if (platform === "android" || browserLooksAndroid) return "http://10.0.2.2:3000";
  return "http://localhost:3000";
}

export function operationsApiBaseUrl(platform?: OperationsRuntimePlatform): string {
  return defaultApiBaseUrl(platform);
}

function safeSnapshot(value: unknown): OperationsSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { sosInbox: [], responders: [], evacuationCenters: [], hospitals: [] };
  }
  const input = value as Record<string, unknown>;
  return {
    sosInbox: input.sosInbox ?? input.SOS_INBOX ?? [],
    responders: input.responders ?? input.RESPONDERS ?? [],
    evacuationCenters: input.evacuationCenters ?? input.EVACUATION_CENTERS ?? [],
    hospitals: input.hospitals ?? input.HOSPITALS ?? [],
    statusCounts:
      input.statusCounts && typeof input.statusCounts === "object"
        ? (input.statusCounts as Record<string, number>)
        : undefined,
  };
}

export async function fetchOperationsSnapshot(
  fetchImpl: typeof fetch = fetch,
  baseUrl = defaultApiBaseUrl(),
): Promise<OperationsSnapshot> {
  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/api/operations/snapshot`, {
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new Error("Operations status is temporarily unavailable.");
  }

  if (!response.ok) {
    throw new Error("Operations status is temporarily unavailable.");
  }

  try {
    return safeSnapshot(await response.json());
  } catch {
    throw new Error("Operations status returned an unreadable response.");
  }
}

function readValue(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    if (row[key] !== undefined) return row[key];
  }
  return undefined;
}

function asString(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  return null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function objectRow(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * The API owns the read model. This small normalizer keeps the mobile status
 * surface tolerant of Oracle's uppercase column names and the browser-safe
 * camelCase response shape without leaking driver values into the UI.
 */
export function normalizeOperationsReport(value: unknown): OperationsReport | null {
  const row = objectRow(value);
  if (!row) return null;
  const nested = objectRow(readValue(row, "coordinates", "COORDINATES"));
  const id = asString(readValue(row, "id", "sosReportId", "SOS_REPORT_ID"));
  const reference = asString(readValue(row, "reference", "sosReference", "SOS_REFERENCE"));
  if (!id || !reference) return null;
  return {
    id,
    reference,
    status: asString(readValue(row, "status", "statusCode", "STATUS_CODE")) ?? "UNKNOWN",
    emergencyType: asString(readValue(row, "emergencyType", "EMERGENCY_TYPE")),
    peopleCount: asNumber(readValue(row, "peopleCount", "PEOPLE_COUNT")),
    description: asString(readValue(row, "description", "DESCRIPTION")),
    reportedAt: asString(readValue(row, "reportedAt", "REPORTED_AT")),
    receivedAt: asString(readValue(row, "receivedAt", "RECEIVED_AT")),
    gpsAccuracyMeters: asNumber(readValue(row, "gpsAccuracyMeters", "GPS_ACCURACY_METERS")),
    connectivityCode: asString(readValue(row, "connectivityCode", "CONNECTIVITY_CODE")),
    transportCode: asString(readValue(row, "transportCode", "TRANSPORT_CODE")),
    latitude:
      asNumber(readValue(row, "latitude", "LATITUDE")) ??
      asNumber(readValue(nested ?? {}, "latitude", "LATITUDE")),
    longitude:
      asNumber(readValue(row, "longitude", "LONGITUDE")) ??
      asNumber(readValue(nested ?? {}, "longitude", "LONGITUDE")),
    coordinates: nested
      ? {
          latitude: asNumber(readValue(nested, "latitude", "LATITUDE")),
          longitude: asNumber(readValue(nested, "longitude", "LONGITUDE")),
        }
      : null,
  };
}

export function findReportStatus(
  snapshot: OperationsSnapshot,
  identifier: number | string | null | undefined,
  reference?: string | null,
): OperationsReport | undefined {
  const rows = Array.isArray(snapshot.sosInbox) ? snapshot.sosInbox : [];
  const targetId = identifier === null || identifier === undefined ? null : String(identifier);
  const targetReference = reference?.trim() || null;
  for (const row of rows) {
    const normalized = normalizeOperationsReport(row);
    if (!normalized) continue;
    if (targetId !== null && normalized.id === targetId) return normalized;
    if (targetReference !== null && normalized.reference === targetReference) return normalized;
  }
  return undefined;
}

export function countSnapshotRows(snapshot: OperationsSnapshot, key: keyof OperationsSnapshot): number {
  return Array.isArray(snapshot[key]) ? snapshot[key].length : 0;
}
