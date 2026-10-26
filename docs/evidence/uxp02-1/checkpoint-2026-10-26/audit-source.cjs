const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const baselineHead = '6f03d25031c5ce7ce8384f3db9b274cacbe20e07';
function importers(source) {
  const section = source.replaceAll('\r\n', '\n').match(/^importers:\n([\s\S]*?)^packages:/m)[1];
  return Object.fromEntries([...section.matchAll(/^  (\S.*):\n([\s\S]*?)(?=^  \S|$(?![\s\S]))/gm)]
    .map(match => [match[1], match[2].trim()]));
}
const before = importers(cp.execFileSync('git', ['show', `${baselineHead}:pnpm-lock.yaml`], { cwd: root, encoding: 'utf8' }));
const after = importers(read('pnpm-lock.yaml'));
assert.deepEqual(Object.keys(after), Object.keys(before));
const changed = Object.keys(after).filter(name => after[name] !== before[name]);
assert.deepEqual(changed, ['apps/mobile']);
const installed = Object.fromEntries(['expo', 'react-native', 'react', 'expo-location', 'expo-sqlite']
  .map(name => [name, JSON.parse(read(`apps/mobile/node_modules/${name}/package.json`)).version]));
assert.equal(installed.expo, '58.0.19');
assert.equal(installed['react-native'], '0.88.0');
assert.equal(installed.react, '19.3.0');
const ts = require(path.join(root, 'apps/mobile/node_modules/typescript'));
const emitted = ts.transpileModule(read('apps/mobile/App.tsx'), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }
}).outputText;
const approved = JSON.parse(read('docs/evidence/uxp02-1/checkpoint-2026-10-26/approved-emitted-app.json'));
assert.equal(hash(emitted), approved.emittedJavaScriptSha256, 'SDK type alignment must not change emitted App');
const noProductChanges = cp.execFileSync('git', ['diff', '--name-only', baselineHead, '--',
  'apps/api', 'apps/command-center', 'database', 'n8n', 'implementation/ResQCity_Project_Concept_Frozen_Implementation.md'],
{ cwd: root, encoding: 'utf8' }).trim();
assert.equal(noProductChanges, '');
cp.execFileSync('git', ['diff', '--check'], { cwd: root });
const result = { observedAt: new Date().toISOString(), baselineHead, status: 'PASS', changedImporters: changed,
  nonMobileImportersPreserved: true, nonMobileImporterHashes: Object.fromEntries(Object.keys(after)
    .filter(key => key !== 'apps/mobile').map(key => [key, hash(after[key])])),
  installedVersions: installed, emittedAppPreserved: true,
  mapHashGate: 'consolidation/check-preservation.cjs', forbiddenProductChanges: false, diffWhitespace: 'PASS' };
fs.writeFileSync(path.join(__dirname, 'source-audit.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
