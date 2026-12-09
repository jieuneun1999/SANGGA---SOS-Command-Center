import { describe, expect, it } from 'vitest';

import { mapOracleError } from './oracle-error-map.js';

describe('mapOracleError', () => {
  it('maps the existing team package conflict to a stable 409 contract', () => {
    expect(
      mapOracleError({
        errorNum: 20526,
        message: 'PKG_DISPATCH team is not ACTIVE: 7',
      }),
    ).toEqual({
      code: 'TEAM_NOT_AVAILABLE',
      message: 'The selected response team is no longer available.',
      retryable: false,
      status: 409,
    });
  });

  it('maps the existing vehicle package conflict to a stable 409 contract', () => {
    expect(
      mapOracleError({
        errorNum: 20528,
        message: 'PKG_DISPATCH vehicle is not AVAILABLE',
      }),
    ).toEqual({
      code: 'VEHICLE_NOT_AVAILABLE',
      message: 'The selected vehicle is no longer available.',
      retryable: false,
      status: 409,
    });
    expect(
      mapOracleError({
        errorNum: 20531,
        message: 'PKG_DISPATCH vehicle is not ASSIGNED',
      }),
    ).toEqual({
      code: 'VEHICLE_NOT_AVAILABLE',
      message: 'The selected vehicle is no longer available.',
      retryable: false,
      status: 409,
    });
  });

  it('maps dispatch missing-entity and illegal-transition errors without package leakage', () => {
    expect(mapOracleError({ errorNum: 20513, message: 'PKG_DISPATCH dispatch does not exist: 44' })).toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
    expect(mapOracleError({ errorNum: 20518, message: 'PKG_DISPATCH incident is not active: 7' })).toMatchObject({
      code: 'INVALID_STATE_TRANSITION',
      status: 409,
    });
    expect(mapOracleError({ errorNum: 20538, message: 'PKG_DISPATCH dispatch cannot be cancelled: COMPLETED' })).toMatchObject({
      code: 'INVALID_STATE_TRANSITION',
      status: 409,
    });
    expect(JSON.stringify(mapOracleError({ errorNum: 20513, message: 'PKG_DISPATCH dispatch does not exist: 44' }))).not.toMatch(/ORA|PKG_DISPATCH|44/);
  });

  it('maps listener/database failures to a redacted retryable 503', () => {
    const result = mapOracleError({
      errorNum: 12514,
      message: 'ORA-12514 listener detail should not be returned',
    });
    expect(result).toEqual({
      code: 'DATABASE_UNAVAILABLE',
      message: 'The database is temporarily unavailable.',
      retryable: true,
      status: 503,
    });
    expect(JSON.stringify(result)).not.toContain('listener detail');
  });

  it('maps the existing incident package missing-entity codes to a safe 404', () => {
    for (const errorNum of [20316, 20322, 20323, 20326]) {
      expect(
        mapOracleError({
          errorNum,
          message: `PKG_INCIDENT missing entity ${errorNum}`,
        }),
      ).toEqual({
        code: 'NOT_FOUND',
        message: 'The requested resource was not found.',
        retryable: false,
        status: 404,
      });
    }
    expect(mapOracleError({ errorNum: -20322 })).toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
  });

  it('keeps incident duplicate and illegal-transition codes as safe conflicts', () => {
    expect(
      mapOracleError({
        errorNum: 20319,
        message: 'PKG_INCIDENT duplicate incident/report link',
      }),
    ).toMatchObject({ code: 'ASSET_CONFLICT', status: 409 });
    expect(
      mapOracleError({
        errorNum: 20325,
        message: 'PKG_INCIDENT invalid status transition OPEN -> CLOSED',
      }),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION', status: 409 });
    expect(
      mapOracleError({ errorNum: 20327, message: 'PKG_INCIDENT status revert requires an administrator' }),
    ).toMatchObject({ code: 'FORBIDDEN', status: 403, message: 'Only an administrator can revert an incident status.' });
    expect(
      mapOracleError({ errorNum: 20328, message: 'PKG_INCIDENT revert blocked while a dispatch is active' }),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION', status: 409 });
  });

  it('maps resource package stock and allocation failures without leaking Oracle details', () => {
    expect(mapOracleError({ errorNum: 20420, message: 'PKG_RESOURCE inventory row does not exist: 201' })).toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
    expect(mapOracleError({ errorNum: 20425, message: 'PKG_RESOURCE issue exceeds unreserved stock' })).toMatchObject({
      code: 'INSUFFICIENT_RESOURCE',
      status: 409,
    });
    expect(mapOracleError({ errorNum: 20429, message: 'PKG_RESOURCE dispatch/inventory allocation already exists' })).toMatchObject({
      code: 'ASSET_CONFLICT',
      status: 409,
    });
    expect(mapOracleError({ errorNum: 20431, message: 'PKG_RESOURCE allocation is not issuable' })).toMatchObject({
      code: 'INVALID_STATE_TRANSITION',
      status: 409,
    });
    const mapped = mapOracleError({ errorNum: 20425, message: 'ORA-20425 resource stock internals' });
    expect(JSON.stringify(mapped)).not.toMatch(/ORA|PKG_RESOURCE|internals/i);
  });
});
