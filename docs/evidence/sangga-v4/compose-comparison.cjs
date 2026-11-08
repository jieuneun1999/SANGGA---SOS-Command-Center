// Composes reference | before | after comparison boards from committed V4 renders and
// actual app captures. Usage: node compose-comparison.cjs <pairs.json> <outputDir> <panelWidth>
// pairs.json: [{ "name", "title", "reference"?, "before"?, "after" }], paths relative to repo root.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '../../..');
const { chromium } = createRequire(path.join(root, 'apps/command-center/package.json'))('@playwright/test');
const [pairsFile, outputDir, panelWidthArg] = process.argv.slice(2);
const pairs = JSON.parse(fs.readFileSync(pairsFile, 'utf8'));
const panelWidth = Number(panelWidthArg ?? 393);
const dataUri = (file) => `data:image/${path.extname(file).slice(1)};base64,${fs.readFileSync(path.join(root, file)).toString('base64')}`;

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: panelWidth * 3 + 120, height: 400 }, deviceScaleFactor: 1 });
  for (const pair of pairs) {
    const cell = (label, file) => `<figure><figcaption>${label}</figcaption>${file && fs.existsSync(path.join(root, file)) ? `<img src="${dataUri(file)}">` : '<div class="none">Not captured</div>'}<code>${file ?? 'n/a'}</code></figure>`;
    await page.setContent(`<!doctype html><html><head><style>
      body{margin:0;padding:20px;background:#15181e;color:#f5f7fb;font:14px system-ui,sans-serif}
      h1{font-size:17px;margin:0 0 14px}main{display:flex;gap:20px;align-items:flex-start}
      figure{margin:0;width:${panelWidth}px}figcaption{font-weight:600;margin-bottom:8px;color:#b6c1d0}
      img{width:${panelWidth}px;display:block;border:1px solid #2b3f55;border-radius:6px}
      code{display:block;margin-top:6px;font-size:10.5px;color:#8594a7;overflow-wrap:anywhere}
      .none{height:200px;display:grid;place-items:center;border:1px dashed #2b3f55;color:#8594a7}
    </style></head><body><h1>${pair.title}</h1><main>${cell('V4 reference render (synthetic design)', pair.reference)}${cell('Before (actual app)', pair.before)}${cell('After V4 (actual app)', pair.after)}</main></body></html>`, { waitUntil: 'load' });
    const height = await page.evaluate(() => document.body.scrollHeight);
    await page.setViewportSize({ width: panelWidth * 3 + 120, height });
    await page.screenshot({ path: path.join(outputDir, `${pair.name}.jpg`), type: 'jpeg', quality: 84 });
  }
  await browser.close();
  console.log(`${pairs.length} boards -> ${outputDir}`);
})().catch((error) => { console.error(error); process.exit(1); });
