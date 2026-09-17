import { Inject, Injectable, Optional } from '@nestjs/common';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server } from 'socket.io';

import type { OperationalEventEnvelope } from '../realtime/realtime.contract.js';
import { SOS_EMITTER } from './sos.tokens.js';
import type {
  RealtimePublisher,
  SosEventName,
  SosReport,
} from './sos.types.js';

export interface RealtimeEmitter {
  emit(
    eventName: SosEventName | OperationalEventEnvelope['eventName'],
    payload: Record<string, unknown>,
  ): unknown;
}

const PUBLIC_REPORT_KEYS = [
  'sosReportId',
  'sosReference',
  'clientReportId',
  'emergencyType',
  'peopleCount',
  'description',
  'status',
  'reportedAt',
  'receivedAt',
  'gpsAccuracyMeters',
  'connectivityCode',
  'transportCode',
  'latitude',
  'longitude',
  'barangayId',
  'barangayDisplayName',
  'districtNo',
  'deviceId',
] as const;

export function getLocalCorsOrigins(
  environment: NodeJS.ProcessEnv = process.env,
): string[] {
  const defaultOrigins = ['http://localhost:3001', 'http://localhost:8081'];
  const configured =
    environment.RESQCITY_CORS_ORIGINS ?? environment.CORS_ORIGINS ?? '';
  const origins = configured
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) =>
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin),
    );

  return [...new Set(origins.length > 0 ? origins : defaultOrigins)];
}

function publicReport(report: SosReport): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const key of PUBLIC_REPORT_KEYS) {
    const value = report[key];
    if (value !== undefined) {
      payload[key] = value;
    }
  }
  return payload;
}

@Injectable()
@WebSocketGateway({ cors: { origin: getLocalCorsOrigins() } })
export class SosGateway implements RealtimePublisher {
  @WebSocketServer()
  private server?: Server;

  constructor(
    @Optional()
    @Inject(SOS_EMITTER)
    private readonly injectedEmitter?: RealtimeEmitter,
  ) {}

  publish(eventName: SosEventName, report: SosReport): void;
  publish(event: OperationalEventEnvelope): void | Promise<void>;
  publish(
    eventNameOrEnvelope: SosEventName | OperationalEventEnvelope,
    report?: SosReport,
  ): void | Promise<void> {
    if (typeof eventNameOrEnvelope !== 'string') {
      return this.publishOperational(eventNameOrEnvelope);
    }

    if (!report) {
      return;
    }

    const emitter = this.injectedEmitter ?? this.server;
    if (!emitter) {
      return;
    }
    emitter.emit(eventNameOrEnvelope, publicReport(report));
  }

  publishOperational(event: OperationalEventEnvelope): void | Promise<void> {
    const emitter = this.injectedEmitter ?? this.server;
    if (!emitter) {
      return;
    }
    const result = emitter.emit(event.eventName, event);
    if (
      typeof result === 'object' &&
      result !== null &&
      'then' in result &&
      typeof result.then === 'function'
    ) {
      return Promise.resolve(result as PromiseLike<unknown>).then(
        () => undefined,
      );
    }
  }

  publishCreated(report: SosReport): void {
    this.publish('sos.created', report);
  }

  publishUpdated(report: SosReport): void {
    this.publish('sos.updated', report);
  }
}
