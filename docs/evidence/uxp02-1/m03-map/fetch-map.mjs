import fs from 'node:fs';
import crypto from 'node:crypto';
import { VectorTile } from '../../../../node_modules/.pnpm/@mapbox+vector-tile@3.0.0/node_modules/@mapbox/vector-tile/index.js';
import { PbfReader } from '../../../../node_modules/.pnpm/pbf@5.1.2/node_modules/pbf/index.js';

const center = { latitude: 14.676, longitude: 121.0437 };
const zoom = 14;
const size = 1024;
const world = 512 * 2 ** zoom;
const x = (center.longitude + 180) / 360 * world;
const radians = center.latitude * Math.PI / 180;
const y = (1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2 * world;
const left = x - size / 2, top = y - size / 2;
const metadataUrl = 'https://tiles.openfreemap.org/planet';
const metadata = await (await fetch(metadataUrl)).json();
const features = [];
const tiles = [];
const headers = { 'User-Agent': 'ResQCity-Local-Map-Preview/1.0' };
for (let tileX = Math.floor(left / 512); tileX <= Math.floor((left + size) / 512); tileX++) {
  for (let tileY = Math.floor(top / 512); tileY <= Math.floor((top + size) / 512); tileY++) {
    const url = metadata.tiles[0].replace('{z}', zoom).replace('{x}', tileX).replace('{y}', tileY);
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`Map tile ${response.status}`);
    const data = Buffer.from(await response.arrayBuffer());
    tiles.push({ url, bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') });
    const tile = new VectorTile(new PbfReader(data));
    for (const layerName of ['landcover', 'landuse', 'water', 'waterway', 'building', 'transportation', 'transportation_name', 'place']) {
      const layer = tile.layers[layerName];
      if (!layer) continue;
      for (let index = 0; index < layer.length; index++) {
        const feature = layer.feature(index);
        features.push({ layer: layerName, type: feature.type, properties: feature.properties,
          geometry: feature.loadGeometry().map(ring => ring.map(point => [
            tileX * 512 + point.x / layer.extent * 512 - left,
            tileY * 512 + point.y / layer.extent * 512 - top,
          ])) });
      }
    }
  }
}
fs.mkdirSync('tmp/m03-map', { recursive: true });
fs.writeFileSync('tmp/m03-map/geometry.json', JSON.stringify({ center, zoom, size, features }));
fs.writeFileSync('docs/evidence/uxp02-1/m03-map/map-provenance.json', JSON.stringify({
  capturedAt: new Date().toISOString(), center, zoom, size, worldPixels: world,
  metadataUrl, tiles, attribution: '© OpenMapTiles · © OpenStreetMap contributors · OpenFreeMap',
  runtime: 'Bundled geographic snapshot. No runtime tile requests or device-location disclosure.',
  rendering: 'Deterministic Web Mercator rasterization of actual vector geometry; no fabricated streets or generated imagery.',
}, null, 2));
console.log(JSON.stringify({ tiles: tiles.length, features: features.length, center, zoom, size }));
