import type { QueueRecord } from './types';

export type ReportProgress = 'PENDING' | 'ERROR' | 'SUBMITTED' | 'RECEIVED' | 'VERIFIED';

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

/** Map only states backed by local persistence or the operations read model. */
export function getReportProgress(
  record: Pick<QueueRecord, 'status'>,
  observedStatus?: string | null,
): ReportProgress {
  if (record.status === 'ERROR') return 'ERROR';
  if (record.status === 'PENDING') return 'PENDING';

  const normalized = observedStatus?.trim().toUpperCase();
  if (normalized === 'VERIFIED' || normalized === 'ACKNOWLEDGED' || normalized === 'CLOSED') {
    return 'VERIFIED';
  }
  if (normalized === 'RECEIVED') return 'RECEIVED';
  return 'SUBMITTED';
}
