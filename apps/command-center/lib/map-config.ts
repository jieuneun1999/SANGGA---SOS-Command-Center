export const DEFAULT_MAP_STYLE_URL = "https://demotiles.maplibre.org/style.json";

const QUEZON_CITY_CENTER = [121.0437, 14.676] as const;
const QUEZON_CITY_ZOOM = 11;

export type MapConfig = {
  center: [number, number];
  zoom: number;
  style: string;
};

export function getMapConfig(styleUrl?: string): MapConfig {
  return {
    center: [...QUEZON_CITY_CENTER],
    zoom: QUEZON_CITY_ZOOM,
    style: styleUrl?.trim() || DEFAULT_MAP_STYLE_URL,
  };
}
