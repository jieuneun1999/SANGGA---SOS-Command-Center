import { withHospitalMapLocation } from "./hospital-map-references";
import type {
  OperationsAlert,
  OperationsCoordinates,
  OperationsEvacuationCenter,
  OperationsHospital,
  OperationsResponder,
  OperationsSnapshot,
} from "./operations-types";
import type { OperationalSnapshot } from "./operational-types";

export type { OperationsAlert } from "./operations-types";

export type OperationsEvent = {
  type: "sos.created" | "sos.updated";
  payload: unknown;
};

export type OperationsState = {
  alerts: OperationsAlert[];
  responders: OperationsResponder[];
  evacuationCenters: OperationsEvacuationCenter[];
  hospitals: OperationsHospital[];
  selectedAlertId: string | null;
  newAlertIds: string[];
};

/**
 * Choose the first alert returned by the read model for initial context only.
 * A deliberate operator selection always wins, including on reconnect.
 */
export function initialSelectedAlertId(
  alerts: OperationsAlert[],
  selectedAlertId: string | null,
): string | null {
  if (selectedAlertId !== null) return selectedAlertId;
  return alerts[0]?.id ?? null;
}

type UnknownRecord = Record<string, unknown>;

const CANONICAL_ALERT_KEYS = new Set([
  "id",
  "reference",
  "status",
  "emergencyType",
  "peopleCount",
  "latitude",
  "longitude",
  "clientReportId",
  "description",
  "reportedAt",
  "receivedAt",
  "gpsAccuracyMeters",
  "connectivityCode",
  "transportCode",
  "barangayId",
  "barangayDisplayName",
  "districtNo",
  "deviceId",
  "coordinates",
]);

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function read(record: UnknownRecord, ...keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) {
      return record[key];
    }
  }
  return undefined;
}

function asString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function optionalNumber(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === "") {
    return value === undefined ? undefined : null;
  }
  return asNumber(value);
}

function optionalString(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === "") {
    return value === undefined ? undefined : null;
  }
  return asString(value);
}

function coordinatesFrom(
  record: UnknownRecord,
  nestedKeys: string[] = ["coordinates", "COORDINATES"],
  latitudeKeys: string[] = ["latitude", "LATITUDE"],
  longitudeKeys: string[] = ["longitude", "LONGITUDE"],
): OperationsCoordinates {
  const nested = nestedKeys
    .map((key) => asRecord(record[key]))
    .find((value): value is UnknownRecord => value !== null);
  const latitude = asNumber(
    read(record, ...latitudeKeys) ??
      (nested ? read(nested, "latitude", "LATITUDE") : undefined),
  );
  const longitude = asNumber(
    read(record, ...longitudeKeys) ??
      (nested ? read(nested, "longitude", "LONGITUDE") : undefined),
  );

  return {
    latitude:
      latitude !== null && latitude >= -90 && latitude <= 90
        ? latitude
        : null,
    longitude:
      longitude !== null && longitude >= -180 && longitude <= 180
        ? longitude
        : null,
  };
}

function normalizedStatus(value: unknown): "RECEIVED" | "VERIFIED" | null {
  const status = asString(value)?.toUpperCase();
  if (status === "RECEIVED") return "RECEIVED";
  if (["VERIFIED", "ACKNOWLEDGED", "CLOSED"].includes(status ?? "")) {
    return "VERIFIED";
  }
  return null;
}

function unwrapReport(value: unknown): UnknownRecord | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const nestedReport = asRecord(record.report);
  return nestedReport ?? record;
}

function addOptional<T extends UnknownRecord>(
  target: T,
  key: string,
  value: unknown,
): void {
  if (value !== undefined) {
    (target as UnknownRecord)[key] = value;
  }
}

