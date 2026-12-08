import { describe, expect, it, vi } from 'vitest';
import { ensureQueueSchema } from './store';

vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-sqlite', () => ({}));

describe('mobile SQLite queue schema migration guard', () => {
  it('adds tracking_proof and tracking_token columns when migrating an existing sos_queue table', async () => {
    const execAsync = vi.fn(async () => undefined);
    const getAllAsync = vi.fn(async () => [
      { name: 'client_report_id' },
      { name: 'payload_json' },
      { name: 'status' },
      { name: 'retry_count' },
      { name: 'created_at' },
      { name: 'updated_at' },
      { name: 'server_id' },
      { name: 'server_reference' },
      { name: 'error_code' },
    ]);

    await ensureQueueSchema({ execAsync, getAllAsync });

    expect(getAllAsync).toHaveBeenCalledWith('PRAGMA table_info(sos_queue)');
    expect(execAsync).toHaveBeenCalledWith('ALTER TABLE sos_queue ADD COLUMN tracking_proof TEXT;');
    expect(execAsync).toHaveBeenCalledWith('ALTER TABLE sos_queue ADD COLUMN tracking_token TEXT;');
  });

  it('skips ALTER TABLE statements when columns are already present', async () => {
    const execAsync = vi.fn(async () => undefined);
    const getAllAsync = vi.fn(async () => [
      { name: 'client_report_id' },
      { name: 'tracking_proof' },
      { name: 'tracking_token' },
    ]);

    await ensureQueueSchema({ execAsync, getAllAsync });

    expect(execAsync).toHaveBeenCalledTimes(1);
  });
});
