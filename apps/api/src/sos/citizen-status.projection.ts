export const CITIZEN_LIFECYCLE_STAGES = [
  'RECEIVED',
  'VERIFIED',
  'DISPATCHED',
  'EN_ROUTE',
  'ON_SCENE',
  'RESOLVED',
] as const;

export type CitizenLifecycleStage = (typeof CITIZEN_LIFECYCLE_STAGES)[number];

export interface CitizenLifecycleStageEntry {
  stage: CitizenLifecycleStage;
  reached: boolean;
  reachedAt: string | null;
}

export interface CitizenLinkedIncidentInput {
  incidentId: number;
  linkType: string;
  linkedAt: string | null;
  statusCode: string;
  openedAt: string | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  updatedAt: string | null;
}

export interface CitizenLinkedDispatchInput {
  dispatchId: number;
  incidentId: number;
  statusCode: string;
  requestedAt: string | null;
  approvedAt: string | null;
  departedAt: string | null;
  arrivedAt: string | null;
  completedAt: string | null;
  updatedAt: string | null;
}

export interface CitizenReportLifecycleProjectionInput {
  sosReportId: number;
  sosReference: string;
  emergencyType: string | null;
  peopleCount: number;
  reportStatusCode: string;
  reportedAt: string | null;
  receivedAt: string | null;
  reportUpdatedAt: string | null;
  incidents: ReadonlyArray<CitizenLinkedIncidentInput>;
  dispatches: ReadonlyArray<CitizenLinkedDispatchInput>;
}

export interface CitizenReportStatusResponse {
  sosReportId: number;
  sosReference: string;
  emergencyType: string | null;
  peopleCount: number;
  reportedAt: string | null;
  receivedAt: string | null;
  currentStage: CitizenLifecycleStage;
  stages: CitizenLifecycleStageEntry[];
  updatedAt: string | null;
}

const DISPATCHED_STATUSES = new Set([
  'APPROVED',
  'EN_ROUTE',
  'ARRIVED',
  'COMPLETED',
]);

const RESOLVED_INCIDENT_STATUSES = new Set(['RESOLVED', 'CLOSED']);

function linkPriority(linkType: string): number {
  const normalized = linkType.trim().toUpperCase();
  if (normalized === 'PRIMARY') return 1;
  if (normalized === 'RELATED') return 2;
  return 3;
}

function compareAscNullableIso(
  left: string | null | undefined,
  right: string | null | undefined,
): number {
  const leftMs = left ? Date.parse(left) : Number.POSITIVE_INFINITY;
  const rightMs = right ? Date.parse(right) : Number.POSITIVE_INFINITY;
  return leftMs - rightMs;
}

function earliestTimestamp(
  values: ReadonlyArray<string | null | undefined>,
): string | null {
  const valid = values
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
    .sort((left, right) => compareAscNullableIso(left, right));
  return valid[0] ?? null;
}

function latestTimestamp(
  values: ReadonlyArray<string | null | undefined>,
): string | null {
  const valid = values
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
    .sort((left, right) => compareAscNullableIso(right, left));
  return valid[0] ?? null;
}

function selectAuthoritativeIncident(
  incidents: ReadonlyArray<CitizenLinkedIncidentInput>,
): CitizenLinkedIncidentInput | undefined {
  if (incidents.length === 0) return undefined;
  return [...incidents].sort((left, right) => {
    const byType = linkPriority(left.linkType) - linkPriority(right.linkType);
    if (byType !== 0) return byType;
    const byLinkedAt = compareAscNullableIso(right.linkedAt, left.linkedAt);
    if (byLinkedAt !== 0) return byLinkedAt;
    return right.incidentId - left.incidentId;
  })[0];
}

/**
 * Projects authoritative SOS report, link-joined incident, and dispatch rows
 * onto the 6-stage citizen lifecycle without leaking operational internals.
 */
