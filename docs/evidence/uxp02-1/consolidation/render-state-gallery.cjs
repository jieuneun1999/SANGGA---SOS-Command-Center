/* Read-only SSR evidence: actual RN components + RN Web CSS, synthetic props, no App mount. */
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../../..');
const mobile = path.join(root, 'apps/mobile');
const requireMobile = createRequire(path.join(mobile, 'package.json'));
const ts = requireMobile('typescript');
const React = requireMobile('react');
const { renderToStaticMarkup } = requireMobile('react-dom/server');
const nativeWeb = requireMobile('react-native-web');
let viewport = { width: 411, height: 891, scale: 1, fontScale: 1 };
const native = { ...nativeWeb, useWindowDimensions: () => viewport };
const noop = () => undefined;
const vendor = path.dirname(requireMobile.resolve('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Feather.json'));
function iconComponent(name) {
  const glyphs = JSON.parse(fs.readFileSync(path.join(vendor, `${name}.json`), 'utf8'));
  return Object.assign(({ name: glyph, size, color, style }) => React.createElement(nativeWeb.Text, {
    style: [style, { fontFamily: name, fontSize: size, color, lineHeight: size }], 'aria-hidden': true,
  }, String.fromCodePoint(glyphs[glyph])), { glyphMap: glyphs });
}
const icons = { Feather: iconComponent('Feather'), MaterialCommunityIcons: iconComponent('MaterialCommunityIcons') };
const cache = new Map();
function load(file) {
  const resolved = path.extname(file) ? file : ['.ts', '.tsx'].map((ext) => file + ext).find(fs.existsSync);
  if (!resolved || !resolved.startsWith(mobile)) throw new Error(`Unexpected local module: ${file}`);
  if (cache.has(resolved)) return cache.get(resolved).exports;
  if (resolved.endsWith('.png')) return { uri: `data:image/png;base64,${fs.readFileSync(resolved).toString('base64')}` };
  const module = { exports: {} }; cache.set(resolved, module);
  let source = fs.readFileSync(resolved, 'utf8');
  if (resolved === path.join(mobile, 'App.tsx')) source += '\nexport { AppHeader as EvidenceHeader };';
  const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  function localRequire(id) {
    if (id === 'react-native') return native;
    if (id === '@expo/vector-icons') return icons;
    if (id === 'react-native-safe-area-context') return { SafeAreaView: nativeWeb.View, SafeAreaProvider: nativeWeb.View, useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) };
    if (id === 'expo-status-bar') return { StatusBar: () => null };
    if (['expo-location', 'expo-sqlite', '@react-native-community/netinfo'].includes(id)) return {};
    if (id.startsWith('.')) return load(path.resolve(path.dirname(resolved), id.replace(/\.js$/, '')));
    return requireMobile(id);
  }
  new Function('require', 'module', 'exports', output)(localRequire, module, module.exports);
  return module.exports;
}
const ui = load(path.join(mobile, 'App.tsx'));
const { ResQCityScreenBackground } = load(path.join(mobile, 'src/ResQCityScreenBackground.tsx'));
const makeRecord = (status, id = 'SYNTHETIC-ONLY') => ({
  clientReportId: id, status, retryCount: status === 'ERROR' ? 2 : 0,
  createdAt: '2026-10-26T10:00:00Z', updatedAt: '2026-10-26T10:05:00Z',
  payload: { clientReportId: id, emergencyType: 'MEDICAL', peopleCount: 2, latitude: 14.676, longitude: 121.0437, reportedAt: '2026-10-26T10:00:00Z', description: 'Synthetic visual-review fixture. No emergency has been submitted.' },
  ...(status === 'SENT' ? { serverId: 101, serverReference: 'TEST-ONLY-101' } : {}),
});
const common = { isOnline: true, isSubmitting: false, onRetry: noop, onViewStatus: noop, onNew: noop, onHome: noop };
const reports = { ...common, queueReadState: 'ready', storeError: '', onRefresh: noop, onRetryAll: noop, onOpen: noop };
const result = { ...common, storeError: '', observedReport: null, statusCheckedAt: null, statusReadState: 'idle' };
const variants = [
  ['M05 / offline', 'progress', ui.TransmissionScreen, { ...common, record: makeRecord('PENDING'), isOnline: false }],
  ['M05 / queued online', 'progress', ui.TransmissionScreen, { ...common, record: makeRecord('PENDING') }],
  ['M05 / send error', 'progress', ui.TransmissionScreen, { ...common, record: makeRecord('ERROR') }],
  ['M05 / sent', 'progress', ui.TransmissionScreen, { ...common, record: makeRecord('SENT') }],
  ['M06 / empty', 'reports', ui.ReportsScreen, { ...reports, records: [] }],
  ['M06 / mixed history', 'reports', ui.ReportsScreen, { ...reports, records: [makeRecord('SENT'), makeRecord('PENDING', 'TEST-PENDING'), makeRecord('ERROR', 'TEST-ERROR')] }],
  ['M06 / read error', 'reports', ui.ReportsScreen, { ...reports, records: [], queueReadState: 'unavailable', storeError: 'Could not read saved reports on this device.' }],
  ['M07 / awaiting readback', 'status', ui.ResultScreen, { ...result, record: makeRecord('SENT') }],
  ['M07 / verified', 'status', ui.ResultScreen, { ...result, record: makeRecord('SENT'), observedReport: { id: '101', reference: 'TEST-ONLY-101', status: 'VERIFIED', receivedAt: '2026-10-26T10:01:00Z' }, statusReadState: 'available', statusCheckedAt: '2026-10-26T10:05:00Z' }],
];
const frames = [];
for (const [width, height] of [[411, 891], [360, 740]]) {
  viewport = { width, height, scale: 1, fontScale: 1 };
  for (const [label, screen, Component, props] of variants) {
    const title = screen === 'reports' ? undefined : ui.getAppHeaderTitle(screen, props.record, props.isOnline, false, props.observedReport ?? null);
    const content = React.createElement(nativeWeb.View, { style: { width, height, backgroundColor: '#07090D' } },
      React.createElement(ui.EvidenceHeader, { screen, savedCount: 0, title, onBack: noop, onReports: noop }),
      React.createElement(ResQCityScreenBackground, null,
        React.createElement(nativeWeb.View, { style: { flex: 1, minHeight: 0 } }, React.createElement(Component, props),
          React.createElement(ui.BottomNav, { active: screen === 'reports' ? 'reports' : 'progress', onHome: noop, onProgress: noop, onReports: noop }))));
    frames.push(`<article><h2>${label} · ${width} × ${height}</h2><div class="phone">${renderToStaticMarkup(content)}</div></article>`);
  }
}
const fonts = ['Feather', 'MaterialCommunityIcons'].map((name) => `@font-face{font-family:${name};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(vendor, '../Fonts', `${name}.ttf`)).toString('base64')}) format('truetype');font-display:block;}`).join('\n');
const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(mobile, 'App.tsx'))).digest('hex');
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ResQCity source-rendered state references</title><style>${nativeWeb.StyleSheet.getSheet().textContent}\n${fonts}\nbody{margin:0;padding:24px;background:#15181e;color:#f5f7fb;font-family:Arial,sans-serif}h1{font-size:24px}h2{font-size:14px}p{max-width:900px;line-height:1.5;color:#b6c1d0}.gallery{display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start}.phone{border:1px solid #2b3f55;border-radius:20px;overflow:hidden;pointer-events:none}article{margin-bottom:20px}code{overflow-wrap:anywhere}</style><h1>ResQCity · M05–M07 state references</h1><p>Static server rendering of the current React Native components through React Native Web. Synthetic records only. App is never mounted; no location capture, store, transport, API request or incident submission occurs. Controls are inert. This artifact is not a browser screenshot or proof of layout, gestures, runtime motion, native behavior or owner acceptance. Inspect in an actual browser before acceptance.</p><p>App SHA-256 <code>${hash}</code>. Insets 0; normal text scale. Future lifecycle stages remain awaiting.</p><main class="gallery">${frames.join('\n')}</main></html>`;
const destination = path.join(root, 'tmp/uxp02-1-mobile-gallery/index.html');
fs.mkdirSync(path.dirname(destination), { recursive: true });
fs.writeFileSync(destination, html);
console.log(`Generated ${variants.length * 2} source-rendered references: ${destination}`);
