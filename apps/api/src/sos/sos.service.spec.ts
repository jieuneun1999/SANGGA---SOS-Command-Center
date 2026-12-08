import { describe, expect, it, vi } from 'vitest';

import { SosService } from './sos.service.js';

const payload = {
  clientReportId: 'm3-service-001',
  emergencyType: 'MEDICAL',
  peopleCount: 1,
  reportedAt: '2026-09-02T08:00:00.000Z',
  latitude: 14.676,
  longitude: 121.0437,
  gpsAccuracyMeters: 6,
  description: 'A person needs assistance.',
};

const createdReport = {
  sosReportId: 101,
  sosReference: 'SOS-20260902-000101',
  clientReportId: payload.clientReportId,
  emergencyType: payload.emergencyType,
  peopleCount: payload.peopleCount,
  status: 'RECEIVED',
  reportedAt: payload.reportedAt,
  latitude: payload.latitude,
  longitude: payload.longitude,
};

type CreateResult = {
  report: typeof createdReport & { trackingToken?: string };
  created: boolean;
};

type Repository = {
  createReport: (input: typeof payload) => Promise<CreateResult>;
  markVerified: (
    sosReportId: number,
    actorUserId: number,
  ) => Promise<typeof createdReport>;
  getCitizenStatus?: (
    sosReportId: number,
    trackingToken: string,
  ) => Promise<never>;
};

type RealtimePublisher = {
  publish: (eventName: string, payload: unknown) => Promise<void> | void;
};

function makeService(
  repository: Repository,
  publisher: RealtimePublisher,
): SosService {
  return new SosService(repository, publisher);
}

describe('SOS service transaction and event contract', () => {
  it('publishes sos.created only after the repository reports a committed row and strips trackingToken from realtime', async () => {
    let commitObserved = false;
    const reportWithToken = {
      ...createdReport,
      trackingToken: 'citizen-only-tracking-token',
    };
    const repository: Repository = {
      createReport: vi.fn(async () => {
        commitObserved = true;
        return { report: reportWithToken, created: true };
      }),
      markVerified: vi.fn(),
    };
    const publisher: RealtimePublisher = {
      publish: vi.fn(() => {
        expect(commitObserved).toBe(true);
      }),
    };

    const result = await makeService(repository, publisher).createReport(
      payload,
    );

    expect(result).toEqual(reportWithToken);
    expect(repository.createReport).toHaveBeenCalledOnce();
    expect(publisher.publish).toHaveBeenCalledOnce();
    expect(publisher.publish).toHaveBeenCalledWith(
      'sos.created',
      createdReport,
    );
  });

  it('does not publish a phantom event when Oracle persistence fails', async () => {
    const repository: Repository = {
      createReport: vi
        .fn()
        .mockRejectedValue(new Error('Oracle transaction failed')),
      markVerified: vi.fn(),
    };
    const publisher: RealtimePublisher = { publish: vi.fn() };

    await expect(
      makeService(repository, publisher).createReport(payload),
    ).rejects.toThrow('Oracle transaction failed');
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('returns the same identity for an idempotent retry without duplicating sos.created', async () => {
    const repository: Repository = {
      createReport: vi
        .fn<Repository['createReport']>()
        .mockResolvedValueOnce({ report: createdReport, created: true })
        .mockResolvedValueOnce({ report: createdReport, created: false }),
      markVerified: vi.fn(),
    };
    const publisher: RealtimePublisher = { publish: vi.fn() };
    const service = makeService(repository, publisher);

    const first = await service.createReport(payload);
    const retry = await service.createReport(payload);

    expect(retry).toEqual(first);
    expect(retry.sosReportId).toBe(first.sosReportId);
    expect(repository.createReport).toHaveBeenCalledTimes(2);
    expect(publisher.publish).toHaveBeenCalledTimes(1);
  });

  it('marks a report verified before publishing sos.updated', async () => {
    let commitObserved = false;
    const verifiedReport = { ...createdReport, status: 'VERIFIED' };
    const repository: Repository = {
      createReport: vi.fn(),
      markVerified: vi.fn(async () => {
        commitObserved = true;
        return verifiedReport;
      }),
    };
    const publisher: RealtimePublisher = {
      publish: vi.fn(() => {
        expect(commitObserved).toBe(true);
      }),
    };

    const result = await makeService(repository, publisher).acknowledge(101, 7);

    expect(result).toEqual(verifiedReport);
    expect(repository.markVerified).toHaveBeenCalledWith(101, 7);
    expect(publisher.publish).toHaveBeenCalledWith(
      'sos.updated',
      verifiedReport,
    );
  });

  it('does not publish sos.updated when acknowledgement persistence fails', async () => {
    const repository: Repository = {
      createReport: vi.fn(),
      markVerified: vi
        .fn()
        .mockRejectedValue(new Error('acknowledgement failed')),
    };
    const publisher: RealtimePublisher = { publish: vi.fn() };

    await expect(
      makeService(repository, publisher).acknowledge(101, 7),
    ).rejects.toThrow('acknowledgement failed');
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('requires a positive server-derived actor before acknowledgement', async () => {
    const repository: Repository = {
      createReport: vi.fn(),
      markVerified: vi.fn(),
    };
    const publisher: RealtimePublisher = { publish: vi.fn() };

    await expect(
      makeService(repository, publisher).acknowledge(101, 0),
    ).rejects.toMatchObject({ status: 401 });
    expect(repository.markVerified).not.toHaveBeenCalled();
    expect(publisher.publish).not.toHaveBeenCalled();
  });
});
