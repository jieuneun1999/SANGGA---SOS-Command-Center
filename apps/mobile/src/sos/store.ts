import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';

import type { QueueRecord, QueueStore } from './types';

const DATABASE_NAME = 'resqcity-sos.db';
const LOCAL_STORAGE_KEY = 'resqcity.sos.queue.v1';

type StoredRow = {
  client_report_id: string;
  payload_json: string;
  status: QueueRecord['status'];
  retry_count: number;
  created_at: string;
  updated_at: string;
  server_id: number | null;
  server_reference: string | null;
  error_code: string | null;
  tracking_proof: string | null;
  tracking_token: string | null;
};

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS sos_queue (
    client_report_id TEXT PRIMARY KEY NOT NULL,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('PENDING', 'SENT', 'ERROR')),
    retry_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    server_id INTEGER,
    server_reference TEXT,
    error_code TEXT,
    tracking_proof TEXT,
    tracking_token TEXT
  );`;

export async function ensureQueueSchema(
  database: Pick<SQLite.SQLiteDatabase, 'execAsync' | 'getAllAsync'>,
): Promise<void> {
  await database.execAsync(CREATE_TABLE_SQL);
  const columns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(sos_queue)');
  const columnNames = new Set(columns.map((column) => column.name.toLowerCase()));
  if (!columnNames.has('tracking_proof')) {
    await database.execAsync('ALTER TABLE sos_queue ADD COLUMN tracking_proof TEXT;');
  }
  if (!columnNames.has('tracking_token')) {
    await database.execAsync('ALTER TABLE sos_queue ADD COLUMN tracking_token TEXT;');
  }
}

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;

async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  databasePromise ??= SQLite.openDatabaseAsync(DATABASE_NAME).then(async (database) => {
    await ensureQueueSchema(database);
    return database;
  });

  try {
    return await databasePromise;
  } catch (error) {
    databasePromise = undefined;
    throw error;
  }
}

function rowToRecord(row: StoredRow): QueueRecord {
  const payload = JSON.parse(row.payload_json) as QueueRecord['payload'];
  const trackingProof =
    typeof row.tracking_proof === 'string' && row.tracking_proof.length > 0
      ? row.tracking_proof
      : typeof payload.trackingProof === 'string' && payload.trackingProof.length > 0
        ? payload.trackingProof
        : undefined;
  const trackingToken =
    typeof row.tracking_token === 'string' && row.tracking_token.length > 0
      ? row.tracking_token
      : undefined;
  return {
    clientReportId: row.client_report_id,
    payload,
    status: row.status,
    retryCount: Number(row.retry_count) || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.server_id === null ? {} : { serverId: Number(row.server_id) }),
    ...(row.server_reference === null
      ? {}
      : { serverReference: row.server_reference }),
    ...(row.error_code === null ? {} : { errorCode: row.error_code }),
    ...(trackingProof ? { trackingProof } : {}),
    ...(trackingToken ? { trackingToken } : {}),
  };
}

async function readNativeRecord(
  database: SQLite.SQLiteDatabase,
  clientReportId: string,
): Promise<QueueRecord | undefined> {
  const row = await database.getFirstAsync<StoredRow>(
    `SELECT client_report_id, payload_json, status, retry_count,
            created_at, updated_at, server_id, server_reference, error_code,
            tracking_proof, tracking_token
       FROM sos_queue
      WHERE client_report_id = ?`,
    [clientReportId],
  );
  return row ? rowToRecord(row) : undefined;
}

async function writeNativeRecord(
  database: SQLite.SQLiteDatabase,
  record: QueueRecord,
): Promise<void> {
  const trackingProof = record.trackingProof ?? record.payload.trackingProof ?? null;
  await database.runAsync(
    `UPDATE sos_queue
        SET payload_json = ?, status = ?, retry_count = ?, created_at = ?,
            updated_at = ?, server_id = ?, server_reference = ?, error_code = ?,
            tracking_proof = ?, tracking_token = ?
      WHERE client_report_id = ?`,
    [
      JSON.stringify(record.payload),
      record.status,
      record.retryCount,
      record.createdAt,
      record.updatedAt,
      record.serverId ?? null,
      record.serverReference ?? null,
      record.errorCode ?? null,
      trackingProof,
      record.trackingToken ?? null,
      record.clientReportId,
    ],
  );
}

function browserStorage(): Storage | undefined {
  if (Platform.OS !== 'web' || typeof globalThis.localStorage === 'undefined') {
    return undefined;
  }
  return globalThis.localStorage;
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

function readBrowserRecords(storage: Storage | undefined): QueueRecord[] {
  if (!storage) {
    return [];
  }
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

function writeBrowserRecords(storage: Storage | undefined, records: QueueRecord[]): void {
  if (!storage) return;
  storage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
}

function createBrowserStore(storage: Storage | undefined): QueueStore {
  // In-memory fallback keeps server rendering and development test harnesses
  // deterministic when a browser storage object is not available. Real web
  // sessions always use localStorage; native sessions use SQLite below.
  let memoryRecords: QueueRecord[] = readBrowserRecords(storage);

  const getRecords = (): QueueRecord[] => (storage ? readBrowserRecords(storage) : memoryRecords);
  const setRecords = (records: QueueRecord[]): void => {
    memoryRecords = records;
    writeBrowserRecords(storage, records);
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

function createNativeStore(): QueueStore {
  return {
    async savePending(record) {
      const database = await getDatabase();
      await database.runAsync(
        `INSERT OR IGNORE INTO sos_queue
          (client_report_id, payload_json, status, retry_count, created_at, updated_at,
           server_id, server_reference, error_code, tracking_proof, tracking_token)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.clientReportId,
          JSON.stringify(record.payload),
          record.status,
          record.retryCount,
          record.createdAt,
          record.updatedAt,
          record.serverId ?? null,
          record.serverReference ?? null,
          record.errorCode ?? null,
          record.trackingProof ?? record.payload.trackingProof ?? null,
          record.trackingToken ?? null,
        ],
      );
      const persisted = await readNativeRecord(database, record.clientReportId);
      if (!persisted) throw new Error('Queue record could not be persisted.');
      return persisted;
    },
    async update(clientReportId, patch) {
      const database = await getDatabase();
      const current = await readNativeRecord(database, clientReportId);
      if (!current) throw new Error('Queue record was not found.');
      const updated: QueueRecord = {
        ...current,
        ...patch,
        updatedAt: patch.updatedAt ?? current.updatedAt,
      };
      await writeNativeRecord(database, updated);
      return updated;
    },
    async listPending() {
      const database = await getDatabase();
      const rows = await database.getAllAsync<StoredRow>(
        `SELECT client_report_id, payload_json, status, retry_count,
                created_at, updated_at, server_id, server_reference, error_code,
                tracking_proof, tracking_token
           FROM sos_queue
          WHERE status = 'PENDING'
          ORDER BY updated_at ASC`,
      );
      return rows.map(rowToRecord);
    },
    async listAll() {
      const database = await getDatabase();
      const rows = await database.getAllAsync<StoredRow>(
        `SELECT client_report_id, payload_json, status, retry_count,
                created_at, updated_at, server_id, server_reference, error_code,
                tracking_proof, tracking_token
           FROM sos_queue
          ORDER BY updated_at DESC`,
      );
      return rows.map(rowToRecord);
    },
  };
}

export function createQueueStore(): QueueStore {
  return Platform.OS === 'web' ? createBrowserStore(browserStorage()) : createNativeStore();
}
