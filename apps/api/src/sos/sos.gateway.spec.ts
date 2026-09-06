import { describe, expect, it, vi } from 'vitest';

import { SosGateway } from './sos.gateway.js';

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
});
