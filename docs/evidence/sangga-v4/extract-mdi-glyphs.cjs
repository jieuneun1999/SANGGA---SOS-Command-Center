// Extracts MaterialCommunityIcons glyph outlines from the TTF that Citizen Mobile already
// ships (@expo/vector-icons), writing 24x24 SVGs for the Command Center incident masks.
// The network is unavailable, so upstream MaterialDesign-SVG files cannot be fetched.
// Usage: node extract-mdi-glyphs.cjs <glyph> [...glyph]
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '../../..');
const requireMobile = createRequire(path.join(root, 'apps/mobile/package.json'));
const glyphMapPath = requireMobile.resolve('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json');
const fontPath = path.join(path.dirname(glyphMapPath), '../Fonts/MaterialCommunityIcons.ttf');
const glyphMap = JSON.parse(fs.readFileSync(glyphMapPath, 'utf8'));
const font = fs.readFileSync(fontPath);
const out = process.env.GLYPH_OUT ? path.resolve(process.env.GLYPH_OUT) : path.join(root, 'apps/command-center/public/icons/mobile-incidents');

const tables = {};
for (let i = 0, count = font.readUInt16BE(4); i < count; i++) {
  const record = 12 + i * 16;
  tables[font.toString('latin1', record, record + 4)] = font.readUInt32BE(record + 8);
}
const unitsPerEm = font.readUInt16BE(tables.head + 18);
const longLoca = font.readInt16BE(tables.head + 50) === 1;
const ascent = font.readInt16BE(tables.hhea + 4);

function glyphIndex(codePoint) {
  const cmap = tables.cmap;
  for (let i = 0, n = font.readUInt16BE(cmap + 2); i < n; i++) {
    const offset = cmap + font.readUInt32BE(cmap + 4 + i * 8 + 4);
    const format = font.readUInt16BE(offset);
    if (format === 12) {
      for (let g = 0, groups = font.readUInt32BE(offset + 12); g < groups; g++) {
        const at = offset + 16 + g * 12;
        const start = font.readUInt32BE(at), end = font.readUInt32BE(at + 4);
        if (codePoint >= start && codePoint <= end) return font.readUInt32BE(at + 8) + codePoint - start;
      }
    }
    if (format === 4 && codePoint <= 0xffff) {
      const segX2 = font.readUInt16BE(offset + 6);
      const ends = offset + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = font.readUInt16BE(ends + s * 2), start = font.readUInt16BE(starts + s * 2);
        if (codePoint < start || codePoint > end) continue;
        const delta = font.readInt16BE(deltas + s * 2), rangeOffset = font.readUInt16BE(ranges + s * 2);
        if (rangeOffset === 0) return (codePoint + delta) & 0xffff;
        const id = font.readUInt16BE(ranges + s * 2 + rangeOffset + (codePoint - start) * 2);
        return id === 0 ? 0 : (id + delta) & 0xffff;
      }
    }
  }
  throw new Error(`code point ${codePoint.toString(16)} not mapped`);
}

function glyphContours(index) {
  const loca = tables.loca;
  const start = longLoca ? font.readUInt32BE(loca + index * 4) : font.readUInt16BE(loca + index * 2) * 2;
  const at = tables.glyf + start;
  const contourCount = font.readInt16BE(at);
  if (contourCount < 0) throw new Error(`glyph ${index} is composite`);
  let p = at + 10;
  const endPoints = [];
  for (let i = 0; i < contourCount; i++, p += 2) endPoints.push(font.readUInt16BE(p));
  const pointCount = endPoints[endPoints.length - 1] + 1;
  p += 2 + font.readUInt16BE(p);
  const flags = [];
  while (flags.length < pointCount) {
    const flag = font[p++];
    flags.push(flag);
    if (flag & 8) for (let r = font[p++]; r > 0; r--) flags.push(flag);
  }
  const coords = (shortBit, sameBit) => {
    let value = 0;
    return flags.map((flag) => {
      if (flag & shortBit) { const d = font[p++]; value += flag & sameBit ? d : -d; }
      else if (!(flag & sameBit)) { value += font.readInt16BE(p); p += 2; }
      return value;
    });
  };
  const xs = coords(2, 16), ys = coords(4, 32);
  const contours = [];
  let first = 0;
  for (const last of endPoints) {
    contours.push(xs.slice(first, last + 1).map((x, i) => ({ x, y: ys[first + i], on: Boolean(flags[first + i] & 1) })));
    first = last + 1;
  }
  return contours;
}

function toPath(contours) {
  const scale = 24 / unitsPerEm;
  const fmt = (n) => Number(n.toFixed(3)).toString();
  const pt = ({ x, y }) => `${fmt(x * scale)},${fmt((ascent - y) * scale)}`;
  return contours.map((points) => {
    const expanded = [];
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length];
      expanded.push(point);
      if (!point.on && !next.on) expanded.push({ x: (point.x + next.x) / 2, y: (point.y + next.y) / 2, on: true });
    });
    const startIndex = expanded.findIndex((point) => point.on);
    const ordered = [...expanded.slice(startIndex), ...expanded.slice(0, startIndex)];
    let d = `M${pt(ordered[0])}`;
    for (let i = 1; i <= ordered.length; i++) {
      const point = ordered[i % ordered.length];
      if (point.on) d += `L${pt(point)}`;
      else { d += `Q${pt(point)} ${pt(ordered[(i + 1) % ordered.length])}`; i++; }
    }
    return `${d}Z`;
  }).join('');
}

for (const name of process.argv.slice(2)) {
  if (!(name in glyphMap)) throw new Error(`unknown glyph ${name}`);
  const d = toPath(glyphContours(glyphIndex(glyphMap[name])));
  fs.writeFileSync(path.join(out, `${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" id="mdi-${name}" viewBox="0 0 24 24"><path d="${d}" /></svg>\n`);
  console.log(`${name}.svg (${d.length} chars)`);
}
