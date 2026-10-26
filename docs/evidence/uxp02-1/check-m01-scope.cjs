const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '../../..');
const mobileRequire = createRequire(path.join(root, 'apps/mobile/package.json'));
const ts = mobileRequire('typescript');
const baseline = '0e84eddf3e633979b59c5c37e7196ad00b408044';
const appPath = 'apps/mobile/App.tsx';
const beforeText = execFileSync('git', ['show', `${baseline}:${appPath}`], { cwd: root, encoding: 'utf8' });
const afterText = fs.readFileSync(path.join(root, appPath), 'utf8');
const parse = text => ts.createSourceFile(appPath, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const before = parse(beforeText);
const after = parse(afterText);
const printer = ts.createPrinter({ removeComments: true });
const print = (node, source) => printer.printNode(ts.EmitHint.Unspecified, node, source);
const functions = source => new Map(source.statements
  .filter(ts.isFunctionDeclaration)
  .filter(node => node.name)
  .map(node => [node.name.text, node]));
const beforeFunctions = functions(before);
const afterFunctions = functions(after);
const homeFunctions = new Set(['App', 'AppHeader', 'HomeScreen', 'HomeStatusCard', 'BottomNav', 'ContextMetric', 'countResponderTypes']);
let unchangedFunctions = 0;
for (const [name, node] of beforeFunctions) {
  if (homeFunctions.has(name)) continue;
  assert(afterFunctions.has(name), `${name} was removed`);
  assert.equal(print(afterFunctions.get(name), after), print(node, before), `${name} changed outside M01`);
  unchangedFunctions++;
}
const appLogic = (source, node) => node.body.statements
  .filter(statement => !ts.isReturnStatement(statement))
  .map(statement => print(statement, source)).join('\n');
assert.equal(appLogic(after, afterFunctions.get('App')), appLogic(before, beforeFunctions.get('App')),
  'App state, effects, requests or navigation callbacks changed');
const styles = source => {
  const declaration = source.statements.filter(ts.isVariableStatement)
    .flatMap(statement => [...statement.declarationList.declarations])
    .find(node => node.name.getText(source) === 'styles');
  return new Map(declaration.initializer.arguments[0].properties.map(node => [node.name.getText(source), node]));
};
const beforeStyles = styles(before);
const afterStyles = styles(after);
const homeStyle = name => /^(home|sos|silent|context)/.test(name)
  || ['headerHome', 'headerSideHome', 'myStatusSection', 'statusCards'].includes(name);
let unchangedStyles = 0;
for (const [name, node] of beforeStyles) {
  if (homeStyle(name)) continue;
  assert(afterStyles.has(name), `${name} was removed`);
  assert.equal(print(afterStyles.get(name), after), print(node, before), `${name} changed outside M01`);
  unchangedStyles++;
}
const themePath = 'apps/mobile/src/theme/resqcity-theme.ts';
assert.equal(fs.readFileSync(path.join(root, themePath), 'utf8').replace(/\r\n/g, '\n'),
  execFileSync('git', ['show', `${baseline}:${themePath}`], { cwd: root, encoding: 'utf8' }).replace(/\r\n/g, '\n'));
assert(!afterFunctions.get('HomeScreen').getText(after).includes('<Image'), 'Home still uses raster artwork');
assert(!afterFunctions.get('HomeScreen').getText(after).includes('Citywide services'), 'Removed optional Citywide view returned');
assert(!afterFunctions.has('ContextMetric'), 'Unused Citywide metric component remains');
assert(!afterFunctions.has('countResponderTypes'), 'Unused Citywide count helper remains');
const homeTheme = fs.readFileSync(path.join(root, 'apps/mobile/src/theme/sos-home-theme.ts'), 'utf8');
const colors = Object.fromEntries([...homeTheme.matchAll(/(\w+): '(#[\dA-F]{6})'/g)].map(match => [match[1], match[2]]));
const luminance = hex => {
  const rgb = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};
const contrast = (a, b) => {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
};
const ratios = {};
for (const [foreground, background] of [['text', 'canvas'], ['secondary', 'surface'], ['warning', 'surface'],
  ['success', 'surface'], ['text', 'sosSurface'], ['critical', 'canvas']]) {
  const ratio = contrast(colors[foreground], colors[background]);
  assert(ratio >= 4.5, `${foreground}/${background}: ${ratio} fails 4.5:1`);
  ratios[`${foreground}/${background}`] = Number(ratio.toFixed(3));
}
console.log(JSON.stringify({ baseline, unchangedFunctions, unchangedStyles,
  appLogicUnchanged: true, sharedThemeUnchanged: true, homeRasterRemoved: true, contrast: ratios }, null, 2));
