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
    label: 'Medical',
    description: 'Injury or urgent health concern',
    icon: 'heart-pulse',
    accent: '#FF5661',
    apiType: 'MEDICAL',
  },
  {
    key: 'FIRE',
    label: 'Fire',
    description: 'Smoke, flames, or a burning building',
    icon: 'fire',
    accent: '#FF713C',
    apiType: 'FIRE',
  },
  {
    key: 'POLICE',
    label: 'Police',
    description: 'Safety threat or crime in progress',
    icon: 'police-badge-outline',
    accent: '#489CFF',
    apiType: 'OTHER',
  },
  {
    key: 'TRAFFIC',
    label: 'Traffic',
    description: 'Collision or dangerous road condition',
    icon: 'car',
    accent: '#FFB83D',
    apiType: 'OTHER',
  },
  {
    key: 'NATURAL_DISASTER',
    label: 'Natural Disaster',
    description: 'Flooding or severe weather event',
    icon: 'waves',
    accent: '#22C692',
    apiType: 'FLOOD',
  },
  {
    key: 'HAZARD',
    label: 'Hazard',
    description: 'Unsafe situation or person trapped',
    icon: 'alert-octagon-outline',
    accent: '#A58AFF',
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
    label: 'Other',
    description: 'Another emergency needing attention',
    icon: 'dots-horizontal-circle-outline',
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
