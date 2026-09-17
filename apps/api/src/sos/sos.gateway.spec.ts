import { describe, expect, it, vi } from 'vitest';

import { SosGateway } from './sos.gateway.js';
import type { OperationalEventEnvelope } from '../realtime/realtime.contract.js';

const report = {
  sosReportId: 101,
  sosReference: 'SOS-20260902-000101',
  clientReportId: 'm3-gateway-001',
  emergencyType: 'FIRE',
  peopleCount: 3,
  status: 'RECEIVED',
  reportedAt: '2026-09-02T08:00:00.000Z',
  latitude: 14.676,
  longitude: 121.0437,
  barangayId: 12,
  districtNo: 4,
  description: 'Smoke near the school gate.',
};

describe('SOS realtime gateway contract', () => {
  it('publishes a stable sos.created payload with no transport or credential details', () => {
    const emitter = { emit: vi.fn() };
    const gateway = new SosGateway(emitter);

    gateway.publishCreated(report);

    expect(emitter.emit).toHaveBeenCalledOnce();
    expect(emitter.emit).toHaveBeenCalledWith(
      'sos.created',
      expect.objectContaining({
        sosReportId: 101,
        sosReference: report.sosReference,
        clientReportId: report.clientReportId,
        emergencyType: 'FIRE',
        peopleCount: 3,
        status: 'RECEIVED',
        reportedAt: report.reportedAt,
        latitude: report.latitude,
        longitude: report.longitude,
      }),
    );

    const [, payload] = emitter.emit.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ];
    expect(Object.keys(payload)).not.toEqual(
      expect.arrayContaining([
        'password',
        'token',
        'secret',
        'connectionString',
        'databaseUrl',
        'privateKey',
      ]),
    );
  });

  it('publishes sos.updated with the same stable identity and updated status', () => {
    const emitter = { emit: vi.fn() };
    const gateway = new SosGateway(emitter);
    const updated = { ...report, status: 'VERIFIED' };

    gateway.publishUpdated(updated);

    expect(emitter.emit).toHaveBeenCalledWith(
      'sos.updated',
      expect.objectContaining({
        sosReportId: report.sosReportId,
        sosReference: report.sosReference,
        status: 'VERIFIED',
      }),
    );
    expect(JSON.stringify(emitter.emit.mock.calls[0])).not.toMatch(
      /password|token|secret|connectionString|privateKey/i,
    );
  });

  it('transports committed operational envelopes through the same Socket.IO gateway', () => {
    const emitter = { emit: vi.fn() };
    const gateway = new SosGateway(emitter);
    const event: OperationalEventEnvelope = {
      eventId: 'e3d7a9d0-8c49-4f00-ae4e-df5cb7a1c9b5',
      eventName: 'incident.updated',
      occurredAt: '2026-09-14T00:00:00.000Z',
      correlationId: '191d2e4e-81cc-4bb9-a9b8-d7d5cba8d49f',
      entityId: 44,
      updatedAt: '2026-09-14T00:00:00.000Z',
      payload: { status: 'ACTIVE' },
    };

    gateway.publishOperational(event);

    expect(emitter.emit).toHaveBeenCalledWith('incident.updated', event);
  });
});
