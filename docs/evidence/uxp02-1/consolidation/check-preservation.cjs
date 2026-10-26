const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../../../..');
const ts = require(path.join(root, 'apps/mobile/node_modules/typescript'));
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const parse = (file) => ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const baseline = JSON.parse(read('docs/evidence/uxp02-1/consolidation/approved-baseline.json'));
const after = parse('apps/mobile/App.tsx');
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed });
function functionText(source, name) {
  const node = source.statements.find((item) => ts.isFunctionDeclaration(item) && item.name?.text === name);
  assert(node, name);
  return printer.printNode(ts.EmitHint.Unspecified, node, source)
    .replaceAll('ReportAction', 'MobileButton')
    .replaceAll('useRef<ScrollViewInstance>', 'useRef<ScrollView>')
    .replaceAll('useRef<ViewInstance>', 'useRef<View>');
}
for (const name of ['HomeScreen', 'HomeStatusPanel', 'BrandShield', 'CategoryScreen', 'DetailsScreen', 'ReviewScreen', 'ReportStep']) {
  assert.equal(hash(functionText(after, name)), baseline.functions[name], `${name} must retain accepted content, callbacks and geometry`);
}
let appAfter = functionText(after, 'App');
appAfter = appAfter.replace('queueReadState={queueReadState} storeError={storeError} isOnline={isOnline} onRefresh={() => void refreshQueue()} ', '');
assert.equal(hash(appAfter), baseline.functions.App, 'App state, queue, location, submission and navigation remain unchanged except Reports presentation props');
function evaluate(file) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports }, { timeout: 1000 });
  return exports;
}
const newMaterial = evaluate('apps/mobile/src/theme/resqcity-theme.ts');
assert.equal(hash(JSON.stringify(newMaterial.RC_MATERIAL)), baseline.materialSha256, 'Accepted material values must remain exact');
assert.equal(hash(newMaterial.RC_ATMOSPHERE), baseline.atmosphereSha256, 'Accepted atmosphere must remain exact');
const mapFiles = JSON.parse(read('docs/evidence/uxp02-1/consolidation/map-baseline-hashes.json'));
for (const entry of mapFiles) {
  const relative = entry.Path.replaceAll('\\', '/').slice(entry.Path.replaceAll('\\', '/').indexOf('apps/mobile'));
  const actual = hash(fs.readFileSync(path.join(root, relative)));
  assert.equal(actual.toUpperCase(), entry.Hash.toUpperCase(), `Preserve map: ${relative}`);
}
console.log('PASS: accepted M01–M04 functions, App behavior, exact material/atmosphere, and all four map hashes preserved.');
