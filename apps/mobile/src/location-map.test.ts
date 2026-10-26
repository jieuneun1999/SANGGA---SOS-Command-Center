import { describe, expect, it } from 'vitest';

import { getLocationMapViewport, LOCATION_MAP_SNAPSHOT } from './location-map';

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
