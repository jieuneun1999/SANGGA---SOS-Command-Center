"""Select historical receipt fields; keep private raw evidence outside Git."""
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[4]
raw = root / 'docs/evidence/uxp02-1/physical-integration'
public = raw / 'published'

def read(name):
    return json.loads((raw / name).read_text(encoding='utf-8-sig'))

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def write(name, value):
    (public / name).write_bytes((json.dumps(value, indent=2) + '\n').encode('utf-8'))

source = read('final-source-receipt.json')
replay = read('idempotent-replay.json')
oracle = (raw / 'oracle-final-readback.txt').read_text().splitlines()
row = next(line.split('|') for line in oracle if line.startswith('ROW|'))
receipt = {
    'kind': 'Curated historical observations, not a new runtime test or untouched raw receipt',
    'observedAt': source['capturedAt'],
    'baselineHead': source['head'],
    'versions': source['versions'],
    'sourceHashes': source['hashes'],
    'device': {'model': 'Vivo V2109', 'expoGo': '58.0.5'},
    'controlledReport': {'id': int(row[1]), 'status': row[2],
                         'clientIdentitySha256': hashlib.sha256(row[3].encode()).hexdigest(),
                         'peopleCount': int(row[4]),
                         'location': 'REDACTED: genuine physical-device coordinates'},
    'oracle': {'matchingClientRows': 1, 'createReportAudits': 1,
               'markVerifiedAudits': 1, 'actor': 'REDACTED: authenticated local test operator',
               'incidentLinks': 0, 'dispatchCreated': False},
    'replay': {'observedAt': replay['checkedAt'], 'calls': replay['calls'],
               'snapshotMatches': replay['snapshotMatches'], 'totalReports': replay['totalReports']},
    'realtime': {'createdNotificationsForSameIdentity': 2, 'displayedReportsAndMarkers': 1,
                 'exactlyOnceEmission': 'NOT ESTABLISHED', 'independentUpdatedEventCapture': 'NOT RUN'},
    'redactions': ['Precise GPS', 'LAN and phone network identifiers', 'Raw client identity',
                   'Operator identity', 'Runtime process/session handles'],
    'rawProvenance': {name: digest(raw / name) for name in [
        'final-source-receipt.json', 'idempotent-replay.json', 'oracle-final-readback.txt',
        'controlled-realtime.jsonl', 'controlled-report.json']},
}
write('historical-runtime.json', receipt)
write('historical-acceptance-matrix.json', {
    'kind': 'Selected historical matrix, unchanged check entries; not fresh checkpoint results',
    'rawSha256': digest(raw / 'acceptance-matrix.json'), 'checks': read('acceptance-matrix.json')})
write('historical-validation.json', {
    'kind': 'Historical physical-integration validation, not freshly rerun',
    'rawSha256': digest(raw / 'validation-results.json'), 'results': read('validation-results.json')})
write('historical-browser-reconnect.json', {
    'kind': 'Historical browser reconnect receipt; selected local-only endpoint data',
    'rawSha256': digest(raw / 'browser-reconnect.json'), 'observations': read('browser-reconnect.json')})

baseline_file = root / 'docs/evidence/uxp02-1/consolidation/map-baseline-hashes.json'
baselines = json.loads(baseline_file.read_text())
for entry in baselines:
    entry['Path'] = entry['Path'].replace('\\', '/')
    entry['Path'] = entry['Path'][entry['Path'].index('apps/mobile/'):]
baseline_file.write_bytes((json.dumps(baselines, indent=2) + '\n').encode('utf-8'))
print('Curated historical receipts; no private raw file altered.')
