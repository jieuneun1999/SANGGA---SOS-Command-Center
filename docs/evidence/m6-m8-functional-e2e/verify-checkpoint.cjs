// Read-only scope/privacy/source audit; writes only its two evidence receipts.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const evidence = path.relative(root, __dirname).replaceAll('\\', '/');
const baseline = 'e21701b301ab06bf83ad49fec5e34fc6459fa738';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const filesFrom = value => value.split(/\r?\n/).filter(Boolean);
const hash = file => createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
const source = [
  'apps/api/src/incidents/incident.repository.spec.ts',
  'apps/api/src/incidents/incident.repository.ts',
  'apps/api/src/incidents/incident.service.spec.ts',
  'apps/api/src/incidents/incident.types.ts',
  'apps/api/src/sos/oracle.repository.spec.ts',
  'apps/api/src/sos/oracle.repository.ts',
  'apps/api/test/incidents.e2e-spec.ts',
  'apps/command-center/components/resource-inspector.tsx',
  'apps/command-center/e2e/fixtures.ts',
  'apps/command-center/e2e/functional-read-model.spec.ts',
  'apps/command-center/lib/operational-links.test.ts',
  'apps/command-center/lib/operational-links.ts',
  'apps/command-center/lib/operational-types.ts',
  'apps/command-center/lib/operations-client.test.ts',
  'apps/command-center/lib/operations-client.ts',
  'apps/command-center/lib/operations-state.test.ts',
  'apps/command-center/lib/operations-state.ts',
  'apps/command-center/lib/operator-overview-model.test.ts',
  'apps/mobile/App.tsx',
  'apps/mobile/src/sos/transport.test.ts',
  'apps/mobile/src/sos/transport.ts',
  'apps/mobile/src/sos/web-recovery.test.ts',
];
const documents = [
  'state.md', 'docs/README.md', 'apps/api/test/live/README.md',
  'implementation/ResQCity_M6-M8_Operational_Response_Core_ExecPlan.md',
  'docs/milestones/m6-m8-operational-response-core-report.md',
];
const audit = { checkedAt: new Date().toISOString(), result: 'FAIL', baseline, checks: {} };
try {
  assert.equal(git('rev-parse', 'HEAD'), baseline);
  assert.equal(git('branch', '--show-current'), 'codex/m6-m8-functional-e2e');
  assert.equal(git('diff', '--cached', '--name-only'), '', 'No staged changes authorized');
  const changed = filesFrom(git('diff', '--name-only'));
  assert.deepEqual(changed.filter(file => !source.includes(file) && !documents.includes(file)), []);
  assert.deepEqual(filesFrom(git('ls-files', '--others', '--exclude-standard', '--', 'apps'))
    .filter(file => !source.includes(file)), []);
  audit.checks.exactChangeScope = 'PASS';
  assert.equal(git('diff', '--check'), '');
  audit.checks.whitespace = 'PASS';
  assert.equal(git('diff', '--name-only', baseline, '--', 'database', 'n8n',
    'apps/api/src/auth', 'pnpm-lock.yaml', 'apps/mobile/package.json',
    'apps/api/package.json', 'apps/command-center/package.json',
    'implementation/ResQCity_Project_Concept_Frozen_Implementation.md', 'docs/design'), '');
  audit.checks.frozenBackendAuthDependenciesAndDesign = 'PASS: unchanged';
  const oldNote = 'Available-only snapshot. This is not the complete team roster.';
  const newNote = 'Recorded responders and their current states in this snapshot.';
  const inspector = 'apps/command-center/components/resource-inspector.tsx';
  const originalInspector = execFileSync('git', ['show', `HEAD:${inspector}`], { cwd: root, encoding: 'utf8' });
  assert.equal(originalInspector.replace(oldNote, newNote), fs.readFileSync(path.join(root, inspector), 'utf8'));
  audit.checks.inspectorPresentation = 'PASS: only the truthful responder note changes';
  const evidenceFiles = fs.readdirSync(__dirname, { recursive: true })
    .filter(file => fs.statSync(path.join(__dirname, file)).isFile())
    .map(file => `${evidence}/${file.replaceAll('\\', '/')}`)
    .filter(file => !file.endsWith('/checkpoint-audit.json') && !file.endsWith('/source-manifest.json'));
  const selected = [...new Set([...source, ...documents, ...evidenceFiles])].sort();
  const matches = [];
  const patterns = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
    /https?:\/\/[^\s/:'"<>]+:[^\s/@'"<>]+@/];
  let textFiles = 0;
  for (const file of selected.filter(file => !file.endsWith('.png'))) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    textFiles++;
    if (patterns.some(pattern => pattern.test(text))
      || (process.env.RESQCITY_AUDIT_SECRET && text.includes(process.env.RESQCITY_AUDIT_SECRET))) matches.push(file);
  }
  assert.deepEqual(matches, [], 'Possible secret found: print only filenames, never matching lines');
  audit.checks.sensitiveText = { result: 'PASS', files: textFiles,
    exactCredentialCompared: Boolean(process.env.RESQCITY_AUDIT_SECRET), matches: [] };
  const receipt = JSON.parse(fs.readFileSync(path.join(__dirname, 'live-flow-receipt.json'), 'utf8'));
  assert.equal(receipt.result, 'PASS');
  assert.ok(receipt.cleanup.startsWith('PASS'));
  assert.deepEqual(receipt.after, receipt.before);
  assert.deepEqual(receipt.pageErrors, []);
  const raw = `tmp/m6-m8-functional-e2e/${receipt.run}`;
  assert.equal(hash(`${evidence}/live-flow-receipt.json`), hash(`${raw}/receipt.json`));
  const captures = evidenceFiles.filter(file => file.includes('/rendered/'));
  assert.equal(captures.length, 6);
  for (const capture of captures) assert.equal(hash(capture), hash(`${raw}/${path.basename(capture)}`));
  audit.checks.liveReceiptAndCuratedProvenance = { result: 'PASS', run: receipt.run,
    checks: receipt.checks.length, exactCounts: Object.keys(receipt.before).length, unchangedCopies: captures.length };
  for (const doc of [...documents, ...evidenceFiles.filter(file => file.endsWith('.md'))]) {
    const text = fs.readFileSync(path.join(root, doc), 'utf8');
    for (const match of text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      const target = match[1].replace(/^<|>$/g, '').split('#')[0];
      if (!target || /^[a-z]+:/i.test(target)) continue;
      assert.ok(fs.existsSync(path.resolve(root, path.dirname(doc), target)), `Missing link ${doc}: ${target}`);
    }
  }
  audit.checks.selectedMarkdownLinks = 'PASS';
  fs.writeFileSync(path.join(__dirname, 'source-manifest.json'), JSON.stringify({
    baseline, branch: git('branch', '--show-current'), scope: 'Reviewed local files only; historical untracked archives excluded',
    files: selected.map(file => ({ path: file, sha256: hash(file), bytes: fs.statSync(path.join(root, file)).size })),
    unchangedCriticalPaths: 'Database, n8n, auth implementation, dependency manifests/lockfile, frozen master/design',
  }, null, 2));
  audit.result = 'PASS';
} catch (error) {
  audit.failure = String(error);
  process.exitCode = 1;
} finally {
  fs.writeFileSync(path.join(__dirname, 'checkpoint-audit.json'), JSON.stringify(audit, null, 2));
  console.log(JSON.stringify(audit, null, 2));
}
