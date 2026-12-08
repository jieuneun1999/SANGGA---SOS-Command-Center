import { describe, expect, it, vi } from 'vitest';

import { SOS_INBOX_SQL } from './operations.repository.js';
import { OperationsService } from './operations.service.js';

describe('operations snapshot contract', () => {
  it('normalizes SOS, responder, evacuation, and hospital rows to browser-safe JSON', async () => {
    const repository = {
      listSosInbox: vi.fn().mockResolvedValue([
        {
          SOS_REPORT_ID: 101n,
          SOS_REFERENCE: 'SOS-20260902-000101',
          DESCRIPTION: 'Smoke reported near the kitchen',
          STATUS_CODE: 'RECEIVED',
          EMERGENCY_TYPE: 'FIRE',
          PEOPLE_COUNT: 3,
          REPORTED_AT: new Date('2026-09-02T08:00:00.000Z'),
          LATITUDE: '14.676000',
          LONGITUDE: '121.043700',
          BARANGAY_DISPLAY_NAME: 'Commonwealth',
          DISTRICT_NO: 4,
        },
        {
          SOS_REPORT_ID: 102,
          SOS_REFERENCE: 'SOS-20260902-000102',
          STATUS_CODE: 'VERIFIED',
          EMERGENCY_TYPE: 'MEDICAL',
          PEOPLE_COUNT: 1,
          REPORTED_AT: '2026-09-02T08:01:00.000Z',
          LATITUDE: 14.677,
          LONGITUDE: 121.044,
          BARANGAY_DISPLAY_NAME: 'Batasan Hills',
          DISTRICT_NO: 2,
        },
      ]),
      listResponderOverlays: vi.fn().mockResolvedValue([
        {
          VEHICLE_ID: 33n,
          TEAM_ID: 7,
          VEHICLE_CODE: 'SIM-VEH-001',
          TEAM_NAME: 'North Response',
          STATUS_CODE: 'AVAILABLE',
          LATITUDE: '14.68',
          LONGITUDE: '121.05',
        },
      ]),
      listEvacuationCenters: vi.fn().mockResolvedValue([
        {
          EVACUATION_CENTER_ID: 44,
          CENTER_CODE: 'SIM-EVC-D4-01',
          CENTER_NAME: 'District 4 Covered Court',
          CAPACITY: 240,
          OCCUPIED_COUNT: 18,
          LATITUDE: 14.675,
          LONGITUDE: 121.045,
        },
      ]),
      listHospitals: vi.fn().mockResolvedValue([
        {
          HOSPITAL_ID: 55,
          HOSPITAL_CODE: 'HOSP-QC-001',
          HOSPITAL_NAME: 'Quezon City General Hospital',
          STATUS_CODE: 'OPEN',
          LATITUDE: '14.65',
          LONGITUDE: '121.04',
        },
      ]),
    };

    const snapshot = await new OperationsService(repository).getSnapshot();

    expect(snapshot).toMatchObject({
      sosInbox: [
        expect.objectContaining({
          id: 101,
          reference: 'SOS-20260902-000101',
          description: 'Smoke reported near the kitchen',
          status: 'RECEIVED',
          coordinates: { latitude: 14.676, longitude: 121.0437 },
        }),
        expect.objectContaining({ id: 102, status: 'VERIFIED' }),
      ],
      responders: [
        expect.objectContaining({
          id: 33,
          teamId: 7,
          coordinates: { latitude: 14.68, longitude: 121.05 },
        }),
      ],
      evacuationCenters: [
        expect.objectContaining({
          id: 44,
          capacity: 240,
          occupied: 18,
          coordinates: { latitude: 14.675, longitude: 121.045 },
        }),
      ],
      hospitals: [
        expect.objectContaining({
          id: 55,
          coordinates: { latitude: 14.65, longitude: 121.04 },
        }),
      ],
      statusCounts: { RECEIVED: 1, VERIFIED: 1 },
    });
    expect(() => JSON.stringify(snapshot)).not.toThrow();
    expect(JSON.stringify(snapshot)).not.toMatch(
      /password|token|secret|connectionString/i,
    );
  });

  it('returns stable empty arrays and zero status counts when no operational rows exist', async () => {
    const repository = {
      listSosInbox: vi.fn().mockResolvedValue([]),
      listResponderOverlays: vi.fn().mockResolvedValue([]),
      listEvacuationCenters: vi.fn().mockResolvedValue([]),
      listHospitals: vi.fn().mockResolvedValue([]),
    };

    const snapshot = await new OperationsService(repository).getSnapshot();

    expect(snapshot).toEqual({
      sosInbox: [],
      responders: [],
      evacuationCenters: [],
      hospitals: [],
      statusCounts: {},
    });
  });

  it('keeps a materialized SOS description as a browser-safe snapshot string', async () => {
    const repository = {
      listSosInbox: vi.fn().mockResolvedValue([
        {
          SOS_REPORT_ID: 510,
          SOS_REFERENCE: 'SOS-5AC69A671E60C47CE063030013ACCB91',
          DESCRIPTION: 'Final cross-app Oracle handshake 2026-09-06',
          STATUS_CODE: 'VERIFIED',
        },
      ]),
      listResponderOverlays: vi.fn().mockResolvedValue([]),
      listEvacuationCenters: vi.fn().mockResolvedValue([]),
      listHospitals: vi.fn().mockResolvedValue([]),
    };

    const snapshot = await new OperationsService(repository).getSnapshot();

    expect(snapshot.sosInbox[0]?.description).toBe(
      'Final cross-app Oracle handshake 2026-09-06',
    );
  });

  it('materializes the Oracle DESCRIPTION CLOB before the repository closes its connection', () => {
    expect(SOS_INBOX_SQL).toContain(
      'DBMS_LOB.SUBSTR(DESCRIPTION, 4000, 1) AS DESCRIPTION',
    );
  });

  it('returns only evacuation centers and hospitals for public facilities without querying SOS or responders', async () => {
    const repository = {
      listSosInbox: vi.fn(),
      listResponderOverlays: vi.fn(),
      listEvacuationCenters: vi.fn().mockResolvedValue([
        {
          EVACUATION_CENTER_ID: 44,
          CENTER_CODE: 'SIM-EVC-D4-01',
          CENTER_NAME: 'District 4 Covered Court',
          CAPACITY: 240,
          OCCUPIED_COUNT: 18,
          LATITUDE: 14.675,
          LONGITUDE: 121.045,
        },
      ]),
      listHospitals: vi.fn().mockResolvedValue([
        {
          HOSPITAL_ID: 55,
          HOSPITAL_CODE: 'HOSP-QC-001',
          HOSPITAL_NAME: 'Quezon City General Hospital',
          STATUS_CODE: 'OPEN',
          LATITUDE: '14.65',
          LONGITUDE: '121.04',
        },
      ]),
    };

    const result = await new OperationsService(repository).getPublicFacilities();

    expect(Object.keys(result).sort()).toEqual([
      'evacuationCenters',
      'hospitals',
    ]);
    expect(repository.listSosInbox).not.toHaveBeenCalled();
    expect(repository.listResponderOverlays).not.toHaveBeenCalled();
  });
});
