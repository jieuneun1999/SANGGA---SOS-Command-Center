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
