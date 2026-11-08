// Rasterizes the committed SANGGA vectors for Citizen Mobile, which has no SVG renderer.
// Source vectors are unchanged; output PNGs are transparent @1x/@2x/@3x.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '../../..');
const { chromium } = createRequire(path.join(root, 'apps/command-center/package.json'))('@playwright/test');
const brand = path.join(root, 'apps/command-center/public/brand');
const out = path.join(root, 'apps/mobile/src/theme/assets/brand');
const jobs = [['sangga-mark.svg', 'sangga-mark', 28], ['sangga-wordmark.svg', 'sangga-wordmark', 48], ['sangga-wordmark.svg', 'sangga-wordmark-hero', 80], ['sangga-mark.svg', 'sangga-mark-hero', 96]];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const manifest = [];
  for (const [file, name, height] of jobs) {
    const svg = fs.readFileSync(path.join(brand, file), 'utf8');
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    const width = Math.round((height * vw) / vh);
    for (const scale of [1, 2, 3]) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
      await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${width}" height="${height}" `)}</body></html>`);
      const target = path.join(out, `${name}${scale === 1 ? '' : `@${scale}x`}.png`);
      await page.screenshot({ path: target, omitBackground: true, clip: { x: 0, y: 0, width, height } });
      await page.close();
      manifest.push({ output: path.relative(root, target).replaceAll('\\', '/'), width: width * scale, height: height * scale });
    }
    manifest.push({ source: `apps/command-center/public/brand/${file}`, sha256: crypto.createHash('sha256').update(svg).digest('hex'), logicalSize: [width, height] });
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'SOURCE.md'), `# SANGGA Citizen raster marks\n\nRasterized by \`docs/evidence/sangga-v4/rasterize-brand.cjs\` from the committed Command Center vectors with installed Chrome (Playwright channel chrome), transparent background. Mobile has no SVG renderer dependency, so these PNGs carry the same artwork. The vectors are the documented reconstruction described in \`apps/command-center/public/brand/SOURCE.md\`; they are not the owner's original V3 production artwork. Re-run the script after the owner supplies the production vectors.\n\n\`\`\`json\n${JSON.stringify(manifest, null, 2)}\n\`\`\`\n`);
  console.log(`wrote ${manifest.length} entries to ${out}`);
})().catch((error) => { console.error(error); process.exit(1); });
