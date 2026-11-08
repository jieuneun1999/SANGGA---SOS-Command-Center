// Preview evidence for the unmounted Welcome component: server-renders the actual
// React Native component through React Native Web, then screenshots it in Chrome.
// It is a component render, not an app launch; App never shows Welcome.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '../../..');
const mobile = path.join(root, 'apps/mobile');
const requireMobile = createRequire(path.join(mobile, 'package.json'));
const ts = requireMobile('typescript');
const React = requireMobile('react');
const { renderToStaticMarkup } = requireMobile('react-dom/server');
const nativeWeb = requireMobile('react-native-web');
const { chromium } = createRequire(path.join(root, 'apps/command-center/package.json'))('@playwright/test');
const outputDir = path.resolve(process.argv[2] ?? path.join(root, 'tmp/v4-evidence/mobile-after'));

const cache = new Map();
function load(file) {
  const resolved = path.extname(file) ? file : ['.ts', '.tsx'].map((ext) => file + ext).find(fs.existsSync);
  if (!resolved || !resolved.startsWith(mobile)) throw new Error(`Unexpected local module: ${file}`);
  if (cache.has(resolved)) return cache.get(resolved).exports;
  if (resolved.endsWith('.png')) {
    const hi = resolved.replace(/\.png$/, '@3x.png');
    return { uri: `data:image/png;base64,${fs.readFileSync(fs.existsSync(hi) ? hi : resolved).toString('base64')}` };
  }
  const module = { exports: {} };
  cache.set(resolved, module);
  const output = ts.transpileModule(fs.readFileSync(resolved, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const localRequire = (id) => {
    if (id === 'react-native') return nativeWeb;
    if (id === '@expo/vector-icons') return { MaterialCommunityIcons: () => null };
    if (id.startsWith('.')) return load(path.resolve(path.dirname(resolved), id));
    return requireMobile(id);
  };
  new Function('require', 'module', 'exports', output)(localRequire, module, module.exports);
  return module.exports;
}

(async () => {
  const { WelcomeScreen } = load(path.join(mobile, 'src/WelcomeScreen.tsx'));
  const { ResQCityScreenBackground } = load(path.join(mobile, 'src/ResQCityScreenBackground.tsx'));
  const browser = await chromium.launch({ channel: 'chrome' });
  fs.mkdirSync(outputDir, { recursive: true });
  for (const [width, height] of [[393, 852], [360, 740]]) {
    const signals = [{ label: 'Location ready', color: '#55B896' }, { label: 'Online', color: '#55B896' }];
    const markup = renderToStaticMarkup(React.createElement(nativeWeb.View, { style: { width, height } },
      React.createElement(ResQCityScreenBackground, null, React.createElement(WelcomeScreen, { signals, onContinue: () => {}, onReports: () => {} }))));
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${nativeWeb.StyleSheet.getSheet().textContent}body{margin:0;background:#07090D;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}</style></head><body>${markup}</body></html>`;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: path.join(outputDir, `welcome-preview-${width}x${height}.png`) });
    await page.close();
  }
  await browser.close();
  console.log(`welcome previews -> ${outputDir}`);
})().catch((error) => { console.error(error); process.exit(1); });
