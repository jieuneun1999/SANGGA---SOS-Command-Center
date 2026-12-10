import type { OperationalDispatch, OperationalDispatchDetail } from "./operational-types";

export const DISPATCH_STATUS_CODES = [
  "RECOMMENDED",
  "APPROVED",
  "EN_ROUTE",
  "ARRIVED",
  "COMPLETED",
  "CANCELLED",
] as const;

export type DispatchStatusCode = (typeof DISPATCH_STATUS_CODES)[number];
export type DispatchLifecycleState = "complete" | "current" | "upcoming";
export type DispatchBucket = "pending" | "active" | "terminal" | "unknown";

export type DispatchFilters = {
  search: string;
  status: string;
};

export const DEFAULT_DISPATCH_FILTERS: DispatchFilters = {
  search: "",
  status: "ALL",
};

export type DispatchLifecycleStep = {
  code: DispatchStatusCode;
  label: string;
  state: DispatchLifecycleState;
};

export type DispatchAction = {
  action: "approve" | "en-route" | "arrived" | "complete";
  label: string;
  targetStatus: "APPROVED" | "EN_ROUTE" | "ARRIVED" | "COMPLETED";
} | null;

export type DispatchProjection = {
  dispatchId: number;
  dispatchReference: string;
  incidentReference: string;
  team: string;
  unit: string;
  vehicle: string;
  statusCode: string;
  statusLabel: string;
  requestedAt: string | null;
  updatedAt: string | null;
  eta: "—";
};

export type DispatchStatusCounts = {
  pending: number;
  active: number;
  enRoute: number;
  onScene: number;
  terminal: number;
  unknown: number;
};

export type DispatchesWorkspaceInput = {
  dispatches: readonly OperationalDispatch[];
  filters: DispatchFilters;
  selectedDispatchId: number | null;
};

export type DispatchesWorkspaceModel = {
  filteredDispatches: readonly OperationalDispatch[];
  pending: readonly OperationalDispatch[];
  active: readonly OperationalDispatch[];
  terminal: readonly OperationalDispatch[];
  unknown: readonly OperationalDispatch[];
  counts: DispatchStatusCounts;
  selectedDispatchId: number | null;
  selectedDispatch: OperationalDispatch | null;
  selectedProjection: DispatchProjection | null;
  lifecycle: readonly DispatchLifecycleStep[];
  nextAction: DispatchAction;
};

const DISPATCH_LIFECYCLE_CODES: readonly DispatchStatusCode[] = [
  "RECOMMENDED",
  "APPROVED",
  "EN_ROUTE",
  "ARRIVED",
  "COMPLETED",
];

