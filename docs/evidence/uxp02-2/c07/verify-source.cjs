const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const root = path.resolve(__dirname, '../../../..');
const hash = filename => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, filename))).digest('hex');
const git = args => cp.execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const paths = () => git(['ls-files', '--cached', '--others', '--exclude-standard', '--', 'apps/command-center', 'apps/mobile', 'apps/api', 'database', 'pnpm-lock.yaml']).split(/\r?\n/).filter(Boolean).sort();
const snapshot = () => Object.fromEntries(paths().map(filename => [filename, hash(filename)]));
const receipt = path.join(__dirname, 'exercised-source.json');
const allowed = new Set(['components/history-workspace.tsx', 'components/history-record-inspector.tsx', 'components/history-workspace.module.css', 'app/page.module.css', 'lib/history-workspace-model.ts', 'lib/history-workspace-model.test.ts', 'e2e/c07-fixture.ts', 'e2e/c07-convergence.spec.ts'].map(file => `apps/command-center/${file}`));
if (process.argv.includes('--record')) {
 fs.writeFileSync(receipt, JSON.stringify({ capturedAt: new Date().toISOString(), head: git(['rev-parse','HEAD']), inputs: snapshot() }, null, 2) + '\n');
 process.stdout.write('C07 exercised source snapshot recorded.\n');
} else {
 const saved = JSON.parse(fs.readFileSync(receipt, 'utf8'));
 const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline-source.json'), 'utf8')).inputs;
 const current = snapshot();
 const changedSinceSnapshot = [...new Set([...Object.keys(current), ...Object.keys(saved.inputs)])].filter(file => current[file] !== saved.inputs[file]);
 const changes = [...new Set([...Object.keys(current), ...Object.keys(baseline)])].filter(file => current[file] !== baseline[file]);
 const unexpectedChanges = changes.filter(file => !allowed.has(file));
 const frozen = 'implementation/ResQCity_Project_Concept_Frozen_Implementation.md';
 const frozenUnchanged = git(['diff','HEAD','--name-only','--',frozen]) === '';
 const result = { checkedAt: new Date().toISOString(), branch: git(['branch','--show-current']), head: git(['rev-parse','HEAD']), sourceInputs: Object.keys(current).length, changedSinceSnapshot, scopedChanges: changes, priorInputsPreserved: Object.keys(baseline).filter(file => current[file] === baseline[file]).length, unexpectedChanges, frozenMaster: { path: frozen, sha256: hash(frozen), unchangedFromHead: frozenUnchanged }, stagedPaths: git(['diff','--cached','--name-only']).split(/\r?\n/).filter(Boolean) };
 fs.writeFileSync(path.join(__dirname,'source-verification.json'), JSON.stringify(result,null,2)+'\n');
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
 if(changedSinceSnapshot.length || unexpectedChanges.length || !frozenUnchanged) process.exitCode=1;
}
