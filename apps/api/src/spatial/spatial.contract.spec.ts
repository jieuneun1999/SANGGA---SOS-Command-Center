import { describe, expect, it } from 'vitest';

import {
  validateEvacuationCandidatesQuery,
  validateHospitalCandidatesQuery,
  validateIncidentCandidatesQuery,
  validateNearbyIncidentsQuery,
  validateNearbyReportsQuery,
  validateResolveBarangayQuery,
  validateTeamCandidatesQuery,
} from './spatial.contract.js';

describe('M7 Spatial request contracts', () => {
  it('accepts bounded WGS84 point and radius inputs', () => {
    expect(
      validateNearbyReportsQuery({
        lat: '14.676',
        lng: '121.0437',
        radiusMeters: '1500',
        minutes: '60',
        emergencyType: ' flood ',
      }),
    ).toEqual({
      success: true,
      data: {
        latitude: 14.676,
        longitude: 121.0437,
        radiusMeters: 1500,
        minutes: 60,
        emergencyType: 'FLOOD',
      },
    });
  });

  it('rejects out-of-range, repeated, unknown, and unbounded values', () => {
    expect(
      validateResolveBarangayQuery({ lat: '91', lng: '121' }).success,
    ).toBe(false);
    expect(
      validateNearbyIncidentsQuery({
        lat: ['14.6'],
        lng: '121',
        radiusMeters: '500',
      }).success,
    ).toBe(false);
    expect(
      validateNearbyReportsQuery({ lat: '14.6', lng: '121', radiusMeters: '0' })
        .success,
    ).toBe(false);
    expect(
      validateIncidentCandidatesQuery({
        incidentId: '1',
        limit: '1000',
        actorUserId: '7',
      }).success,
    ).toBe(false);
  });

  it('normalizes incident candidate filters without trusting coordinates', () => {
    expect(
      validateIncidentCandidatesQuery({
        incidentId: '44',
        capabilityCode: ' water_rescue ',
        limit: '5',
        requiredCapacity: '12',
      }),
    ).toEqual({
      success: true,
      data: {
        incidentId: 44,
        capabilityCode: 'WATER_RESCUE',
        limit: 5,
        requiredCapacity: 12,
      },
    });
  });

  it('requires a positive whole-number evacuation capacity', () => {
    expect(
      validateEvacuationCandidatesQuery({
        incidentId: '44',
        requiredCapacity: '0',
      }).success,
    ).toBe(false);
    expect(
      validateEvacuationCandidatesQuery({
        incidentId: '44',
        requiredCapacity: '1.5',
      }).success,
    ).toBe(false);
  });

  it('rejects filters that are not supported by a candidate route', () => {
    expect(
      validateTeamCandidatesQuery({ incidentId: '44', requiredCapacity: '4' })
        .success,
    ).toBe(false);
    expect(
      validateHospitalCandidatesQuery({
        incidentId: '44',
        capabilityCode: 'MEDICAL',
      }).success,
    ).toBe(false);
  });
});
