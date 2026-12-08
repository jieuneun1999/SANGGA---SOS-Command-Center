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

const TRACKING_PROOF_MIN_LENGTH = 16;
const TRACKING_PROOF_MAX_LENGTH = 128;

function validTrackingProof(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (trimmed.length < TRACKING_PROOF_MIN_LENGTH || trimmed.length > TRACKING_PROOF_MAX_LENGTH) {
    return undefined;
  }
  return trimmed;
}

export function createTrackingProof(): string {
  const runtimeCrypto = globalThis.crypto;
  if (runtimeCrypto && typeof runtimeCrypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(24);
    runtimeCrypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  if (runtimeCrypto && typeof runtimeCrypto.randomUUID === 'function') {
    return `${runtimeCrypto.randomUUID()}${runtimeCrypto.randomUUID()}`.replace(/-/g, '');
  }
  let fallback = '';
  while (fallback.length < 48) {
    fallback += Math.random().toString(16).slice(2);
  }
  return fallback.slice(0, 48);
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
    const initialProof = validTrackingProof(payload.trackingProof) ?? createTrackingProof();
    const normalizedPayload: SosPayload = {
      ...payload,
      clientReportId,
      trackingProof: initialProof,
    };
    const now = clock();
    const candidate: QueueRecord = {
      clientReportId,
      payload: normalizedPayload,
      status: 'PENDING',
      retryCount: 0,
      createdAt: now,
      updatedAt: now,
      trackingProof: initialProof,
    };

    // savePending returns the existing row when the same key is retried. This
    // is intentionally awaited before transport so a crash cannot lose input.
    const persisted = await store.savePending(candidate);
    const effectiveProof =
      validTrackingProof(persisted.payload.trackingProof) ??
      validTrackingProof(persisted.trackingProof) ??
      initialProof;
    const transportPayload: SosPayload =
      persisted.payload.trackingProof === effectiveProof
        ? persisted.payload
        : {
            ...persisted.payload,
            clientReportId,
            trackingProof: effectiveProof,
          };

    try {
      const response = await transport.submit(transportPayload);
      const nextToken =
        typeof response.trackingToken === 'string' && response.trackingToken.trim().length > 0
          ? response.trackingToken.trim()
          : persisted.trackingToken;
      return await store.update(clientReportId, {
        payload: transportPayload,
        status: 'SENT',
        serverId: response.id,
        serverReference: response.reference,
        errorCode: undefined,
        trackingProof: effectiveProof,
        trackingToken: nextToken,
        updatedAt: clock(),
      });
    } catch (error) {
      const details = errorDetails(error);
      return await store.update(clientReportId, {
        payload: transportPayload,
        status: details.retriable ? 'PENDING' : 'ERROR',
        retryCount: details.retriable ? persisted.retryCount + 1 : persisted.retryCount,
        errorCode: details.code,
        trackingProof: effectiveProof,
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
