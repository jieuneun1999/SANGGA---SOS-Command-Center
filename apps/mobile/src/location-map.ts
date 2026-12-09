export const LOCATION_MAP_SNAPSHOT = {
  latitude: 14.676,
  longitude: 121.0437,
  zoom: 14,
  size: 1024,
} as const;

function project(latitude: number, longitude: number) {
  const world = 512 * 2 ** LOCATION_MAP_SNAPSHOT.zoom;
  const radians = latitude * Math.PI / 180;
  return {
    x: (longitude + 180) / 360 * world,
    y: (1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2 * world,
  };
}

export function getLocationMapViewport(latitude: number, longitude: number, width: number, height: number) {
  if (![latitude, longitude, width, height].every(Number.isFinite)
    || Math.abs(latitude) > 85 || Math.abs(longitude) > 180 || width <= 0 || height <= 0) return null;

  const center = project(LOCATION_MAP_SNAPSHOT.latitude, LOCATION_MAP_SNAPSHOT.longitude);
  const location = project(latitude, longitude);
  const imageSize = LOCATION_MAP_SNAPSHOT.size;
  const x = imageSize / 2 + location.x - center.x;
  const y = imageSize / 2 + location.y - center.y;
  const left = width / 2 - x;
  const top = height / 2 - y;
  if (left > 0 || top > 0 || left + imageSize < width || top + imageSize < height) return null;
  return { left, top, imageSize };
}

function unproject(x: number, y: number) {
  const world = 512 * 2 ** LOCATION_MAP_SNAPSHOT.zoom;
  return {
    latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / world))) * 180 / Math.PI,
    longitude: x / world * 360 - 180,
  };
}

/** Pixel position of a coordinate on the bundled snapshot image, or null when it falls outside it. */
export function mapPointForCoordinates(latitude: number, longitude: number) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 85) return null;
  const center = project(LOCATION_MAP_SNAPSHOT.latitude, LOCATION_MAP_SNAPSHOT.longitude);
  const point = project(latitude, longitude);
  const x = LOCATION_MAP_SNAPSHOT.size / 2 + point.x - center.x;
  const y = LOCATION_MAP_SNAPSHOT.size / 2 + point.y - center.y;
  return x >= 0 && y >= 0 && x <= LOCATION_MAP_SNAPSHOT.size && y <= LOCATION_MAP_SNAPSHOT.size ? { x, y } : null;
}

/** Coordinates under a pixel of the bundled snapshot image (0..size on both axes). */
export function coordinatesAtMapPoint(x: number, y: number) {
  const size = LOCATION_MAP_SNAPSHOT.size;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > size || y > size) return null;
  const center = project(LOCATION_MAP_SNAPSHOT.latitude, LOCATION_MAP_SNAPSHOT.longitude);
  const { latitude, longitude } = unproject(center.x - size / 2 + x, center.y - size / 2 + y);
  return { latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)) };
}

/** A random point well inside the snapshot, so a pinned report always stays on the bundled map. */
export function randomMapCoordinates(random: () => number = Math.random) {
  const size = LOCATION_MAP_SNAPSHOT.size;
  const inset = size * 0.12;
  return coordinatesAtMapPoint(inset + random() * (size - 2 * inset), inset + random() * (size - 2 * inset))!;
}
