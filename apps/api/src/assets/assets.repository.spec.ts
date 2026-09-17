import { describe, expect, it, vi } from 'vitest';

import type { OracleConnection } from '../oracle-feasibility.service.js';
import {
  EVACUATION_CENTER_LIST_SQL,
  HOSPITAL_LIST_SQL,
  RESPONDER_CAPABILITIES_SQL,
  RESPONDER_LIST_SQL,
  TEAM_LIST_SQL,
  VEHICLE_LIST_SQL,
  OracleAssetsRepository,
} from './assets.repository.js';

const teamRow = {
  teamId: 7,
  teamCode: 'SIM-TEAM-07',
  teamName: 'Synthetic Water Rescue',
  statusCode: 'ACTIVE',
  statusLabel: 'Active',
  baseLatitude: 14.676,
  baseLongitude: 121.0437,
  activeDispatchCount: 0,
  activeDispatchId: null,
  activeDispatchReference: null,
  responderCount: 4,
  availableResponderCount: 4,
  capabilityCount: 8,
  assignedVehicleId: null,
  assignedVehicleCode: null,
};

const responderRow = {
  responderId: 70,
  responderCode: 'SIM-R-070',
  displayName: 'Synthetic Responder',
  userId: 700,
  teamId: 7,
  teamCode: 'SIM-TEAM-07',
  teamName: 'Synthetic Water Rescue',
  statusCode: 'AVAILABLE',
  statusLabel: 'Available',
  contactNumber: '09000000000',
  activeDispatchId: null,
  activeDispatchReference: null,
};

const vehicleRow = {
  vehicleId: 17,
  vehicleCode: 'SIM-V-017',
  vehicleType: 'RESCUE_TRUCK',
  plateNumber: 'ABC-017',
  teamId: 7,
  teamCode: 'SIM-TEAM-07',
  teamName: 'Synthetic Water Rescue',
  statusCode: 'AVAILABLE',
  statusLabel: 'Available',
  capacity: 8,
  currentLatitude: 14.676,
  currentLongitude: 121.0437,
  activeDispatchId: null,
  activeDispatchReference: null,
};

const evacuationRow = {
  evacuationCenterId: 201,
  centerCode: 'SIM-EVC-D1-01',
  centerName: 'Synthetic Center',
  statusCode: 'OPEN',
  statusLabel: 'Open',
  capacity: 100,
  occupiedCapacity: 25,
  availableCapacity: 75,
  latitude: 14.676,
  longitude: 121.0437,
  addressText: 'Synthetic address',
  contactNumber: '09000000001',
  barangayId: 7,
  barangayDisplayName: 'Pansol',
  districtNo: 3,
  publicSiteId: 1,
  operationalValuesSynthetic: 'Y',
};

const hospitalRow = {
  hospitalId: 1,
  hospitalCode: 'SIM-H-001',
  hospitalName: 'Synthetic Hospital',
  ownershipCode: 'PUBLIC',
  addressText: 'Synthetic hospital address',
  barangayId: 7,
  barangayDisplayName: 'Pansol',
  districtNo: 3,
  latitude: 14.677,
  longitude: 121.044,
  contactText: '09000000002',
  isActive: 'Y',
};

function repositoryFor(rowsBySql: Map<string, unknown[]>) {
  const execute = vi.fn(async (sql: string) => ({ rows: rowsBySql.get(sql) ?? [] }));
  const connection = {
    execute,
    close: vi.fn().mockResolvedValue(undefined),
    commit: vi.fn().mockResolvedValue(undefined),
    rollback: vi.fn().mockResolvedValue(undefined),
  } as unknown as OracleConnection;
  const repository = new OracleAssetsRepository({
    getConnection: vi.fn().mockResolvedValue(connection),
  } as never);
  return { connection, execute, repository };
}

describe('OracleAssetsRepository', () => {
  it('maps all operational asset/facility read models and closes pooled connections', async () => {
    const { connection, execute, repository } = repositoryFor(
      new Map([
        [TEAM_LIST_SQL, [teamRow]],
        [RESPONDER_LIST_SQL, [responderRow]],
        [RESPONDER_CAPABILITIES_SQL, [{ responderId: 70, capabilityCode: 'WATER_RESCUE', capabilityLabel: 'Water rescue', proficiencyLevel: 5, certifiedAt: new Date('2026-01-01T00:00:00.000Z'), expiresAt: null }]],
        [VEHICLE_LIST_SQL, [vehicleRow]],
        [EVACUATION_CENTER_LIST_SQL, [evacuationRow]],
        [HOSPITAL_LIST_SQL, [hospitalRow]],
      ]),
    );

    const teams = await repository.listTeams({ availableOnly: true });
    const responders = await repository.listResponders({ capabilityCode: 'WATER_RESCUE' });
    const vehicles = await repository.listVehicles();
    const centers = await repository.listEvacuationCenters();
    const hospitals = await repository.listHospitals();

    expect(teams[0]).toMatchObject({ teamId: 7, baseLocation: { latitude: 14.676 }, availableResponderCount: 4 });
    expect(responders[0]).toMatchObject({ responderId: 70, capabilities: [{ capabilityCode: 'WATER_RESCUE', proficiencyLevel: 5 }] });
    expect(vehicles[0]).toMatchObject({ vehicleId: 17, currentLocation: { longitude: 121.0437 } });
    expect(centers[0]).toMatchObject({ evacuationCenterId: 201, availableCapacity: 75, operationalValuesSynthetic: true });
    expect(hospitals[0]).toMatchObject({ hospitalId: 1, isActive: true });
    expect(execute).toHaveBeenCalledWith(
      TEAM_LIST_SQL,
      { availableOnly: 1, capabilityCode: null, statusCode: null, teamId: null },
      { outFormat: expect.any(Number) },
    );
    expect(connection.close).toHaveBeenCalledTimes(5);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).not.toHaveBeenCalled();
  });

  it('closes a read connection when the Oracle query fails', async () => {
    const { connection, execute, repository } = repositoryFor(new Map());
    execute.mockRejectedValueOnce(new Error('query failed'));

    await expect(repository.listTeams()).rejects.toThrow('query failed');
    expect(connection.close).toHaveBeenCalledOnce();
  });
});
