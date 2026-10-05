import { MaterialCommunityIcons } from '@expo/vector-icons';

import { type SosEmergencyType } from './sos/types';

export type CategoryKey =
  | 'MEDICAL'
  | 'FIRE'
  | 'POLICE'
  | 'TRAFFIC'
  | 'NATURAL_DISASTER'
  | 'HAZARD'
  | 'UTILITY_OUTAGE'
  | 'OTHER';

export type CategoryOption = {
  key: CategoryKey;
  label: string;
  description: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  accent: string;
  apiType: SosEmergencyType;
};

/**
 * The presentation vocabulary follows the supplied citizen reference. The
 * API taxonomy is intentionally kept separate so unsupported labels cannot
 * silently become new Oracle enum values.
 */
export const CATEGORY_OPTIONS: readonly CategoryOption[] = [
  {
    key: 'MEDICAL',
    label: 'Medical Emergency',
    description: 'Injury or urgent health concern',
    icon: 'heart-pulse',
    accent: '#FF3544',
    apiType: 'MEDICAL',
  },
  {
    key: 'FIRE',
    label: 'Fire & Smoke',
    description: 'Smoke, flames, or a burning building',
    icon: 'fire',
    accent: '#FF3B42',
    apiType: 'FIRE',
  },
  {
    key: 'POLICE',
    label: 'Police / Crime',
    description: 'Safety threat or crime in progress',
    icon: 'shield-star',
    accent: '#159BFF',
    apiType: 'OTHER',
  },
  {
    key: 'TRAFFIC',
    label: 'Traffic Accident',
    description: 'Collision or dangerous road condition',
    icon: 'car',
    accent: '#F6B240',
    apiType: 'OTHER',
  },
  {
    key: 'NATURAL_DISASTER',
    label: 'Natural Disaster',
    description: 'Flooding or severe weather event',
    icon: 'tsunami',
    accent: '#25C6C8',
    apiType: 'FLOOD',
  },
  {
    key: 'HAZARD',
    label: 'Hazard / Utility',
    description: 'Unsafe situation or person trapped',
    icon: 'alert',
    accent: '#8358E8',
    apiType: 'TRAPPED',
  },
  {
    key: 'UTILITY_OUTAGE',
    label: 'Utility Outage',
    description: 'Power, water, or public utility disruption',
    icon: 'flash',
    accent: '#2CB8E1',
    apiType: 'OTHER',
  },
  {
    key: 'OTHER',
    label: 'Other Emergency',
    description: 'Another emergency needing attention',
    icon: 'dots-horizontal',
    accent: '#9EB1C1',
    apiType: 'OTHER',
  },
];

const CATEGORY_BY_KEY: Record<CategoryKey, CategoryOption> = CATEGORY_OPTIONS.reduce(
  (result, option) => {
    result[option.key] = option;
    return result;
  },
  {} as Record<CategoryKey, CategoryOption>,
);

export function categoryOptionForKey(key: CategoryKey): CategoryOption {
  return CATEGORY_BY_KEY[key];
}

export function mapCategoryToApiType(key: CategoryKey): SosEmergencyType {
  return categoryOptionForKey(key).apiType;
}

export function categoryKeyForApiType(apiType: string): CategoryKey {
  switch (apiType.toUpperCase()) {
    case 'MEDICAL':
      return 'MEDICAL';
    case 'FIRE':
      return 'FIRE';
    case 'FLOOD':
      return 'NATURAL_DISASTER';
    case 'TRAPPED':
      return 'HAZARD';
    default:
      return 'OTHER';
  }
}