export function projectCitizenLifecycle(
  input: CitizenReportLifecycleProjectionInput,
): CitizenReportStatusResponse {
  const reportStatus = input.reportStatusCode.trim().toUpperCase();
  const primaryIncident = selectAuthoritativeIncident(input.incidents);
  const relevantDispatches = primaryIncident
    ? input.dispatches.filter(
        (dispatch) => dispatch.incidentId === primaryIncident.incidentId,
      )
    : [];

  const activeDispatches = relevantDispatches.filter((dispatch) =>
    DISPATCHED_STATUSES.has(dispatch.statusCode.trim().toUpperCase()),
  );

  const onSceneDispatches = activeDispatches.filter((dispatch) => {
    const status = dispatch.statusCode.trim().toUpperCase();
    return (
      status === 'ARRIVED' ||
      status === 'COMPLETED' ||
      dispatch.arrivedAt !== null
    );
  });

  const enRouteDispatches = activeDispatches.filter((dispatch) => {
    const status = dispatch.statusCode.trim().toUpperCase();
    return (
      status === 'EN_ROUTE' ||
      dispatch.departedAt !== null ||
      onSceneDispatches.includes(dispatch)
    );
  });

  const receivedAt = input.receivedAt ?? input.reportedAt;
  const verifiedReached =
    reportStatus === 'VERIFIED' ||
    reportStatus === 'LINKED' ||
    primaryIncident !== undefined;
  const dispatchedReached = activeDispatches.length > 0;
  const enRouteReached = enRouteDispatches.length > 0;
  const onSceneReached = onSceneDispatches.length > 0;

  const primaryIncidentStatus = primaryIncident?.statusCode
    .trim()
    .toUpperCase();
  const resolvedReached =
    primaryIncidentStatus !== undefined &&
    RESOLVED_INCIDENT_STATUSES.has(primaryIncidentStatus);

  let currentStage: CitizenLifecycleStage = 'RECEIVED';
  if (resolvedReached) {
    currentStage = 'RESOLVED';
  } else if (onSceneReached) {
    currentStage = 'ON_SCENE';
  } else if (enRouteReached) {
    currentStage = 'EN_ROUTE';
  } else if (dispatchedReached) {
    currentStage = 'DISPATCHED';
  } else if (verifiedReached) {
    currentStage = 'VERIFIED';
  }

  const verifiedAt = verifiedReached
    ? earliestTimestamp([
        primaryIncident?.linkedAt,
        primaryIncident?.openedAt,
        reportStatus === 'VERIFIED' || reportStatus === 'LINKED'
          ? input.reportUpdatedAt
          : null,
      ])
    : null;

  const dispatchedAt = dispatchedReached
    ? earliestTimestamp(
        activeDispatches.map(
          (dispatch) =>
            dispatch.approvedAt ??
            dispatch.departedAt ??
            dispatch.arrivedAt ??
            dispatch.updatedAt,
        ),
      )
    : null;

  const enRouteAt = enRouteReached
    ? earliestTimestamp(
        enRouteDispatches.map(
          (dispatch) =>
            dispatch.departedAt ?? dispatch.arrivedAt ?? dispatch.updatedAt,
        ),
      )
    : null;

  const onSceneAt = onSceneReached
    ? earliestTimestamp(
        onSceneDispatches.map(
          (dispatch) =>
            dispatch.arrivedAt ?? dispatch.completedAt ?? dispatch.updatedAt,
        ),
      )
    : null;

  const resolvedAt =
    resolvedReached && primaryIncident
      ? (primaryIncident.resolvedAt ??
        primaryIncident.closedAt ??
        primaryIncident.updatedAt)
      : null;

  const stageState: Record<
    CitizenLifecycleStage,
    { reached: boolean; reachedAt: string | null }
  > = {
    RECEIVED: { reached: true, reachedAt: receivedAt },
    VERIFIED: { reached: verifiedReached, reachedAt: verifiedAt },
    DISPATCHED: { reached: dispatchedReached, reachedAt: dispatchedAt },
    EN_ROUTE: { reached: enRouteReached, reachedAt: enRouteAt },
    ON_SCENE: { reached: onSceneReached, reachedAt: onSceneAt },
    RESOLVED: { reached: resolvedReached, reachedAt: resolvedAt },
  };

  const stages: CitizenLifecycleStageEntry[] = CITIZEN_LIFECYCLE_STAGES.map(
    (stage) => ({
      stage,
      reached: stageState[stage].reached,
      reachedAt: stageState[stage].reachedAt,
    }),
  );

  const updatedAt = latestTimestamp([
    input.reportUpdatedAt,
    receivedAt,
    primaryIncident?.updatedAt,
    ...relevantDispatches.map((dispatch) => dispatch.updatedAt),
  ]);

  return {
    sosReportId: input.sosReportId,
    sosReference: input.sosReference,
    emergencyType: input.emergencyType,
    peopleCount: input.peopleCount,
    reportedAt: input.reportedAt,
    receivedAt,
    currentStage,
    stages,
    updatedAt,
  };
}