function normalizeAlert(value: unknown): OperationsAlert | null {
  const record = unwrapReport(value);
  if (!record) {
    return null;
  }

  const id = asString(read(record, "id", "sosReportId", "SOS_REPORT_ID"));
  if (!id) {
    return null;
  }
  const reference =
    asString(read(record, "reference", "sosReference", "SOS_REFERENCE")) ??
    id;
  const coords = coordinatesFrom(record);
  const status = normalizedStatus(
    read(record, "status", "statusCode", "STATUS_CODE"),
  );
  if (!status) return null;
  const canonical = Object.keys(record).every((key) =>
    CANONICAL_ALERT_KEYS.has(key),
  );

  // Keeping already-normalized records structurally intact makes event
  // handling predictable for consumers while still normalizing ids/statuses.
  if (canonical && record.reference !== undefined) {
    const normalized = { ...record } as OperationsAlert;
    normalized.id = id;
    normalized.reference = reference;
    normalized.status = status;
    normalized.emergencyType =
      asString(record.emergencyType)?.toUpperCase() ?? "OTHER";
    normalized.peopleCount = asNumber(record.peopleCount) ?? 1;
    normalized.latitude = coords.latitude ?? Number.NaN;
    normalized.longitude = coords.longitude ?? Number.NaN;
    for (const key of ["gpsAccuracyMeters", "barangayId", "districtNo", "deviceId"] as const) {
      if (key in record) normalized[key] = optionalNumber(record[key]) ?? null;
    }
    for (const key of [
      "clientReportId",
      "description",
      "reportedAt",
      "receivedAt",
      "connectivityCode",
      "transportCode",
    ] as const) {
      if (key in record) normalized[key] = optionalString(record[key]) ?? null;
    }
    if ("coordinates" in record || "COORDINATES" in record) {
      normalized.coordinates = coords;
    }
    return normalized;
  }

  const normalized: OperationsAlert = {
    id,
    reference,
    status,
    emergencyType:
      asString(
        read(record, "emergencyType", "EMERGENCY_TYPE"),
      )?.toUpperCase() ?? "OTHER",
    peopleCount:
      asNumber(read(record, "peopleCount", "PEOPLE_COUNT")) ?? 1,
    latitude: coords.latitude ?? Number.NaN,
    longitude: coords.longitude ?? Number.NaN,
  };

  addOptional(
    normalized,
    "clientReportId",
    optionalString(read(record, "clientReportId", "CLIENT_REPORT_ID")),
  );
  addOptional(
    normalized,
    "description",
    optionalString(read(record, "description", "DESCRIPTION")),
  );
  addOptional(
    normalized,
    "reportedAt",
    optionalString(read(record, "reportedAt", "REPORTED_AT")),
  );
  addOptional(
    normalized,
    "receivedAt",
    optionalString(read(record, "receivedAt", "RECEIVED_AT")),
  );
  addOptional(
    normalized,
    "gpsAccuracyMeters",
    optionalNumber(
      read(record, "gpsAccuracyMeters", "GPS_ACCURACY_METERS"),
    ),
  );
  addOptional(
    normalized,
    "connectivityCode",
    optionalString(read(record, "connectivityCode", "CONNECTIVITY_CODE")),
  );
  addOptional(
    normalized,
    "transportCode",
    optionalString(read(record, "transportCode", "TRANSPORT_CODE")),
  );
  addOptional(
    normalized,
    "barangayId",
    optionalNumber(read(record, "barangayId", "BARANGAY_ID")),
  );
  addOptional(
    normalized,
    "barangayDisplayName",
    optionalString(
      read(record, "barangayDisplayName", "BARANGAY_DISPLAY_NAME"),
    ),
  );
  addOptional(
    normalized,
    "districtNo",
    optionalNumber(read(record, "districtNo", "DISTRICT_NO")),
  );
  addOptional(
    normalized,
    "deviceId",
    optionalNumber(read(record, "deviceId", "DEVICE_ID")),
  );
  if (asRecord(record.coordinates) || asRecord(record.COORDINATES)) {
    normalized.coordinates = coords;
  }

  return normalized;
}

function normalizeResponder(value: unknown): OperationsResponder | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const id = asString(
    read(record, "id", "vehicleId", "VEHICLE_ID", "responderId", "RESPONDER_ID"),
  );
  if (!id) {
    return null;
  }
  const result: OperationsResponder = {
    id,
    status:
      asString(
        read(
          record,
          "status",
          "statusCode",
          "STATUS_CODE",
          "VEHICLE_STATUS_CODE",
          "TEAM_STATUS_CODE",
        ),
      )?.toUpperCase() ?? "UNKNOWN",
    coordinates: coordinatesFrom(
      record,
      ["coordinates", "COORDINATES"],
      ["latitude", "LATITUDE", "CURRENT_LATITUDE", "BASE_LATITUDE"],
      ["longitude", "LONGITUDE", "CURRENT_LONGITUDE", "BASE_LONGITUDE"],
    ),
  };
  const teamId = optionalString(read(record, "teamId", "TEAM_ID"));
  if (teamId !== undefined) result.teamId = teamId;
  for (const [target, keys] of [
    ["vehicleCode", ["vehicleCode", "VEHICLE_CODE"]],
    ["vehicleType", ["vehicleType", "VEHICLE_TYPE"]],
    ["teamCode", ["teamCode", "TEAM_CODE"]],
    ["teamName", ["teamName", "TEAM_NAME"]],
  ] as const) {
    const valueForKey = optionalString(read(record, ...keys));
    if (valueForKey !== undefined) {
      result[target] = valueForKey;
    }
  }
  return result;
}