const DISPATCH_LABELS: Readonly<Record<DispatchStatusCode, string>> = {
  RECOMMENDED: "Recommended",
  APPROVED: "Approved",
  EN_ROUTE: "En route",
  ARRIVED: "Arrived",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function normalized(value: string | null | undefined): string {
  return value?.trim().toUpperCase() ?? "";
}

function isDispatchStatusCode(value: string): value is DispatchStatusCode {
  return (DISPATCH_STATUS_CODES as readonly string[]).includes(value);
}

export function humanizeDispatchCode(value: string | null | undefined): string {
  const normalizedValue = normalized(value);
  if (isDispatchStatusCode(normalizedValue)) return DISPATCH_LABELS[normalizedValue];
  const text = value?.trim().toLowerCase().replace(/_/g, " ") ?? "";
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : "—";
}

export function dispatchStatusBucket(
  statusCode: string | null | undefined,
): DispatchBucket {
  switch (normalized(statusCode)) {
    case "RECOMMENDED":
      return "pending";
    case "APPROVED":
    case "EN_ROUTE":
    case "ARRIVED":
      return "active";
    case "COMPLETED":
    case "CANCELLED":
      return "terminal";
    default:
      return "unknown";
  }
}

export function dispatchTimestamp(
  dispatch: OperationalDispatch,
): string | null {
  return dispatch.updatedAt?.trim() || dispatch.requestedAt?.trim() || null;
}

function timestampValue(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function compareDispatches(
  left: OperationalDispatch,
  right: OperationalDispatch,
): number {
  return (
    timestampValue(dispatchTimestamp(right)) -
      timestampValue(dispatchTimestamp(left)) ||
    left.dispatchReference.localeCompare(right.dispatchReference) ||
    left.dispatchId - right.dispatchId
  );
}

function searchableDispatchText(dispatch: OperationalDispatch): string {
  return [
    dispatch.dispatchReference,
    dispatch.incidentReference,
    dispatch.teamCode,
    dispatch.responderCode,
    dispatch.vehicleCode,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function filterDispatches(
  dispatches: readonly OperationalDispatch[],
  filters: DispatchFilters,
): readonly OperationalDispatch[] {
  const search = filters.search.trim().toLowerCase();
  const status = normalized(filters.status);

  return dispatches
    .filter((dispatch) => {
      if (search && !searchableDispatchText(dispatch).includes(search)) return false;
      if (status && status !== "ALL" && normalized(dispatch.statusCode) !== status) {
        return false;
      }
      return true;
    })
    .sort(compareDispatches);
}

export function resolveSelectedDispatchId(
  visibleDispatches: readonly OperationalDispatch[],
  requestedDispatchId: number | null,
): number | null {
  if (
    requestedDispatchId !== null &&
    visibleDispatches.some((dispatch) => dispatch.dispatchId === requestedDispatchId)
  ) {
    return requestedDispatchId;
  }
  return visibleDispatches[0]?.dispatchId ?? null;
}

export function buildDispatchLifecycle(
  statusCode: string | null | undefined,
): readonly DispatchLifecycleStep[] {
  const normalizedStatus = normalized(statusCode);
  if (normalizedStatus === "CANCELLED") {
    return [
      ...DISPATCH_LIFECYCLE_CODES.map((code) => ({
        code,
        label: DISPATCH_LABELS[code],
        state: "upcoming" as const,
      })),
      { code: "CANCELLED", label: DISPATCH_LABELS.CANCELLED, state: "current" },
    ];
  }

  if (!isDispatchStatusCode(normalizedStatus) || normalizedStatus === "CANCELLED") {
    return [];
  }

  const currentIndex = DISPATCH_LIFECYCLE_CODES.indexOf(
    normalizedStatus as (typeof DISPATCH_LIFECYCLE_CODES)[number],
  );
  if (currentIndex < 0) return [];

  return DISPATCH_LIFECYCLE_CODES.map((code, index) => ({
    code,
    label: DISPATCH_LABELS[code],
    state:
      index < currentIndex
        ? "complete"
        : index === currentIndex
          ? "current"
          : "upcoming",
  }));
}

export function nextDispatchAction(
  statusCode: string | null | undefined,
): DispatchAction {
  switch (normalized(statusCode)) {
    case "RECOMMENDED":
      return { action: "approve", label: "Approve Dispatch", targetStatus: "APPROVED" };
    case "APPROVED":
      return { action: "en-route", label: "Mark En Route", targetStatus: "EN_ROUTE" };
    case "EN_ROUTE":
      return { action: "arrived", label: "Mark Arrived", targetStatus: "ARRIVED" };
    case "ARRIVED":
      return { action: "complete", label: "Mark Complete", targetStatus: "COMPLETED" };
    default:
      return null;
  }
}

const CANCELLABLE_DISPATCH_STATUSES = new Set(["RECOMMENDED", "APPROVED", "EN_ROUTE", "ARRIVED"]);

export function canCancelDispatch(statusCode: string | null | undefined): boolean {
  return CANCELLABLE_DISPATCH_STATUSES.has(normalized(statusCode));
}

function firstText(values: readonly (string | null | undefined)[]): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return "Unassigned";
}

export function buildDispatchProjection(
  dispatch: OperationalDispatch,
): DispatchProjection {
  return {
    dispatchId: dispatch.dispatchId,
    dispatchReference: firstText([dispatch.dispatchReference]),
    incidentReference: firstText([dispatch.incidentReference]),
    team: firstText([dispatch.teamCode]),
    unit: firstText([dispatch.responderCode]),
    vehicle: firstText([dispatch.vehicleCode]),
    statusCode: dispatch.statusCode,
    statusLabel: humanizeDispatchCode(dispatch.statusCode),
    requestedAt: dispatch.requestedAt,
    updatedAt: dispatch.updatedAt,
    eta: "—",
  };
}

function countStatuses(
  dispatches: readonly OperationalDispatch[],
): DispatchStatusCounts {
  const counts: DispatchStatusCounts = {
    pending: 0,
    active: 0,
    enRoute: 0,
    onScene: 0,
    terminal: 0,
    unknown: 0,
  };

  for (const dispatch of dispatches) {
    const bucket = dispatchStatusBucket(dispatch.statusCode);
    counts[bucket] += 1;
    if (normalized(dispatch.statusCode) === "EN_ROUTE") counts.enRoute += 1;
    if (normalized(dispatch.statusCode) === "ARRIVED") counts.onScene += 1;
  }

  return counts;
}

export function deriveDispatchesWorkspaceModel(
  input: DispatchesWorkspaceInput,
): DispatchesWorkspaceModel {
  const filteredDispatches = filterDispatches(input.dispatches, input.filters);
  const selectedDispatchId = resolveSelectedDispatchId(
    filteredDispatches,
    input.selectedDispatchId,
  );
  const selectedDispatch =
    filteredDispatches.find((dispatch) => dispatch.dispatchId === selectedDispatchId) ??
    null;
  const selectedStatus = selectedDispatch?.statusCode ?? null;

  return {
    filteredDispatches,
    pending: filteredDispatches.filter(
      (dispatch) => dispatchStatusBucket(dispatch.statusCode) === "pending",
    ),
    active: filteredDispatches.filter(
      (dispatch) => dispatchStatusBucket(dispatch.statusCode) === "active",
    ),
    terminal: filteredDispatches.filter(
      (dispatch) => dispatchStatusBucket(dispatch.statusCode) === "terminal",
    ),
    unknown: filteredDispatches.filter(
      (dispatch) => dispatchStatusBucket(dispatch.statusCode) === "unknown",
    ),
    counts: countStatuses(input.dispatches),
    selectedDispatchId,
    selectedDispatch,
    selectedProjection: selectedDispatch
      ? buildDispatchProjection(selectedDispatch)
      : null,
    lifecycle: buildDispatchLifecycle(selectedStatus),
    nextAction: nextDispatchAction(selectedStatus),
  };
}

const DISPATCH_STEP_TIME_FIELDS = {
  RECOMMENDED: "requestedAt",
  APPROVED: "approvedAt",
  EN_ROUTE: "departedAt",
  ARRIVED: "arrivedAt",
  COMPLETED: "completedAt",
} as const satisfies Record<string, keyof OperationalDispatchDetail>;

/** When a lifecycle step happened: the dispatch's own timestamp, else the latest timeline event for that status. */
export function dispatchStepTimestamp(detail: OperationalDispatchDetail, code: string): string | null {
  const field = DISPATCH_STEP_TIME_FIELDS[code as keyof typeof DISPATCH_STEP_TIME_FIELDS];
  const recorded = field ? detail[field] : null;
  if (typeof recorded === "string" && recorded) return recorded;
  const latest = detail.timeline
    .filter((event) => event.statusCode === code && event.occurredAt)
    .sort((a, b) => Date.parse(b.occurredAt!) - Date.parse(a.occurredAt!))[0];
  return latest?.occurredAt ?? null;
}

/** Plain-language meaning of each stage, shown to operators so the lifecycle reads as a story rather than codes. */
export const DISPATCH_STAGE_MEANING: Readonly<Record<DispatchStatusCode, string>> = {
  RECOMMENDED: "Team picked. Waiting for an operator to approve.",
  APPROVED: "Approved. The team is getting ready to leave.",
  EN_ROUTE: "The team has left and is on the way.",
  ARRIVED: "The team is on scene and responding.",
  COMPLETED: "Response finished. The team is free again.",
  CANCELLED: "Called off. The team and any reserved supplies were released.",
};

/** 0-based position on the five-step track, or -1 for cancelled/unknown. */
export function dispatchStageIndex(statusCode: string | null | undefined): number {
  return DISPATCH_LIFECYCLE_CODES.indexOf(normalized(statusCode) as DispatchStatusCode);
}

export const DISPATCH_STAGE_FILTERS: readonly { code: string; label: string }[] = [
  { code: "ALL", label: "All" },
  { code: "RECOMMENDED", label: "Awaiting approval" },
  { code: "APPROVED", label: "Approved" },
  { code: "EN_ROUTE", label: "En route" },
  { code: "ARRIVED", label: "On scene" },
  { code: "COMPLETED", label: "Completed" },
  { code: "CANCELLED", label: "Cancelled" },
];
