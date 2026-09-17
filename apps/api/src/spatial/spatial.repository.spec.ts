import { describe, expect, it, vi } from 'vitest';

import {
  HOSPITAL_CANDIDATES_SQL,
  NEARBY_INCIDENTS_SQL,
  NEARBY_REPORTS_SQL,
  RESOLVE_BARANGAY_SQL,
  SUITABLE_EVACUATION_SQL,
  SUITABLE_TEAMS_SQL,
  OracleSpatialRepository,
} from './spatial.repository.js';

type ExecuteResult = { rows?: Array<Record<string, unknown>> };
type Execute = (
  sql: string,
  binds: Record<string, unknown> | readonly unknown[],
  options?: { outFormat?: number },
) => Promise<ExecuteResult>;

function repositoryWithRows(rows: Array<Record<string, unknown>[]>) {
  const execute = vi.fn<Execute>(async () => ({ rows: rows.shift() ?? [] }));
  const close = vi.fn().mockResolvedValue(undefined);
  const repository = new OracleSpatialRepository({
    getConnection: vi.fn().mockResolvedValue({
      execute,
      close,
      commit: vi.fn(),
      rollback: vi.fn(),
    }),
  } as never);
  return { repository, execute, close };
}

describe('Oracle Spatial repository', () => {
  it('uses indexed Oracle operators for every geographic decision', () => {
    expect(RESOLVE_BARANGAY_SQL).toMatch(/SDO_RELATE/);
    expect(NEARBY_REPORTS_SQL).toMatch(/SDO_WITHIN_DISTANCE/);
    expect(NEARBY_INCIDENTS_SQL).toMatch(/SDO_WITHIN_DISTANCE/);
    expect(SUITABLE_TEAMS_SQL).toMatch(/SDO_NN/);
    expect(HOSPITAL_CANDIDATES_SQL).toMatch(/SDO_NN/);
    expect(SUITABLE_EVACUATION_SQL).toMatch(/SDO_NN/);
    expect(NEARBY_REPORTS_SQL).toMatch(/INDEX\(s\s+RQC_M7_SOS_LOCATION_SX\)/);
    expect(NEARBY_INCIDENTS_SQL).toMatch(
      /INDEX\(i\s+RQC_M7_INCIDENTS_LOCATION_SX\)/,
    );
    expect(SUITABLE_TEAMS_SQL).toMatch(
      /ORDERED\s+INDEX\(t\s+RQC_M7_TEAMS_LOCATION_SX\)/,
    );
    expect(HOSPITAL_CANDIDATES_SQL).toMatch(
      /ORDERED\s+INDEX\(h\s+RQC_M7_HOSPITALS_LOCATION_SX\)/,
    );
    expect(SUITABLE_EVACUATION_SQL).toMatch(
      /ORDERED\s+INDEX\(e\s+RQC_M7_EVC_LOCATION_SX\)/,
    );
  });

  it('counts incident links from the persisted incident-report link table', () => {
    expect(NEARBY_INCIDENTS_SQL).toContain(
      'RESQCITY_APP.INCIDENT_REPORT_LINKS',
    );
    expect(NEARBY_INCIDENTS_SQL).not.toContain(
      'RESQCITY_APP.INCIDENT_SOS_REPORTS',
    );
  });

  it('returns an explicit no-boundary state without attempting containment', async () => {
    const { repository, execute, close } = repositoryWithRows([
      [{ boundaryCount: 0 }],
    ]);
    await expect(
      repository.resolveBarangay({ latitude: 14.67, longitude: 121.04 }),
    ).resolves.toEqual({
      matchStatus: 'NO_BOUNDARY_DATA',
      barangayId: null,
      barangayDisplayName: null,
      districtNo: null,
    });
    expect(execute).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });

  it('distinguishes an indexed containment no-match from missing boundary data', async () => {
    const { repository, execute, close } = repositoryWithRows([
      [{ boundaryCount: 1 }],
      [],
    ]);
    await expect(
      repository.resolveBarangay({ latitude: 14.67, longitude: 121.04 }),
    ).resolves.toEqual({
      matchStatus: 'NO_MATCH',
      barangayId: null,
      barangayDisplayName: null,
      districtNo: null,
    });
    expect(execute.mock.calls[1]?.[1]).toEqual({
      latitude: 14.67,
      longitude: 121.04,
    });
    expect(close).toHaveBeenCalledOnce();
  });

  it('maps authoritative nearby report distance and always closes the read connection', async () => {
    const { repository, execute, close } = repositoryWithRows([
      [
        {
          sosReportId: 7,
          sosReference: 'SOS-7',
          emergencyType: 'FLOOD',
          statusCode: 'RECEIVED',
          reportedAt: new Date('2026-09-13T00:00:00Z'),
          distanceMeters: 125.5,
        },
      ],
    ]);
    await expect(
      repository.nearbyReports({
        latitude: 14.67,
        longitude: 121.04,
        radiusMeters: 500,
        minutes: 60,
      }),
    ).resolves.toEqual([
      expect.objectContaining({ sosReportId: 7, distanceMeters: 125.5 }),
    ]);
    expect(execute.mock.calls[0]?.[1]).toMatchObject({
      latitude: 14.67,
      longitude: 121.04,
      distanceParams: 'distance=500 unit=M',
      minutes: 60,
    });
    expect(close).toHaveBeenCalledOnce();
  });

  it('rejects an invalid Oracle report timestamp as a safe database response', async () => {
    const { repository } = repositoryWithRows([
      [
        {
          sosReportId: 7,
          sosReference: 'SOS-7',
          emergencyType: 'FLOOD',
          statusCode: 'RECEIVED',
          reportedAt: 'not-a-timestamp',
          distanceMeters: 125.5,
        },
      ],
    ]);
    await expect(
      repository.nearbyReports({
        latitude: 14.67,
        longitude: 121.04,
        radiusMeters: 500,
      }),
    ).rejects.toThrow('Oracle returned an invalid report time');
  });

  it('maps nearby incident facts from the persisted link table count', async () => {
    const { repository, execute } = repositoryWithRows([
      [
        {
          incidentId: 44,
          incidentReference: 'INC-44',
          statusCode: 'OPEN',
          priorityCode: 'HIGH',
          linkedReportCount: 3,
          distanceMeters: 350,
        },
      ],
    ]);
    await expect(
      repository.nearbyIncidents({
        latitude: 14.67,
        longitude: 121.04,
        radiusMeters: 500,
      }),
    ).resolves.toEqual([
      {
        incidentId: 44,
        incidentReference: 'INC-44',
        statusCode: 'OPEN',
        priorityCode: 'HIGH',
        linkedReportCount: 3,
        distanceMeters: 350,
      },
    ]);
    expect(execute.mock.calls[0]?.[1]).toEqual({
      latitude: 14.67,
      longitude: 121.04,
      distanceParams: 'distance=500 unit=M',
    });
  });

  it('binds an incident location and maps deterministic team candidates', async () => {
    const { repository, execute } = repositoryWithRows([
      [{ hasLocation: 1 }],
      [
        {
          teamId: 7,
          teamCode: 'TEAM-7',
          teamName: 'Water Rescue 7',
          statusCode: 'ACTIVE',
          distanceMeters: 90,
          availableResponderCount: 2,
          capabilityCode: 'WATER_RESCUE',
        },
      ],
    ]);
    await expect(
      repository.suitableTeams({
        incidentId: 44,
        capabilityCode: 'WATER_RESCUE',
        limit: 5,
      }),
    ).resolves.toEqual([
      {
        teamId: 7,
        teamCode: 'TEAM-7',
        teamName: 'Water Rescue 7',
        statusCode: 'ACTIVE',
        distanceMeters: 90,
        availableResponderCount: 2,
        capabilityCode: 'WATER_RESCUE',
      },
    ]);
    expect(execute.mock.calls[1]?.[1]).toEqual({
      incidentId: 44,
      capabilityCode: 'WATER_RESCUE',
      nnParams: 'sdo_batch_size=50 unit=M',
      limit: 5,
    });
  });

  it('maps hospital and evacuation candidates without claiming live hospital capacity', async () => {
    const { repository } = repositoryWithRows([
      [{ hasLocation: 1 }],
      [
        {
          hospitalId: 3,
          hospitalCode: 'H-3',
          hospitalName: 'Hospital 3',
          ownershipCode: 'QC_LGU',
          addressText: 'QC',
          barangayDisplayName: null,
          distanceMeters: 120,
        },
      ],
      [{ hasLocation: 1 }],
      [
        {
          evacuationCenterId: 9,
          centerCode: 'E-9',
          centerName: 'Center 9',
          statusCode: 'OPEN',
          capacity: 100,
          occupiedCapacity: 25,
          availableCapacity: 75,
          addressText: 'QC',
          barangayDisplayName: 'Pansol',
          operationalValuesSynthetic: 'Y',
          distanceMeters: 240,
        },
      ],
    ]);
    await expect(
      repository.nearbyHospitals({ incidentId: 44, limit: 5 }),
    ).resolves.toEqual([
      {
        hospitalId: 3,
        hospitalCode: 'H-3',
        hospitalName: 'Hospital 3',
        ownershipCode: 'QC_LGU',
        addressText: 'QC',
        barangayDisplayName: null,
        distanceMeters: 120,
      },
    ]);
    await expect(
      repository.suitableEvacuationCenters({
        incidentId: 44,
        requiredCapacity: 4,
        limit: 5,
      }),
    ).resolves.toEqual([
      {
        evacuationCenterId: 9,
        centerCode: 'E-9',
        centerName: 'Center 9',
        statusCode: 'OPEN',
        capacity: 100,
        occupiedCapacity: 25,
        availableCapacity: 75,
        addressText: 'QC',
        barangayDisplayName: 'Pansol',
        operationalValuesSynthetic: true,
        distanceMeters: 240,
      },
    ]);
  });

  it('closes the connection when Oracle rejects a Spatial query', async () => {
    const close = vi.fn().mockResolvedValue(undefined);
    const repository = new OracleSpatialRepository({
      getConnection: vi.fn().mockResolvedValue({
        execute: vi.fn().mockRejectedValue(new Error('spatial failure')),
        close,
        commit: vi.fn(),
        rollback: vi.fn(),
      }),
    } as never);
    await expect(
      repository.nearbyIncidents({
        latitude: 14.67,
        longitude: 121.04,
        radiusMeters: 500,
      }),
    ).rejects.toThrow('spatial failure');
    expect(close).toHaveBeenCalledOnce();
  });
});
