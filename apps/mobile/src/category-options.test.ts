import { describe, expect, it } from 'vitest';

import { CATEGORY_OPTIONS, mapCategoryToApiType } from './category-options';

describe('citizen SOS category presentation', () => {
  it('keeps the reference eight-tile emergency vocabulary visible', () => {
    expect(CATEGORY_OPTIONS.map((option) => option.label)).toEqual([
      'Medical Emergency',
      'Fire & Smoke',
      'Police / Crime',
      'Traffic Accident',
      'Natural Disaster',
      'Hazard / Utility',
      'Utility Outage',
      'Other Emergency',
    ]);
  });

  it('maps reference labels only to supported local API enums', () => {
    expect(mapCategoryToApiType('MEDICAL')).toBe('MEDICAL');
    expect(mapCategoryToApiType('FIRE')).toBe('FIRE');
    expect(mapCategoryToApiType('POLICE')).toBe('OTHER');
    expect(mapCategoryToApiType('TRAFFIC')).toBe('OTHER');
    expect(mapCategoryToApiType('NATURAL_DISASTER')).toBe('FLOOD');
    expect(mapCategoryToApiType('HAZARD')).toBe('TRAPPED');
    expect(mapCategoryToApiType('UTILITY_OUTAGE')).toBe('OTHER');
    expect(mapCategoryToApiType('OTHER')).toBe('OTHER');
  });
});