function normalizeEvacuationCenter(
  value: unknown,
): OperationsEvacuationCenter | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = asString(
    read(record, "id", "evacuationCenterId", "EVACUATION_CENTER_ID"),
  );
  if (!id) return null;
  const result: OperationsEvacuationCenter = {
    id,
    coordinates: coordinatesFrom(record),
  };
  const stringFields = {
    code: ["code", "centerCode", "CENTER_CODE"],
    name: ["name", "centerName", "CENTER_NAME"],
    status: ["status", "STATUS_CODE"],
    statusLabel: ["statusLabel", "STATUS_LABEL"],
    address: ["address", "addressText", "ADDRESS_TEXT"],
    contactNumber: ["contactNumber", "CONTACT_NUMBER"],
    barangayDisplayName: ["barangayDisplayName", "BARANGAY_DISPLAY_NAME"],
    operationalValuesSynthetic: [
      "operationalValuesSynthetic",
      "OPERATIONAL_VALUES_SYNTHETIC",
    ],
  } as const;
  for (const [target, keys] of Object.entries(stringFields)) {
    const valueForKey = optionalString(read(record, ...keys));
    if (valueForKey !== undefined) result[target as keyof typeof result] = valueForKey as never;
  }
  const numberFields = {
    capacity: ["capacity", "CAPACITY"],
    occupied: [
      "occupied",
      "occupiedCapacity",
      "OCCUPIED_CAPACITY",
      "OCCUPIED_COUNT",
    ],
    available: [
      "available",
      "availableCapacity",
      "AVAILABLE_CAPACITY",
      "AVAILABLE_COUNT",
    ],
    barangayId: ["barangayId", "BARANGAY_ID"],
    districtNo: ["districtNo", "DISTRICT_NO"],
    publicSiteId: ["publicSiteId", "PUBLIC_SITE_ID"],
  } as const;
  for (const [target, keys] of Object.entries(numberFields)) {
    const valueForKey = optionalNumber(read(record, ...keys));
    if (valueForKey !== undefined) result[target as keyof typeof result] = valueForKey as never;
  }
  return result;
}

function normalizeHospital(value: unknown): OperationsHospital | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = asString(read(record, "id", "hospitalId", "HOSPITAL_ID"));
  if (!id) return null;
  const result: OperationsHospital = {
    id,
    coordinates: coordinatesFrom(record),
  };
  const stringFields = {
    code: ["code", "hospitalCode", "HOSPITAL_CODE"],
    name: ["name", "hospitalName", "HOSPITAL_NAME"],
    ownershipCode: ["ownershipCode", "OWNERSHIP_CODE"],
    status: ["status", "STATUS_CODE"],
    address: ["address", "addressText", "ADDRESS_TEXT"],
    contactText: ["contactText", "CONTACT_TEXT"],
    barangayDisplayName: ["barangayDisplayName", "BARANGAY_DISPLAY_NAME"],
    isActive: ["isActive", "IS_ACTIVE"],
  } as const;
  for (const [target, keys] of Object.entries(stringFields)) {
    const valueForKey = optionalString(read(record, ...keys));
    if (valueForKey !== undefined) result[target as keyof typeof result] = valueForKey as never;
  }
  const numberFields = {
    barangayId: ["barangayId", "BARANGAY_ID"],
    districtNo: ["districtNo", "DISTRICT_NO"],
  } as const;
  for (const [target, keys] of Object.entries(numberFields)) {
    const valueForKey = optionalNumber(read(record, ...keys));
    if (valueForKey !== undefined) result[target as keyof typeof result] = valueForKey as never;
  }
  return withHospitalMapLocation(result);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function uniqueById<T extends { id: string }>(values: Array<T>): T[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    if (seen.has(value.id)) return false;
    seen.add(value.id);
    return true;
  });
}

function snapshotArray(snapshot: OperationsSnapshot, key: keyof OperationsSnapshot): unknown[] {
  return asArray(snapshot[key]);
}

