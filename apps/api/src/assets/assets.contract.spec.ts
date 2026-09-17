import { describe, expect, it } from 'vitest';

import { validateAssetQuery } from './assets.contract.js';

describe('asset request contracts', () => {
  it('normalizes deterministic asset filters and rejects unsupported query fields', () => {
    expect(
      validateAssetQuery({
        availableOnly: 'true',
        capabilityCode: ' water_rescue ',
        statusCode: ' active ',
        teamId: '7',
      }),
    ).toEqual({
      success: true,
      data: {
        availableOnly: true,
        capabilityCode: 'WATER_RESCUE',
        statusCode: 'ACTIVE',
        teamId: 7,
      },
    });

    const result = validateAssetQuery({ teamId: ['7'], actorUserId: '999' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors).toContain('query contains unsupported fields');
      expect(result.errors).toContain('teamId must be a positive safe integer');
    }
  });

  it('accepts an empty query and rejects invalid boolean filters', () => {
    expect(validateAssetQuery(undefined)).toEqual({ success: true, data: {} });
    const result = validateAssetQuery({ availableOnly: 'yes' });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.errors).toContain('availableOnly must be true or false');
  });
});
