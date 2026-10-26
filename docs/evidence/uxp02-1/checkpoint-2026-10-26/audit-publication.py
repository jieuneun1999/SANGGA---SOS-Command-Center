"""Audit and stage only the reviewed checkpoint allowlist. Never commits or pushes."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
HERE = Path(__file__).resolve().parent
BASE = 'docs/evidence/uxp02-1/'
CHECKPOINT = BASE + 'checkpoint-2026-10-26/'
SOURCE = [
    'apps/mobile/App.tsx', 'apps/mobile/package.json', 'pnpm-lock.yaml',
    'apps/mobile/scripts/check-contrast.cjs',
    'apps/mobile/src/ResQCityScreenBackground.tsx',
    'apps/mobile/src/MobilePrimitives.tsx', 'apps/mobile/src/LocationMapPreview.tsx',
    'apps/mobile/src/location-map.ts', 'apps/mobile/src/location-map.test.ts',
    'apps/mobile/src/mobile-flow-presentation.test.tsx', 'apps/mobile/src/react-dom-server.d.ts',
    'apps/mobile/src/sos/transport.ts', 'apps/mobile/src/sos/transport.test.ts',
    'apps/mobile/src/status-announcements.test.ts', 'apps/mobile/src/theme/resqcity-theme.ts',
    'apps/mobile/src/theme/sos-home-theme.ts',
    'apps/mobile/src/theme/assets/quezon-city-location-preview.png',
    'docs/evidence/uxp02/check-mobile-action-contrast.cjs',
]
DOCS = [
    'state.md', 'implementation/UXP-02 implementation.md',
    'docs/design/README.md', 'docs/design/REFERENCE_ASSETS.md',
    'docs/design/ResQCity_UXP02_1_Resume_Handoff.md', BASE + 'README.md',
]
DOCS += [BASE + 'consolidation/' + name for name in [
    '.gitignore', 'README.md', 'approved-baseline.json', 'check-preservation.cjs',
    'map-baseline-hashes.json', 'owner-before-m05-buttons.png', 'owner-before-m06-return.png',
    'render-state-gallery.cjs']]
DOCS += [BASE + 'm03-map/' + name for name in [
    '.gitignore', 'README.md', 'check-scope.cjs', 'fetch-map.mjs', 'render-map.py', 'map-provenance.json']]
DOCS += [BASE + 'physical-integration/' + name for name in ['.gitignore', 'README.md']]
DOCS += [BASE + 'physical-integration/published/' + name for name in [
    'redact-captures.ps1', 'redaction-manifest.json', 'historical-runtime.json',
    'historical-acceptance-matrix.json', 'historical-validation.json', 'historical-browser-reconnect.json',
    'm01-home-redacted.png', 'm02-category-redacted.png', 'm03-keyboard-redacted.png',
    'm04-review-redacted.png', 'm05-queued-redacted.png', 'm05-offline-redacted.png',
    'm05-sent-redacted.png', 'm06-empty-redacted.png', 'm06-pending-redacted.png',
    'm06-sent-redacted.png', 'm07-verified-redacted.png', 'command-center-verified-redacted.png']]
DOCS += [CHECKPOINT + name for name in [
    'README.md', 'validate.cjs', 'audit-source.cjs', 'audit-publication.py', 'curate-evidence.py',
    'approved-emitted-app.json', 'source-audit.json', 'validation-results.json', 'followup-results.json',
    'typecheck.txt', 'lint.txt', 'tests.txt', 'contrast.txt', 'preservation.txt',
    'android-export.txt', 'web-export.txt', 'transport-test-lint.txt',
    'publication-manifest.json', 'publication-audit.json']]
SELF_REFERENTIAL = {CHECKPOINT + 'publication-manifest.json', CHECKPOINT + 'publication-audit.json'}

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def scan(path, data, findings):
    if Path(path).suffix.lower() in {'.png', '.jpg', '.jpeg'}:
        return
    text = data.decode('utf-8-sig')
    patterns = {
        'private-key': r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
        'github-token': r'gh[pousr]_[A-Za-z0-9]{30,}',
        'jwt-value': r'eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{20,}',
        'credential-assignment': r'''(?i)(?:password|jwt_secret|oracle_password)\s*[=:]\s*["'][^"'\s]{6,}["']''',
        'temporary-private-network': r'\b(?:192\.168\.\d{1,3}\.\d{1,3}|10\.42\.100\.\d{1,3})\b',
    }
    for line_number, line in enumerate(text.splitlines(), 1):
        for name, pattern in patterns.items():
            if re.search(pattern, line):
                findings.append({'path': path, 'line': line_number, 'kind': name})
    # Private coordinates are read only locally, never embedded in this published script/report.
    raw = ROOT / (BASE + 'physical-integration/controlled-report.json')
    if raw.exists():
        def coordinates(value):
            if isinstance(value, dict):
                for key, item in value.items():
                    if key in ('latitude', 'longitude') and isinstance(item, (int, float)):
                        yield item
                    else:
                        yield from coordinates(item)
            elif isinstance(value, list):
                for item in value:
                    yield from coordinates(item)
        for coordinate in coordinates(json.loads(raw.read_text())):
            for representation in {str(coordinate), f'{coordinate:.5f}'}:
                if representation in text:
                    findings.append({'path': path, 'kind': 'personal-coordinate'})

def audit():
    assert git('branch', '--show-current').decode().strip() == 'codex/uxp02-1-mobile-blackened-revamp'
    assert len(set(SOURCE + DOCS)) == len(SOURCE + DOCS)
    findings, entries = [], []
    for group, paths in [('source', SOURCE), ('docs', DOCS)]:
        for relative in paths:
            if relative in SELF_REFERENTIAL:
                entries.append({'path': relative, 'group': group, 'sha256': None,
                                'note': 'Self-referential audit metadata; final identity is its Git blob.'})
                continue
            file = ROOT / relative
            assert file.is_file() and not file.is_symlink(), relative
            data = file.read_bytes()
            scan(relative, data, findings)
            entries.append({'path': relative, 'group': group, 'bytes': len(data), 'sha256': digest(data)})
    # These three local commits extend an already-published predecessor. Preserve their history.
    prior_paths = git('diff', '--name-only', '0e84eddf3e633979b59c5c37e7196ad00b408044..6f03d25031c5ce7ce8384f3db9b274cacbe20e07').decode().splitlines()
    for relative in prior_paths:
        scan(relative, git('show', f'6f03d25031c5ce7ce8384f3db9b274cacbe20e07:{relative}'), findings)
    manifest = {'baselineHead': '6f03d25031c5ce7ce8384f3db9b274cacbe20e07', 'fileCount': len(entries),
                'hashPolicy': 'Exact file bytes except the two self-referential metadata files; Git binds every committed blob.', 'files': entries}
    (HERE / 'publication-manifest.json').write_bytes((json.dumps(manifest, indent=2) + '\n').encode())
    report = {'status': 'PASS' if not findings else 'FAIL', 'candidateFiles': len(entries),
              'priorLocalCommitFilesScanned': len(prior_paths), 'findings': findings,
              'secretScanner': 'Project-local pattern scan; no dedicated gitleaks executable installed',
              'imageReview': 'Actual raw and labeled redacted copies reviewed; personal map geography masked',
              'limitations': 'Pattern scanning and manual image review are not exhaustive security certification.'}
    (HERE / 'publication-audit.json').write_bytes((json.dumps(report, indent=2) + '\n').encode())
    assert not findings, json.dumps(findings)
    return report

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--stage', choices=['source', 'docs'])
    parser.add_argument('--verify-staged', choices=['source', 'docs'])
    parser.add_argument('--refresh-staged', choices=['source', 'docs'])
    args = parser.parse_args()
    result = audit()
    if args.stage:
        assert not git('diff', '--cached', '--name-only').strip(), 'Existing staged work must be preserved, not overwritten.'
        subprocess.run(['git', 'add', '--', *(SOURCE if args.stage == 'source' else DOCS)], cwd=ROOT, check=True)
    if args.refresh_staged:
        paths = SOURCE if args.refresh_staged == 'source' else DOCS
        actual = set(git('diff', '--cached', '--name-only', '-z').decode().split('\0')) - {''}
        assert actual == set(paths), 'Refresh only this checkpoint-owned, already verified staged set.'
        subprocess.run(['git', 'add', '--', *paths], cwd=ROOT, check=True)
    if args.verify_staged:
        expected = set(SOURCE if args.verify_staged == 'source' else DOCS)
        actual = set(git('diff', '--cached', '--name-only', '-z').decode().split('\0')) - {''}
        assert actual == expected, {'missing': sorted(expected-actual), 'unexpected': sorted(actual-expected)}
        for relative in expected:
            assert git('show', ':' + relative) == (ROOT / relative).read_bytes(), relative
        subprocess.run(['git', 'diff', '--cached', '--check'], cwd=ROOT, check=True)
        result['stagedPathsAndBlobs'] = 'PASS'
    print(json.dumps(result, indent=2))
