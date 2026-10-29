const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const relative = file => path.relative(root, file).replaceAll('\\', '/');
const evidence = relative(__dirname);
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const lines = value => value.split(/\r?\n/).filter(Boolean);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const bytesAt = file => fs.readFileSync(path.join(root, file));
const gitBlob = revision => execFileSync('git', ['show', revision], {
  cwd: root, maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
});
const manifest = JSON.parse(bytesAt(`${evidence}/source-manifest.json`));
const staged = process.argv.includes('--staged');
const writeReceipt = process.argv.includes('--write-receipt');
assert.ok(!(staged && writeReceipt), 'Do not mutate evidence while checking the staged candidate');
const audit = { schemaVersion: 2, checkedAt: new Date().toISOString(), result: 'FAIL',
  branch: manifest.branch, baseline: manifest.baseline, sourceCommit: manifest.sourceCommit,
  method: 'Publication verification only. No application test or Oracle action is run.', checks: {} };
try {
  assert.equal(git('branch', '--show-current'), manifest.branch);
  git('merge-base', '--is-ancestor', manifest.baseline, 'HEAD');
  git('merge-base', '--is-ancestor', manifest.sourceCommit, 'HEAD');
  assert.equal(manifest.validatedSourceFiles.length, 22);
  for (const file of manifest.files) assert.equal(digest(bytesAt(file.path)), file.sha256, `File drift: ${file.path}`);
  for (const file of manifest.validatedSourceFiles) {
    assert.equal(digest(bytesAt(file.path)), file.sha256, `Tested source drift: ${file.path}`);
    const committed = gitBlob(`${manifest.sourceCommit}:${file.path}`);
    assert.equal(digest(committed), file.sha256, `Source commit mismatch: ${file.path}`);
  }
  audit.checks.testedSource = 'PASS: all 22 tested source/test files match validated bytes and functional commit';
  const allowed = new Set(manifest.publicationFiles);
  const changed = lines(git('diff', '--name-only', manifest.baseline));
  assert.deepEqual(changed.filter(file => !allowed.has(file)), []);
  const stagedPaths = lines(git('diff', '--cached', '--name-only'));
  assert.deepEqual(stagedPaths.filter(file => !allowed.has(file)), []);
  assert.equal(git('diff', '--check'), '');
  assert.equal(git('diff', '--cached', '--check'), '');
  if (staged) {
    const expected = manifest.publicationFiles.filter(file => {
      try { return !bytesAt(file).equals(gitBlob(`HEAD:${file}`)); }
      catch { return true; }
    }).sort();
    assert.deepEqual([...stagedPaths].sort(), expected, 'Staged paths must exactly match the reviewed remaining candidate');
    for (const file of manifest.publicationFiles) {
      const index = gitBlob(`:${file}`);
      assert.ok(bytesAt(file).equals(index), `Index/worktree mismatch: ${file}`);
    }
  }
  audit.checks.scopeAndWhitespace = 'PASS';
  assert.equal(git('diff', '--name-only', manifest.baseline, '--', 'database', 'n8n', 'apps/api/src/auth',
    'pnpm-lock.yaml', 'apps/mobile/package.json', 'apps/api/package.json', 'apps/command-center/package.json',
    'implementation/ResQCity_Project_Concept_Frozen_Implementation.md', 'docs/design'), '');
  audit.checks.protectedImplementation = 'PASS: unchanged database, auth, dependencies, frozen design and M9';
  const receipt = JSON.parse(bytesAt(`${evidence}/live-flow-receipt.json`));
  assert.equal(receipt.run, 'SYN-E2E-8fc39cd3');
  assert.equal(receipt.result, 'PASS');
  assert.ok(receipt.cleanup.startsWith('PASS'));
  assert.equal(receipt.checks.length, 15);
  assert.deepEqual(receipt.before, receipt.after);
  assert.deepEqual(receipt.pageErrors, []);
  assert.equal(Object.keys(receipt.before).length, 18);
  const provenance = JSON.parse(bytesAt(`${evidence}/receipts/provenance.json`));
  for (const entry of provenance.entries) {
    assert.equal(digest(bytesAt(entry.publishedPath)), entry.publishedSha256);
    assert.ok(bytesAt(entry.publishedPath).toString('utf8').startsWith('PUBLICATION COPY.'));
    const raw = path.join(root, entry.originalLocalPath);
    if (fs.existsSync(raw)) assert.equal(digest(fs.readFileSync(raw)), entry.originalSha256);
  }
  assert.equal(manifest.files.filter(file => file.path.includes('/rendered/')).length, 6);
  assert.equal(manifest.unchangedRenderedFiles.length, 6);
  for (const capture of manifest.unchangedRenderedFiles) {
    assert.equal(digest(bytesAt(capture.path)), capture.sha256, `Original capture changed: ${capture.path}`);
  }
  audit.checks.evidence = { result: 'PASS', liveChecks: 15, cleanupTables: 18,
    unchangedSyntheticCaptures: 6, labeledReceiptCopies: provenance.entries.length };
  let textFiles = 0;
  const findings = [];
  for (const file of manifest.publicationFiles.filter(file => !file.endsWith('.png'))) {
    const text = bytesAt(file).toString('utf8');
    textFiles++;
    const secret = /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)
      || /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(text)
      || /https?:\/\/[^\s/:'"<>]+:[^\s/@'"<>]+@/.test(text)
      || (process.env.RESQCITY_AUDIT_SECRET && text.includes(process.env.RESQCITY_AUDIT_SECRET));
    if (secret || /[A-Za-z]:[\\/]Users[\\/][^\\/\s"'<>]+/.test(text)) findings.push(file);
    if (!file.endsWith('.md')) continue;
    for (const match of text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      const target = match[1].replace(/^<|>$/g, '').split('#')[0];
      if (!target || /^[a-z]+:/i.test(target)) continue;
      const resolved = path.resolve(root, path.dirname(file), target);
      assert.ok(fs.existsSync(resolved), `Missing link ${file}: ${target}`);
      const local = relative(resolved);
      if (!allowed.has(local)) execFileSync('git', ['ls-files', '--error-unmatch', '--', local],
        { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] });
    }
  }
  assert.deepEqual(findings, [], 'Possible sensitive material; report filenames only');
  audit.checks.sensitiveTextAndLinks = { result: 'PASS', textFiles,
    exactCredentialCompared: Boolean(process.env.RESQCITY_AUDIT_SECRET), findings: [] };
  audit.result = 'PASS';
} catch (error) {
  audit.failure = String(error);
  process.exitCode = 1;
} finally {
  if (writeReceipt) fs.writeFileSync(path.join(__dirname, 'checkpoint-audit.json'), JSON.stringify(audit, null, 2));
  console.log(JSON.stringify(audit, null, 2));
}
