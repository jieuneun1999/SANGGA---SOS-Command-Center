import {
  CITIZEN_LIFECYCLE_STAGES,
  type CitizenLifecycleStage,
  type CitizenLifecycleStageEntry,
  type CitizenReportStatusResponse,
} from './types';
import { resolveApiOrigin } from './api-origin';

export type OperationsRuntimePlatform = 'android' | 'ios' | 'web' | 'windows' | 'macos';

export class CitizenStatusError extends Error {
  readonly code: 'MISSING_TOKEN' | 'NOT_FOUND' | 'UNAVAILABLE' | 'BAD_RESPONSE';

  constructor(
    message: string,
    code: 'MISSING_TOKEN' | 'NOT_FOUND' | 'UNAVAILABLE' | 'BAD_RESPONSE',
  ) {
    super(message);
    this.name = 'CitizenStatusError';
    this.code = code;
  }
}

const STAGE_ORDER: Record<CitizenLifecycleStage, number> = {
  RECEIVED: 0,
  VERIFIED: 1,
  DISPATCHED: 2,
  EN_ROUTE: 3,
  ON_SCENE: 4,
  RESOLVED: 5,
};

function defaultApiBaseUrl(platform?: OperationsRuntimePlatform): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return resolveApiOrigin(configured.replace(/\/$/, ''));
  const browserLooksAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
  if (platform === 'android' || browserLooksAndroid) return 'http://10.0.2.2:3000';
  return 'http://localhost:3000';
}

export function operationsApiBaseUrl(platform?: OperationsRuntimePlatform): string {
  return defaultApiBaseUrl(platform);
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function asStage(value: unknown): CitizenLifecycleStage | null {
  const raw = asString(value)?.toUpperCase();
  if (!raw) return null;
  if (raw === 'ACKNOWLEDGED') return 'VERIFIED';
  if (raw === 'CLOSED') return 'RESOLVED';
  return (CITIZEN_LIFECYCLE_STAGES as readonly string[]).includes(raw)
    ? (raw as CitizenLifecycleStage)
    : null;
}

function normalizeStages(
  rawStages: unknown,
  currentStage: CitizenLifecycleStage,
  receivedAt: string | null,
): CitizenLifecycleStageEntry[] {
  const byStage = new Map<CitizenLifecycleStage, CitizenLifecycleStageEntry>();
  if (Array.isArray(rawStages)) {
    for (const item of rawStages) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const entry = item as Record<string, unknown>;
      const stage = asStage(entry.stage);
      if (!stage) continue;
      const reachedAt = asString(entry.reachedAt);
      const reached = entry.reached === true;
      byStage.set(stage, {
        stage,
        reached,
        reachedAt: reached ? reachedAt : null,
      });
    }
  }

  const currentRank = STAGE_ORDER[currentStage];
  return CITIZEN_LIFECYCLE_STAGES.map((stage) => {
    const existing = byStage.get(stage);
    const rank = STAGE_ORDER[stage];
    const reached = existing ? existing.reached || rank <= currentRank : rank <= currentRank;
    const reachedAt =
      existing?.reachedAt ?? (stage === 'RECEIVED' && reached ? receivedAt : null);
    return {
      stage,
      reached,
      reachedAt: reached ? reachedAt : null,
    };
  });
}

export function parseCitizenReportStatusResponse(value: unknown): CitizenReportStatusResponse | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const sosReportId = Number(body.sosReportId);
  const sosReference = asString(body.sosReference);
  const currentStage = asStage(body.currentStage);
  if (!Number.isSafeInteger(sosReportId) || sosReportId < 1 || !sosReference || !currentStage) {
    return null;
  }

  const peopleCountRaw = Number(body.peopleCount);
  const peopleCount =
    Number.isFinite(peopleCountRaw) && peopleCountRaw > 0 ? Math.trunc(peopleCountRaw) : 1;
  const receivedAt = asString(body.receivedAt);

  return {
    sosReportId,
    sosReference,
    emergencyType: asString(body.emergencyType),
    peopleCount,
    reportedAt: asString(body.reportedAt),
    receivedAt,
    currentStage,
    stages: normalizeStages(body.stages, currentStage, receivedAt),
    updatedAt: asString(body.updatedAt),
  };
}

