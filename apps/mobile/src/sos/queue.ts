import type {
  QueueRecord,
  QueueStore,
  QueueTransportError,
  SosPayload,
  TransportResponse,
} from './types';

export interface SosQueueCoordinator {
  submit(payload: SosPayload): Promise<QueueRecord>;
  retryPending(): Promise<QueueRecord[]>;
}

export interface SosQueueDependencies {
  clock: () => string;
  idFactory: () => string;
  store: QueueStore;
  transport: {
    submit(payload: SosPayload): Promise<TransportResponse>;
  };
}

function errorDetails(error: unknown): { retriable: boolean; code: string } {
  const candidate = error as QueueTransportError | undefined;
  const code =
    typeof candidate?.code === 'string' && candidate.code.length > 0
      ? candidate.code
      : 'SUBMISSION_FAILED';
  return { retriable: candidate?.retriable === true, code };
}

/**
 * Coordinates the durable-before-network SOS invariant. The store owns
 * idempotent local persistence; the transport owns HTTP classification.
 */
export function createSosQueueCoordinator(
  dependencies: SosQueueDependencies,
): SosQueueCoordinator {
  const { clock, idFactory, store, transport } = dependencies;

  async function submit(payload: SosPayload): Promise<QueueRecord> {
    const clientReportId =
      typeof payload.clientReportId === 'string' && payload.clientReportId.length > 0
        ? payload.clientReportId
        : idFactory();
    const normalizedPayload = { ...payload, clientReportId };
    const now = clock();
    const candidate: QueueRecord = {
      clientReportId,
      payload: normalizedPayload,
      status: 'PENDING',
      retryCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    // savePending returns the existing row when the same key is retried. This
    // is intentionally awaited before transport so a crash cannot lose input.
    const persisted = await store.savePending(candidate);

    try {
      const response = await transport.submit(normalizedPayload);
      return await store.update(clientReportId, {
        status: 'SENT',
        serverId: response.id,
        serverReference: response.reference,
        errorCode: undefined,
        updatedAt: clock(),
      });
    } catch (error) {
      const details = errorDetails(error);
      return await store.update(clientReportId, {
        status: details.retriable ? 'PENDING' : 'ERROR',
        retryCount: details.retriable ? persisted.retryCount + 1 : persisted.retryCount,
        errorCode: details.code,
        updatedAt: clock(),
      });
    }
  }

  async function retryPending(): Promise<QueueRecord[]> {
    const pending = await store.listPending();
    const results: QueueRecord[] = [];
    for (const record of pending) {
      results.push(await submit(record.payload));
    }
    return results;
  }

  return { submit, retryPending };
}

export function createClientReportId(): string {
  const runtimeCrypto = globalThis.crypto;
  if (runtimeCrypto && typeof runtimeCrypto.randomUUID === 'function') {
    return runtimeCrypto.randomUUID();
  }

  return `resqcity-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
