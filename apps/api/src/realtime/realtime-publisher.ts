import {
  Inject,
  Injectable,
  Logger,
  Optional,
  type LoggerService,
} from '@nestjs/common';

import {
  createOperationalEvent,
  isOperationalEventName,
  type OperationalEventEnvelope,
  type OperationalEventInput,
} from './realtime.contract.js';
import { sanitizeOperationalEvent } from './realtime.sanitizer.js';
import {
  OPERATIONAL_EVENT_TRANSPORT,
  REALTIME_LOGGER,
} from './realtime.tokens.js';

export interface OperationalEventTransport {
  publish(event: OperationalEventEnvelope): unknown | Promise<unknown>;
}

@Injectable()
export class CommittedEventPublisher {
  private readonly logger: Pick<LoggerService, 'error'>;

  constructor(
    @Optional()
    @Inject(OPERATIONAL_EVENT_TRANSPORT)
    private readonly transport?: OperationalEventTransport,
    @Optional() @Inject(REALTIME_LOGGER) logger?: Pick<LoggerService, 'error'>,
  ) {
    this.logger = logger ?? new Logger(CommittedEventPublisher.name);
  }

  async publish<TPayload extends Record<string, unknown>>(
    input: OperationalEventInput<TPayload>,
  ): Promise<OperationalEventEnvelope | null> {
    let event: OperationalEventEnvelope;
    try {
      event = sanitizeOperationalEvent(createOperationalEvent(input));
    } catch {
      this.logFailure(input);
      return null;
    }

    if (this.transport) {
      try {
        await Promise.resolve(this.transport.publish(event));
      } catch {
        this.logFailure(event);
      }
    }

    return event;
  }

  private logFailure(input: unknown): void {
    try {
      const metadata = this.safeMetadata(input);
      this.logger.error(
        `Realtime event publication failed event=${metadata.eventName} entityId=${metadata.entityId} correlationId=${metadata.correlationId}`,
      );
    } catch {
      // A logging failure must not turn a committed state change into an API failure.
    }
  }

  private safeMetadata(input: unknown): {
    eventName: string;
    entityId: string;
    correlationId: string;
  } {
    const metadata = {
      eventName: 'unknown',
      entityId: 'invalid',
      correlationId: 'untrusted',
    };

    if (!input || typeof input !== 'object') {
      return metadata;
    }

    const source = input as Record<string, unknown>;
    try {
      if (
        typeof source.eventName === 'string' &&
        isOperationalEventName(source.eventName)
      ) {
        metadata.eventName = source.eventName;
      }
    } catch {
      // Keep the fixed safe fallback.
    }

    try {
      if (
        typeof source.entityId === 'number' &&
        Number.isSafeInteger(source.entityId) &&
        source.entityId > 0
      ) {
        metadata.entityId = String(source.entityId);
      }
    } catch {
      // Keep the fixed safe fallback.
    }

    try {
      if (
        typeof source.correlationId === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          source.correlationId,
        )
      ) {
        metadata.correlationId = source.correlationId;
      }
    } catch {
      // Keep the fixed safe fallback.
    }

    return metadata;
  }
}
