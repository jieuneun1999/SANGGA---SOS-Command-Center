import type { QueueRecord, QueueStore } from './types';

const LOCAL_STORAGE_KEY = 'resqcity.sos.queue.v1';

function browserStorage(): Storage | undefined {
  return typeof globalThis.localStorage === 'undefined' ? undefined : globalThis.localStorage;
}

function normalizeBrowserRecord(record: QueueRecord): QueueRecord {
  const trackingProof =
    typeof record.trackingProof === 'string' && record.trackingProof.length > 0
      ? record.trackingProof
      : typeof record.payload?.trackingProof === 'string' && record.payload.trackingProof.length > 0
        ? record.payload.trackingProof
        : undefined;
  const trackingToken =
    typeof record.trackingToken === 'string' && record.trackingToken.length > 0
      ? record.trackingToken
      : undefined;
  return {
    ...record,
    ...(trackingProof ? { trackingProof } : {}),
    ...(trackingToken ? { trackingToken } : {}),
  };
}

function readRecords(storage: Storage | undefined): QueueRecord[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as QueueRecord[]).map(normalizeBrowserRecord)
      : [];
  } catch {
    return [];
  }
}

function writeRecords(storage: Storage | undefined, records: QueueRecord[]): void {
  if (!storage) return;
  storage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
}

export function createQueueStore(): QueueStore {
  const storage = browserStorage();
  let memoryRecords: QueueRecord[] = readRecords(storage);
  const getRecords = () => (storage ? readRecords(storage) : memoryRecords);
  const setRecords = (records: QueueRecord[]) => {
    memoryRecords = records;
    writeRecords(storage, records);
  };

  return {
    async savePending(record) {
      const records = getRecords();
      const existing = records.find((candidate) => candidate.clientReportId === record.clientReportId);
      if (existing) return existing;
      setRecords([...records, record]);
      return record;
    },
    async update(clientReportId, patch) {
      const records = getRecords();
      const index = records.findIndex((record) => record.clientReportId === clientReportId);
      if (index < 0) throw new Error('Queue record was not found.');
      const current = records[index];
      const updated: QueueRecord = {
        ...current,
        ...patch,
        updatedAt: patch.updatedAt ?? current.updatedAt,
      };
      const next = [...records];
      next[index] = updated;
      setRecords(next);
      return updated;
    },
    async listPending() {
      return getRecords().filter((record) => record.status === 'PENDING');
    },
    async listAll() {
      return [...getRecords()].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    },
  };
}
