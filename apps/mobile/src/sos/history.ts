import { CITIZEN_LIFECYCLE_STAGES, type CitizenLifecycleStage, type QueueRecord } from './types';

export type ReportProgress =
  | 'PENDING'
  | 'ERROR'
  | 'SUBMITTED'
  | CitizenLifecycleStage;

const PROGRESS_RANK: Record<ReportProgress, number> = {
  PENDING: 0,
  ERROR: 0,
  SUBMITTED: 1,
  RECEIVED: 2,
  VERIFIED: 3,
  DISPATCHED: 4,
  EN_ROUTE: 5,
  ON_SCENE: 6,
  RESOLVED: 7,
};

export function reportProgressRank(progress: ReportProgress): number {
  return PROGRESS_RANK[progress];
}

export function maxReportProgress(
  left: ReportProgress,
  right: ReportProgress,
): ReportProgress {
  return PROGRESS_RANK[right] > PROGRESS_RANK[left] ? right : left;
}

export function normalizeCitizenStage(
  observedStatus?: string | null,
): CitizenLifecycleStage | null {
  const normalized = observedStatus?.trim().toUpperCase();
  if (!normalized) return null;
  if (normalized === 'ACKNOWLEDGED') return 'VERIFIED';
  if (normalized === 'CLOSED') return 'RESOLVED';
  return (CITIZEN_LIFECYCLE_STAGES as readonly string[]).includes(normalized)
    ? (normalized as CitizenLifecycleStage)
    : null;
}

/** Keep a stable newest-first view even when a store implementation returns insertion order. */
export function sortQueueHistory(records: QueueRecord[]): QueueRecord[] {
  return [...records].sort((left, right) => {
    const byUpdated = right.updatedAt.localeCompare(left.updatedAt);
    return byUpdated !== 0
      ? byUpdated
      : right.createdAt.localeCompare(left.createdAt);
  });
}

/** Recover the most recent server-backed report after app restart. */
export function selectNewestSentRecord(records: QueueRecord[]): QueueRecord | null {
  return sortQueueHistory(records).find((record) => record.status === 'SENT') ?? null;
}

/** Map only states backed by local persistence or the citizen report-status read model. */
export function getReportProgress(
  record: Pick<QueueRecord, 'status'>,
  observedStatus?: string | null,
): ReportProgress {
  if (record.status === 'ERROR') return 'ERROR';
  if (record.status === 'PENDING') return 'PENDING';

  return normalizeCitizenStage(observedStatus) ?? 'SUBMITTED';
}