export function createOperationsState(
  snapshot: OperationsSnapshot | null | undefined,
): OperationsState {
  const source = snapshot ?? {};
  return {
    alerts: uniqueById(
      snapshotArray(source, "sosInbox")
        .map(normalizeAlert)
        .filter((value): value is OperationsAlert => value !== null),
    ),
    responders: uniqueById(
      snapshotArray(source, "responders")
        .map(normalizeResponder)
        .filter((value): value is OperationsResponder => value !== null),
    ),
    evacuationCenters: uniqueById(
      snapshotArray(source, "evacuationCenters")
        .map(normalizeEvacuationCenter)
        .filter((value): value is OperationsEvacuationCenter => value !== null),
    ),
    hospitals: uniqueById(
      snapshotArray(source, "hospitals")
        .map(normalizeHospital)
        .filter((value): value is OperationsHospital => value !== null),
    ),
    selectedAlertId: null,
    newAlertIds: [],
  };
}

function isSettledStatus(status: string): boolean {
  return ["VERIFIED", "ACKNOWLEDGED", "CLOSED"].includes(status.toUpperCase());
}

export function applyOperationsEvent(
  state: OperationsState,
  event: OperationsEvent,
): OperationsState {
  const alert = normalizeAlert(event.payload);
  if (!alert) return state;

  const index = state.alerts.findIndex((candidate) => candidate.id === alert.id);
  if (
    index !== -1 &&
    isSettledStatus(state.alerts[index].status) &&
    !isSettledStatus(alert.status)
  ) {
    return state;
  }
  const alerts = [...state.alerts];
  const newAlertIds = [...state.newAlertIds];

  if (index === -1) {
    alerts.unshift(alert);
  } else {
    alerts[index] = alert;
  }

  if (event.type === "sos.created") {
    if (!isSettledStatus(alert.status) && !newAlertIds.includes(alert.id)) {
      newAlertIds.push(alert.id);
    }
  } else if (isSettledStatus(alert.status)) {
    const remaining = newAlertIds.filter((id) => id !== alert.id);
    newAlertIds.splice(0, newAlertIds.length, ...remaining);
  }

  return { ...state, alerts: uniqueById(alerts), newAlertIds };
}

export function reconcileOperationsSnapshot(
  state: OperationsState,
  snapshot: OperationsSnapshot | null | undefined,
): OperationsState {
  const next = createOperationsState(snapshot);
  const alertIds = new Set(next.alerts.map((alert) => alert.id));
  return {
    ...next,
    selectedAlertId:
      state.selectedAlertId && alertIds.has(state.selectedAlertId)
        ? state.selectedAlertId
        : null,
    newAlertIds: state.newAlertIds.filter((id) => alertIds.has(id)),
  };
}

export function getAlertCoordinates(alert: OperationsAlert): OperationsCoordinates {
  return alert.coordinates ?? {
    latitude: alert.latitude,
    longitude: alert.longitude,
  };
}

export function deriveOperations(
  state: OperationsState,
  options: { status?: string } = {},
) {
  const statusFilter = options.status?.toUpperCase();
  const filteredAlerts = statusFilter && statusFilter !== "ALL"
    ? state.alerts.filter((alert) => alert.status.toUpperCase() === statusFilter)
    : state.alerts;
  const statusCounts: Record<string, number> = {};
  for (const alert of state.alerts) {
    const status = alert.status.toUpperCase();
    statusCounts[status] = (statusCounts[status] ?? 0) + 1;
  }
  return { filteredAlerts, statusCounts };
}

export function deriveOperationalMetrics(
  snapshot: OperationalSnapshot | null,
  authenticated: boolean,
  reportCount: number,
): {
  activeLabel: string;
  activeValue: string;
  activeSubline: string;
  telemetryValue: string;
  telemetrySubline: string;
} {
  if (!authenticated || !snapshot) {
    return {
      activeLabel: "SOS reports",
      activeValue: String(reportCount),
      activeSubline: "Oracle report inbox",
      telemetryValue: "LOCKED",
      telemetrySubline: "Sign in for dispatch telemetry",
    };
  }

  const activeIncidents = snapshot.incidents.filter(
    (incident) => incident.statusCode.toUpperCase() !== "CLOSED",
  ).length;
  const activeDispatches = snapshot.dispatches.filter(
    (dispatch) => !["COMPLETED", "CANCELLED"].includes(dispatch.statusCode.toUpperCase()),
  );
  const statusCounts = new Map<string, number>();
  for (const dispatch of activeDispatches) {
    const status = dispatch.statusCode.toUpperCase();
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
  }
  const telemetrySubline = [...statusCounts.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([status, count]) => `${count} ${status}`)
    .join(" · ");

  return {
    activeLabel: "Active incidents",
    activeValue: String(activeIncidents),
    activeSubline: `${reportCount} total reports`,
    telemetryValue: activeDispatches.length > 0 ? `${activeDispatches.length} active` : "—",
    telemetrySubline: telemetrySubline || "No active dispatches",
  };
}
