const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const root = path.resolve(__dirname, '../../../..');
const hash = filename => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, filename))).digest('hex');
const sourcePaths = () => cp.execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'apps/command-center', 'apps/mobile', 'apps/api', 'database', 'pnpm-lock.yaml'], { cwd: root, encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean).sort();
const snapshot = () => Object.fromEntries(sourcePaths().map(filename => [filename, hash(filename)]));
const receipt = path.join(__dirname, 'exercised-source.json');
if (process.argv.includes('--record')) {
  fs.writeFileSync(receipt, JSON.stringify({ capturedAt: new Date().toISOString(), head: cp.execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), inputs: snapshot() }, null, 2) + '\n');
  process.stdout.write('Source snapshot recorded.\n');
} else {
  const saved = JSON.parse(fs.readFileSync(receipt, 'utf8'));
  const current = snapshot();
  const changed = [...new Set([...Object.keys(current), ...Object.keys(saved.inputs)])].filter(filename => current[filename] !== saved.inputs[filename]);
  const allowed = new Set(['apps/command-center/components/facilities-workspace.tsx', 'apps/command-center/e2e/c03-convergence.spec.ts', 'apps/command-center/lib/facilities-workspace-model.ts', 'apps/command-center/lib/facilities-workspace-model.test.ts', 'apps/command-center/components/map-view.tsx', 'apps/command-center/components/map-view.module.css', 'apps/command-center/components/map-view.test.ts', 'apps/command-center/components/app-shell.tsx', 'apps/command-center/app/page.module.css']);
  const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline-source.json'), 'utf8')).inputs;
  const unexpected = Object.keys(baseline).filter(filename => !allowed.has(filename) && current[filename] !== baseline[filename]);
  const result = { checkedAt: new Date().toISOString(), sourceInputs: Object.keys(current).length, changedSinceSnapshot: changed, priorInputsPreserved: Object.keys(baseline).filter(filename => current[filename] === baseline[filename]).length, scopedExistingChanges: Object.keys(baseline).filter(filename => allowed.has(filename) && current[filename] !== baseline[filename]), unexpectedBaselineChanges: unexpected };
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  if (changed.length || unexpected.length) process.exitCode = 1;
}
