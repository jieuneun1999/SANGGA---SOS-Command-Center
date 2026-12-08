import {
  Inject,
  Injectable,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import {
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

import { AuthService } from '../auth/auth.service.js';
import type { AuthenticatedActor } from '../auth/auth.types.js';
import { SessionRevocationService } from '../auth/session-revocation.service.js';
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

const STAFF_ROOM = 'staff:operations';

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

function extractSocketToken(client: Socket): string | null {
  const authToken = (
    client.handshake?.auth as Record<string, unknown> | undefined
  )?.token;
  if (typeof authToken === 'string') {
    const trimmed = authToken.trim();
    const bearerMatch = /^Bearer\s+(\S+)$/i.exec(trimmed);
    if (bearerMatch) {
      return bearerMatch[1];
    }
    if (trimmed.length > 0 && !/\s/.test(trimmed)) {
      return trimmed;
    }
  }

  const authorization = client.handshake?.headers?.authorization;
  const rawHeader = Array.isArray(authorization)
    ? authorization[0]
    : authorization;
  if (typeof rawHeader === 'string') {
    const match = /^Bearer\s+(\S+)$/i.exec(rawHeader.trim());
    if (match) {
      return match[1];
    }
  }

  return null;
}

@Injectable()
@WebSocketGateway({ cors: { origin: getLocalCorsOrigins() } })
export class SosGateway
  implements
    RealtimePublisher,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleDestroy
{
  @WebSocketServer()
  private server?: Server;

  private readonly userSockets = new Map<number, Set<Socket>>();
  private readonly unregisterRevocation?: () => void;

  constructor(
    @Optional()
    @Inject(SOS_EMITTER)
    private readonly injectedEmitter?: RealtimeEmitter,
    @Optional()
    private readonly authService?: AuthService,
    @Optional()
    sessionRevocation?: SessionRevocationService,
  ) {
    this.unregisterRevocation = sessionRevocation?.registerDisconnectHandler(
      (userId) => this.disconnectUser(userId),
    );
  }

  onModuleDestroy(): void {
    this.unregisterRevocation?.();
    this.userSockets.clear();
  }

  async handleConnection(client: Socket): Promise<void> {
    const token = extractSocketToken(client);
    if (!token || !this.authService) {
      client.disconnect(true);
      return;
    }

    try {
      const user = await this.authService.authenticateToken(token);
      if (client.connected === false) {
        return;
      }

      const data = (client.data ??= {}) as { user?: AuthenticatedActor };
      data.user = user;

      const sockets = this.userSockets.get(user.userId) ?? new Set<Socket>();
      sockets.add(client);
      this.userSockets.set(user.userId, sockets);

      if (typeof client.join === 'function') {
        await client.join(STAFF_ROOM);
      }
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const userId = (client.data as { user?: AuthenticatedActor } | undefined)
      ?.user?.userId;
    if (typeof userId !== 'number') {
      return;
    }

    const sockets = this.userSockets.get(userId);
    if (!sockets) {
      return;
    }
    sockets.delete(client);
    if (sockets.size === 0) {
      this.userSockets.delete(userId);
    }
  }

  disconnectUser(userId: number): void {
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return;
    }

    const tracked = this.userSockets.get(userId);
    if (tracked) {
      for (const socket of Array.from(tracked)) {
        socket.disconnect(true);
      }
      this.userSockets.delete(userId);
    }

    const liveSockets = this.server?.sockets?.sockets;
    if (liveSockets && typeof liveSockets.values === 'function') {
      for (const socket of liveSockets.values()) {
        const socketUserId = (
          socket.data as { user?: AuthenticatedActor } | undefined
        )?.user?.userId;
        if (socketUserId === userId) {
          socket.disconnect(true);
        }
      }
    }
  }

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

    this.emitToStaff(eventNameOrEnvelope, publicReport(report));
  }

  publishOperational(event: OperationalEventEnvelope): void | Promise<void> {
    const result = this.emitToStaff(event.eventName, event);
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

  private emitToStaff(
    eventName: SosEventName | OperationalEventEnvelope['eventName'],
    payload: Record<string, unknown>,
  ): unknown {
    if (this.injectedEmitter) {
      return this.injectedEmitter.emit(eventName, payload);
    }
    if (!this.server) {
      return undefined;
    }
    if (
      'to' in this.server &&
      typeof (this.server as { to?: unknown }).to === 'function'
    ) {
      return this.server.to(STAFF_ROOM).emit(eventName, payload);
    }
    return this.server.emit(eventName, payload);
  }
}
