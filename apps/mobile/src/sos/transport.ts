import { Platform } from 'react-native';

import type { QueueTransportError, SosPayload, TransportResponse } from './types';

export interface SosTransport {
  submit(payload: SosPayload): Promise<TransportResponse>;
}

function apiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  return Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
}

function safeError(
  message: string,
  code: string,
  retriable: boolean,
): QueueTransportError {
  const error = new Error(message) as QueueTransportError;
  error.code = code;
  error.retriable = retriable;
  return error;
}

async function readJson(response: Response): Promise<Record<string, unknown> | undefined> {
  try {
    const value: unknown = await response.json();
    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

export function createHttpSosTransport(
  fetchImpl: typeof fetch = fetch,
  baseUrl = apiBaseUrl(),
): SosTransport {
  return {
    async submit(payload) {
      let response: Response;
      try {
        response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/api/sos`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });
      } catch {
        throw safeError(
          'The report is saved locally and will retry when the connection returns.',
          'NETWORK',
          true,
        );
      }

      const body = await readJson(response);
      if (!response.ok) {
        if (response.status >= 500) {
          throw safeError(
            'The report is saved locally and will retry when the service is available.',
            'SERVER_UNAVAILABLE',
            true,
          );
        }
        throw safeError(
          'The report needs a correction before it can be sent.',
          'VALIDATION',
          false,
        );
      }

      const id = Number(body?.sosReportId ?? body?.id);
      const reference = body?.sosReference ?? body?.reference;
      if (!Number.isSafeInteger(id) || id < 1 || typeof reference !== 'string' || reference.length === 0) {
        throw safeError('The service returned an incomplete report receipt.', 'BAD_RESPONSE', false);
      }

      return { id, reference };
    },
  };
}

export { apiBaseUrl };
