import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const outputPath = resolve(projectRoot, 'apps/mobile/src/theme/assets/sos-home-hero.png');
const transmissionOutputPath = resolve(projectRoot, 'apps/mobile/src/theme/assets/transmission-rings.png');
const width = 584;
const height = 584;
const center = (width - 1) / 2;
const pixelsPerDp = 2;

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothstep = (edge0, edge1, value) => {
  const amount = clamp((value - edge0) / (edge1 - edge0));
  return amount * amount * (3 - 2 * amount);
};
const mix = (from, to, amount) => from + (to - from) * amount;

function blendPixel(target, offset, red, green, blue, alpha) {
  const sourceAlpha = clamp(alpha);
  if (sourceAlpha <= 0) return;
  const targetAlpha = target[offset + 3] / 255;
  const combinedAlpha = sourceAlpha + targetAlpha * (1 - sourceAlpha);
  if (combinedAlpha <= 0) return;

  target[offset] = Math.round((red * sourceAlpha + target[offset] * targetAlpha * (1 - sourceAlpha)) / combinedAlpha);
  target[offset + 1] = Math.round((green * sourceAlpha + target[offset + 1] * targetAlpha * (1 - sourceAlpha)) / combinedAlpha);
  target[offset + 2] = Math.round((blue * sourceAlpha + target[offset + 2] * targetAlpha * (1 - sourceAlpha)) / combinedAlpha);
  target[offset + 3] = Math.round(combinedAlpha * 255);
}

function renderArtwork() {
  const data = Buffer.alloc(width * height * 4);
  const ringRadii = [240, 266, 286];
  const ringColors = [
    [222, 43, 52],
    [190, 27, 37],
    [152, 17, 27],
  ];
  const coreRadius = 220;

  for (let y = 0; y < height; y += 1) {
    const dy = y - center;
    for (let x = 0; x < width; x += 1) {
      const dx = x - center;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const offset = (y * width + x) * 4;

      for (let ringIndex = 0; ringIndex < ringRadii.length; ringIndex += 1) {
        const ringRadius = ringRadii[ringIndex];
        const ringDistance = Math.abs(radius - ringRadius);
        const [ringRed, ringGreen, ringBlue] = ringColors[ringIndex];
        const glowAlpha = [0.03, 0.015, 0.006][ringIndex] * Math.exp(-(ringDistance * ringDistance) / (2 * 7 * 7));
        blendPixel(data, offset, ringRed, ringGreen, ringBlue, glowAlpha);
        const ringAlpha = [0.3, 0.16, 0.08][ringIndex] * (1 - smoothstep(1.0, 2.1, ringDistance));
        blendPixel(data, offset, ringRed, ringGreen, ringBlue, ringAlpha);
      }

      const haloDistance = Math.max(0, radius - coreRadius);
      const haloAlpha = 0.03 * Math.exp(-(haloDistance * haloDistance) / (2 * 11 * 11));
      blendPixel(data, offset, 211, 24, 34, haloAlpha);

      const coreCoverage = 1 - smoothstep(coreRadius - 0.8, coreRadius + 0.5, radius);
      if (coreCoverage <= 0) continue;

      const normalizedY = dy / coreRadius;
      const verticalAmount = smoothstep(0, 1, clamp((normalizedY + 0.92) / 1.82));
      const red = mix(239, 178, verticalAmount);
      const green = mix(40, 10, verticalAmount);
      const blue = mix(49, 24, verticalAmount);
      const edgeShade = smoothstep(coreRadius - 12, coreRadius - 8, radius)
        * (1 - smoothstep(coreRadius - 4, coreRadius - 1, radius))
        * 0.24;
      const shadedRed = mix(red, 148, edgeShade);
      const shadedGreen = mix(green, 7, edgeShade);
      const shadedBlue = mix(blue, 18, edgeShade);

      const upperArcY = -Math.sqrt(Math.max(0, coreRadius * coreRadius - dx * dx)) + coreRadius * 0.04;
      const arcDistance = dy - upperArcY;
      const arcEnds = 1 - smoothstep(coreRadius * 0.62, coreRadius * 0.82, Math.abs(dx));
      const sheenAmount = Math.exp(-(arcDistance * arcDistance) / (2 * 21 * 21)) * arcEnds * 0.17;
      const rimAmount = smoothstep(coreRadius - 4.5, coreRadius - 2.1, radius)
        * (1 - smoothstep(coreRadius - 1, coreRadius - 0.15, radius))
        * 0.46;
      const gloss = Math.min(0.48, sheenAmount + rimAmount);
      let finalRed = mix(shadedRed, 255, gloss);
      let finalGreen = mix(shadedGreen, 108, gloss);
      let finalBlue = mix(shadedBlue, 82, gloss);

      const innerRimBand = smoothstep(coreRadius - 3.3, coreRadius - 2.0, radius)
        * (1 - smoothstep(coreRadius - 1.1, coreRadius - 0.1, radius));
      const normalizedX = dx / coreRadius;
      const lightDirection = clamp((-normalizedX * 0.55) + (-normalizedY * 0.84));
      const upperArcMask = 1 - smoothstep(0.08, 0.45, normalizedY);
      const specularAmount = Math.min(
        0.84,
        innerRimBand * smoothstep(0.58, 0.92, lightDirection) * upperArcMask,
      );
      finalRed = mix(finalRed, 255, specularAmount);
      finalGreen = mix(finalGreen, 232, specularAmount);
      finalBlue = mix(finalBlue, 224, specularAmount);

      const lowerBevelAmount = innerRimBand * smoothstep(0.42, 0.92, normalizedY) * 0.42;
      finalRed = mix(finalRed, 246, lowerBevelAmount);
      finalGreen = mix(finalGreen, 54, lowerBevelAmount);
      finalBlue = mix(finalBlue, 46, lowerBevelAmount);
      blendPixel(data, offset, finalRed, finalGreen, finalBlue, coreCoverage);
    }
  }

  return data;
}

