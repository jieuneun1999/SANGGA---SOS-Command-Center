import { describe, expect, it } from 'vitest';

import {
  coordinatesAtMapPoint,
  getLocationMapViewport,
  LOCATION_MAP_SNAPSHOT,
  mapPointForCoordinates,
  randomMapCoordinates,
} from './location-map';

describe('bundled location map coverage', () => {
  it('centers the real demo coordinate on its geographic snapshot', () => {
    expect(getLocationMapViewport(LOCATION_MAP_SNAPSHOT.latitude, LOCATION_MAP_SNAPSHOT.longitude, 320, 96))
      .toEqual({ left: -352, top: -464, imageSize: 1024 });
  });

  it('moves the basemap west and south when the location moves northeast', () => {
    const center = getLocationMapViewport(14.676, 121.0437, 320, 96)!;
    const northeast = getLocationMapViewport(14.677, 121.0447, 320, 96)!;
    expect(northeast.left).toBeLessThan(center.left);
    expect(northeast.top).toBeGreaterThan(center.top);
  });

  it.each([[0, 0, 320, 96], [90, 121, 320, 96], [NaN, 121, 320, 96],
    [14.676, Infinity, 320, 96], [14.676, 121.0437, 1200, 96], [14.676, 121.0437, 0, 96]])(
    'does not imply coverage for invalid or uncovered coordinates/dimensions', (lat, lon, width, height) => {
      expect(getLocationMapViewport(lat, lon, width, height)).toBeNull();
    },
  );
});

describe('manual location pinning on the bundled map', () => {
  it('maps the image center back to the snapshot center', () => {
    const half = LOCATION_MAP_SNAPSHOT.size / 2;
    expect(coordinatesAtMapPoint(half, half)).toEqual({ latitude: 14.676, longitude: 121.0437 });
  });

  it('round-trips a tapped point through coordinates', () => {
    const pinned = coordinatesAtMapPoint(200, 780)!;
    const point = mapPointForCoordinates(pinned.latitude, pinned.longitude)!;
    expect(point.x).toBeCloseTo(200, 0);
    expect(point.y).toBeCloseTo(780, 0);
    expect(pinned.latitude).toBeLessThan(14.676);
    expect(pinned.longitude).toBeLessThan(121.0437);
  });

  it('rejects taps and coordinates outside the snapshot', () => {
    expect(coordinatesAtMapPoint(-1, 10)).toBeNull();
    expect(coordinatesAtMapPoint(10, LOCATION_MAP_SNAPSHOT.size + 1)).toBeNull();
    expect(mapPointForCoordinates(14.5, 121.0437)).toBeNull();
  });

  it('keeps random spots inside the map', () => {
    for (const r of [0, 0.5, 0.999]) {
      const spot = randomMapCoordinates(() => r);
      expect(mapPointForCoordinates(spot.latitude, spot.longitude)).not.toBeNull();
    }
  });
});