/**
 * Prevents out-of-order or delayed polling responses from regressing a report
 * stage or erasing previously confirmed lifecycle timestamps (F02).
 */
export function mergeCitizenReportStatus(
  previous: CitizenReportStatusResponse | null,
  incoming: CitizenReportStatusResponse,
): CitizenReportStatusResponse {
  if (!previous || previous.sosReportId !== incoming.sosReportId) {
    return incoming;
  }

  const previousRank = STAGE_ORDER[previous.currentStage];
  const incomingRank = STAGE_ORDER[incoming.currentStage];
  const currentStage = incomingRank >= previousRank ? incoming.currentStage : previous.currentStage;
  const effectiveRank = STAGE_ORDER[currentStage];

  const prevStageMap = new Map(previous.stages.map((entry) => [entry.stage, entry]));
  const nextStageMap = new Map(incoming.stages.map((entry) => [entry.stage, entry]));

  const stages = CITIZEN_LIFECYCLE_STAGES.map((stage) => {
    const prevEntry = prevStageMap.get(stage);
    const nextEntry = nextStageMap.get(stage);
    const reached =
      prevEntry?.reached === true ||
      nextEntry?.reached === true ||
      STAGE_ORDER[stage] <= effectiveRank;
    const reachedAt = prevEntry?.reachedAt ?? nextEntry?.reachedAt ?? null;
    return {
      stage,
      reached,
      reachedAt: reached ? reachedAt : null,
    };
  });

  return {
    ...previous,
    ...incoming,
    currentStage,
    receivedAt: incoming.receivedAt ?? previous.receivedAt,
    reportedAt: incoming.reportedAt ?? previous.reportedAt,
    updatedAt: incomingRank >= previousRank ? incoming.updatedAt ?? previous.updatedAt : previous.updatedAt,
    stages,
  };
}

export async function fetchCitizenReportStatus(
  serverId: number | string,
  trackingToken: string,
  fetchImpl: typeof fetch = fetch,
  baseUrl = defaultApiBaseUrl(),
): Promise<CitizenReportStatusResponse> {
  const token = trackingToken.trim();
  if (!token) {
    throw new CitizenStatusError(
      'Status tracking unavailable for this legacy local entry.',
      'MISSING_TOKEN',
    );
  }

  const numericId = Number(serverId);
  if (!Number.isSafeInteger(numericId) || numericId < 1) {
    throw new CitizenStatusError(
      'Report status reference is unavailable.',
      'NOT_FOUND',
    );
  }

  let response: Response;
  try {
    response = await fetchImpl(
      `${baseUrl.replace(/\/$/, '')}/api/sos/${encodeURIComponent(String(numericId))}/status`,
      {
        headers: {
          Accept: 'application/json',
          'X-SOS-Tracking-Token': token,
        },
      },
    );
  } catch {
    throw new CitizenStatusError(
      'Report status is temporarily unavailable.',
      'UNAVAILABLE',
    );
  }

  if (response.status === 404) {
    throw new CitizenStatusError(
      'Status tracking is unavailable for this entry.',
      'NOT_FOUND',
    );
  }

  if (!response.ok) {
    throw new CitizenStatusError(
      'Report status is temporarily unavailable.',
      'UNAVAILABLE',
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new CitizenStatusError(
      'Report status returned an unreadable response.',
      'BAD_RESPONSE',
    );
  }

  const parsed = parseCitizenReportStatusResponse(body);
  if (!parsed) {
    throw new CitizenStatusError(
      'Report status returned an unreadable response.',
      'BAD_RESPONSE',
    );
  }

  return parsed;
}