function renderTransmissionArtwork() {
  const artworkWidth = 520;
  const artworkHeight = 520;
  const artworkCenter = (artworkWidth - 1) / 2;
  const data = Buffer.alloc(artworkWidth * artworkHeight * 4);
  const ringRadii = [98, 132, 178, 216, 248];
  const ringAlphas = [0.58, 0.16, 0.09, 0.035, 0.015];
  const glowAlphas = [0.2, 0.04, 0.025, 0.01, 0.005];
  const ringColors = [
    [34, 183, 255],
    [61, 151, 205],
    [54, 116, 164],
    [44, 91, 132],
    [34, 67, 99],
  ];

  for (let y = 0; y < artworkHeight; y += 1) {
    const dy = y - artworkCenter;
    for (let x = 0; x < artworkWidth; x += 1) {
      const dx = x - artworkCenter;
      const radius = Math.sqrt(dx * dx + dy * dy);
      const offset = (y * artworkWidth + x) * 4;

      const crosshairAlpha = Math.abs(dx) < 0.75 || Math.abs(dy) < 0.75 ? 0.04 : 0;
      blendPixel(data, offset, 59, 137, 190, crosshairAlpha);

      const coreGlowAlpha = 0.24 * (1 - smoothstep(0, 98, radius));
      blendPixel(data, offset, 7, 38, 70, coreGlowAlpha);

      for (let ringIndex = 0; ringIndex < ringRadii.length; ringIndex += 1) {
        const distance = Math.abs(radius - ringRadii[ringIndex]);
        const [red, green, blue] = ringColors[ringIndex];
        const ringAlpha = ringAlphas[ringIndex] * (1 - smoothstep(0.8, 1.8, distance));
        const glowAlpha = glowAlphas[ringIndex] * Math.exp(-(distance * distance) / (2 * 7 * 7));
        blendPixel(data, offset, red, green, blue, glowAlpha);
        blendPixel(data, offset, red, green, blue, ringAlpha);
      }

    }
  }

  return { data, width: artworkWidth, height: artworkHeight };
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let value = n;
  for (let bit = 0; bit < 8; bit += 1) {
    value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  crcTable[n] = value >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, payload) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const lengthBuffer = Buffer.alloc(4);
  lengthBuffer.writeUInt32BE(payload.length, 0);
  const checksumBuffer = Buffer.alloc(4);
  checksumBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, payload])), 0);
  return Buffer.concat([lengthBuffer, typeBuffer, payload, checksumBuffer]);
}

function encodePng(artworkWidth, artworkHeight, data) {
  const rows = Buffer.alloc((artworkWidth * 4 + 1) * artworkHeight);
  for (let y = 0; y < artworkHeight; y += 1) {
    const rowOffset = y * (artworkWidth * 4 + 1);
    rows[rowOffset] = 0;
    data.copy(rows, rowOffset + 1, y * artworkWidth * 4, (y + 1) * artworkWidth * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(artworkWidth, 0);
  header.writeUInt32BE(artworkHeight, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(rows, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, encodePng(width, height, renderArtwork()));
const transmissionArtwork = renderTransmissionArtwork();
writeFileSync(transmissionOutputPath, encodePng(transmissionArtwork.width, transmissionArtwork.height, transmissionArtwork.data));
console.log(`Generated ${outputPath} (${width}×${height}px, ${width / pixelsPerDp}dp composition).`);
console.log(`Generated ${transmissionOutputPath} (${transmissionArtwork.width}×${transmissionArtwork.height}px, ${transmissionArtwork.width / 2}dp composition).`);
