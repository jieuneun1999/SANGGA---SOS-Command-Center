import * as Location from 'expo-location';

export const DEMO_COORDINATES = {
  latitude: 14.676,
  longitude: 121.0437,
} as const;

export interface LocationSnapshot {
  status: 'ready' | 'unavailable';
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  isDemo: boolean;
  /** Set by the reporter on the map instead of measured by the device. */
  isPinned?: boolean;
  label: string;
}

export const pinnedLocationSnapshot = (latitude: number, longitude: number): LocationSnapshot => ({
  status: 'ready',
  latitude,
  longitude,
  accuracyMeters: null,
  isDemo: false,
  isPinned: true,
  label: 'Pinned on map',
});

export const demoLocationSnapshot = (): LocationSnapshot => ({
  status: 'unavailable',
  ...DEMO_COORDINATES,
  accuracyMeters: null,
  isDemo: true,
  label: 'Location unavailable',
});

export async function captureLocation(): Promise<LocationSnapshot> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return demoLocationSnapshot();

    const current = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const { latitude, longitude, accuracy } = current.coords;
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return demoLocationSnapshot();
    }

    const accuracyMeters = Number.isFinite(accuracy) && (accuracy ?? 0) >= 0 ? accuracy : null;
    return {
      status: 'ready',
      latitude,
      longitude,
      accuracyMeters,
      isDemo: false,
      label: accuracyMeters === null ? 'Location ready — accuracy unavailable' : 'Location ready',
    };
  } catch {
    return demoLocationSnapshot();
  }
}
