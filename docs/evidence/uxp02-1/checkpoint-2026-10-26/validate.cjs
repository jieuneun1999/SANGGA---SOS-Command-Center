/* eslint-env node */
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../../..');
const cwd = path.join(root, 'apps/mobile');
const selected = process.argv.slice(2);
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
const sourceFiles = ['apps/mobile/App.tsx', 'apps/mobile/package.json', 'pnpm-lock.yaml',
  'apps/mobile/src/sos/transport.ts', 'apps/mobile/src/sos/transport.test.ts',
  'apps/mobile/src/MobilePrimitives.tsx', 'apps/mobile/src/LocationMapPreview.tsx',
  'apps/mobile/src/location-map.ts', 'apps/mobile/src/location-map.test.ts',
  'apps/mobile/src/theme/assets/quezon-city-location-preview.png',
  'apps/mobile/src/theme/resqcity-theme.ts', 'apps/mobile/src/theme/sos-home-theme.ts',
  'apps/mobile/src/ResQCityScreenBackground.tsx', 'apps/mobile/src/mobile-flow-presentation.test.tsx'];
const receipt = { observedAt: new Date().toISOString(), baselineHead: '6f03d25031c5ce7ce8384f3db9b274cacbe20e07',
  kind: 'Fresh non-destructive checkpoint validation; no SOS or database writes',
  sourceHashes: Object.fromEntries(sourceFiles.map(file => [file, sha(file)])), results: [] };
const commands = [
  ['transport-test-lint', cwd, ['node_modules/eslint/bin/eslint.js', 'src/sos/transport.test.ts', '--max-warnings', '0']],
  ['typecheck', cwd, ['node_modules/typescript/bin/tsc', '--noEmit']],
  ['lint', cwd, ['node_modules/eslint/bin/eslint.js', '.']],
  ['tests', cwd, ['node_modules/vitest/vitest.mjs', 'run', '--maxWorkers=1']],
  ['contrast', root, ['docs/evidence/uxp02/check-mobile-action-contrast.cjs']],
  ['preservation', root, ['docs/evidence/uxp02-1/consolidation/check-preservation.cjs']],
  ['android-export', cwd, ['node_modules/expo/bin/cli', 'export', '--platform', 'android', '--output-dir', 'dist/checkpoint-android', '--max-workers', '1']],
  ['web-export', cwd, ['node_modules/expo/bin/cli', 'export', '--platform', 'web', '--output-dir', 'dist/checkpoint-web', '--max-workers', '1']],
];
for (const [name, workdir, args] of commands) {
  if (selected.length && !selected.includes(name)) continue;
  console.log(`START ${name}`);
  const started = Date.now();
  const result = cp.spawnSync(process.execPath, args, { cwd: workdir, encoding: 'utf8', timeout: 600000,
    maxBuffer: 8 * 1024 * 1024, env: { ...process.env, NODE_DISABLE_COMPILE_CACHE: '1',
      NODE_OPTIONS: '--max-old-space-size=768', CI: '1', EXPO_OFFLINE: '1', EXPO_PUBLIC_API_URL: 'http://localhost:3000' } });
  const output = ((result.stdout || '') + (result.stderr || '')).replaceAll(root, '<WORKTREE>')
    .replaceAll(root.replaceAll('\\', '/'), '<WORKTREE>').replace(/\u001b\[[0-9;]*m/g, '')
    .replaceAll('\r\n', '\n').trimEnd();
  fs.writeFileSync(path.join(__dirname, `${name}.txt`), output ? output + '\n' : '');
  receipt.results.push({ name, command: ['node', ...args], cwd: path.relative(root, workdir) || '.',
    status: result.status === 0 ? 'PASS' : 'FAIL', exitCode: result.status,
    elapsedMs: Date.now() - started, ...(result.error ? { error: result.error.message.replaceAll(root, '<WORKTREE>') } : {}) });
  fs.writeFileSync(path.join(__dirname, selected.length ? 'followup-results.json' : 'validation-results.json'), JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify(receipt.results.at(-1)));
  if (result.status !== 0) { console.log(output.slice(-3000)); process.exitCode = 1; break; }
}
