'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const MIGRATION_PATH = path.resolve(__dirname, '..', 'migrations', '004_sangga_final_integration.sql');
const RBAC_TRACKING_SCHEMA_PATH = path.resolve(__dirname, '..', 'schema', '010_sangga_rbac_citizen_tracking.sql');
const INTELLIGENCE_RAG_SCHEMA_PATH = path.resolve(__dirname, '..', 'schema', '011_sangga_intelligence_rag.sql');
const CONTRACT_PATH = path.resolve(__dirname, '008_sangga_final_integration_contract.sql');

function readNormalized(filePath, label) {
  assert.ok(fs.existsSync(filePath), `${label} is missing: ${filePath}`);
  return fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
}

function stripSqlCommentsAndLiterals(source) {
  let output = '';
  let index = 0;
  let mode = 'code';

  while (index < source.length) {
    if (mode === 'line-comment') {
      if (source[index] === '\n') {
        mode = 'code';
        output += '\n';
      }
      index += 1;
      continue;
    }

    if (mode === 'block-comment') {
      if (source[index] === '*' && source[index + 1] === '/') {
        mode = 'code';
        index += 2;
      } else {
        index += 1;
      }
      continue;
    }

    if (mode === 'literal') {
      if (source[index] === "'" && source[index + 1] === "'") {
        index += 2;
      } else if (source[index] === "'") {
        mode = 'code';
        index += 1;
      } else {
        index += 1;
      }
      continue;
    }

    if (source[index] === '-' && source[index + 1] === '-') {
      mode = 'line-comment';
      index += 2;
    } else if (source[index] === '/' && source[index + 1] === '*') {
      mode = 'block-comment';
      index += 2;
    } else if (source[index] === "'") {
      mode = 'literal';
      index += 1;
    } else {
      output += source[index];
      index += 1;
    }
  }

  return output;
}

test('SANGGA migration 004 fails closed in preflight before schema includes and records version 4 last', () => {
  const source = readNormalized(MIGRATION_PATH, 'migration 004');
  const ownerPrompt = source.indexOf('PROMPT SANGGA_004_OWNER_LEDGER_PREFLIGHT|PASS');
  const versionPrompt = source.indexOf('PROMPT SANGGA_004_VERSION_PREFLIGHT|PASS');
  const privilegePrompt = source.indexOf('PROMPT SANGGA_004_PRIVILEGE_PREFLIGHT|PASS');
  const storagePrompt = source.indexOf('PROMPT SANGGA_004_STORAGE_PREFLIGHT|PASS');
  const absencePrompt = source.indexOf('PROMPT SANGGA_004_TARGET_ABSENCE_PREFLIGHT|PASS');
  const include010 = source.indexOf('@@../schema/010_sangga_rbac_citizen_tracking.sql');
  const include011 = source.indexOf('@@../schema/011_sangga_intelligence_rag.sql');
  const validityPrompt = source.indexOf('PROMPT SANGGA_004_VALIDITY_POSTFLIGHT|PASS');
  const ledgerInsert = source.indexOf('INSERT INTO RESQCITY_APP.RESQCITY_SCHEMA_MIGRATIONS');

  assert.ok(ownerPrompt >= 0, 'owner/ledger preflight prompt must exist');
  assert.ok(versionPrompt > ownerPrompt, 'version preflight must follow owner/ledger preflight');
  assert.ok(privilegePrompt > versionPrompt, 'privilege preflight must follow version preflight');
  assert.ok(storagePrompt > privilegePrompt, 'storage preflight must follow privilege preflight');
  assert.ok(absencePrompt > storagePrompt, 'target-absence preflight must follow storage preflight');
  assert.ok(include010 > absencePrompt, 'schema 010 must follow all preflight gates');
  assert.ok(include011 > include010, 'schema 011 must follow schema 010');
  assert.ok(validityPrompt > include011, 'validity postflight must follow schema includes');
  assert.ok(ledgerInsert > validityPrompt, 'version 4 ledger insert must follow all postflight gates');

  assert.match(source.slice(ownerPrompt, versionPrompt), /WHERE\s+VERSION\s*=\s*3/i);
  assert.match(source.slice(ownerPrompt, versionPrompt), /WHERE\s+VERSION\s*=\s*4/i);
  assert.match(source, /SELECT\s+'INTELLIGENCE_WORK_ITEMS'\s*,\s*15\s+FROM\s+DUAL/i);
  assert.match(source, /COLUMN_NAME\s*=\s*'LEASE_TOKEN'/i);
  assert.match(source.slice(ledgerInsert), /VALUES\s*\(\s*4\s*,\s*'SANGGA_FINAL_INTEGRATION'/is);
});

test('SANGGA 004 artifacts contain zero grants, revokes, or credentials', () => {
  for (const [label, filePath] of [
    ['migration 004', MIGRATION_PATH],
    ['schema 010', RBAC_TRACKING_SCHEMA_PATH],
    ['schema 011', INTELLIGENCE_RAG_SCHEMA_PATH],
    ['contract 008', CONTRACT_PATH],
  ]) {
    const raw = readNormalized(filePath, label);
    const executable = stripSqlCommentsAndLiterals(raw);

    assert.doesNotMatch(
      executable,
      /\b(?:GRANT|REVOKE)\b/i,
      `${label} must contain no executable GRANT or REVOKE`,
    );
    assert.doesNotMatch(
      raw,
      /\bIDENTIFIED\s+BY\s+['"]|\b(?:PASSWORD|ORACLE_PASSWORD|CREDENTIAL)\s*[:=]/i,
      `${label} must contain no credentials or password directives`,
    );
    assert.doesNotMatch(
      raw,
      /RAISE_APPLICATION_ERROR\s*\(\s*-21\d{3}\b/i,
      `${label} RAISE_APPLICATION_ERROR codes must stay in -20000..-20999`,
    );
  }
});

test('Schema 010 defines USERS.TOKEN_VERSION and SOS_REPORT_TRACKING cleanly', () => {
  const source = readNormalized(RBAC_TRACKING_SCHEMA_PATH, 'schema 010');

  assert.match(source, /TOKEN_VERSION\s+NUMBER\(10,0\)\s+DEFAULT\s+1/i);
  assert.match(source, /CREATE\s+TABLE\s+RESQCITY_APP\.SOS_REPORT_TRACKING/i);
  assert.match(source, /TRACKING_TOKEN_HASH\s+VARCHAR2\(64\s+CHAR\)/i);
  assert.match(source, /CLAIM_PROOF_HASH\s+VARCHAR2\(64\s+CHAR\)/i);
  assert.match(source, /REFERENCES\s+RESQCITY_APP\.SOS_REPORTS\s*\(\s*SOS_REPORT_ID\s*\)/i);
});

test('Schema 011 defines durable intelligence ledger, assessments, and flexible VECTOR(*, FLOAT32) RAG tables', () => {
  const source = readNormalized(INTELLIGENCE_RAG_SCHEMA_PATH, 'schema 011');

  assert.match(source, /CREATE\s+TABLE\s+RESQCITY_APP\.INTELLIGENCE_WORK_ITEMS/i);
  assert.match(source, /WORK_KEY\s+VARCHAR2\(128\s+CHAR\)/i);
  assert.match(source, /LEASE_TOKEN\s+VARCHAR2\(64\s+CHAR\)/i);
  assert.match(
    source,
    /STATUS_CODE\s+IN\s*\(\s*'PENDING'\s*,\s*'PROCESSING'\s*,\s*'COMPLETED'\s*,\s*'RETRYABLE'\s*,\s*'FAILED'\s*\)/is,
  );

  assert.match(source, /CREATE\s+TABLE\s+RESQCITY_APP\.INTELLIGENCE_ASSESSMENTS/i);
  assert.match(
    source,
    /ASSESSMENT_STATUS\s+IN\s*\(\s*'PARTIAL_EVIDENCE'\s*,\s*'AVAILABLE'\s*,\s*'UNAVAILABLE'\s*,\s*'FAILED'\s*\)/is,
  );
  for (const jsonCol of [
    'VERIFICATION_JSON',
    'EXTERNAL_EVIDENCE_JSON',
    'SPATIAL_CONTEXT_JSON',
    'RAG_CITATIONS_JSON',
    'AI_ASSESSMENT_JSON',
    'LIMITATIONS_JSON',
  ]) {
    assert.match(source, new RegExp(`${jsonCol}\\s+IS\\s+JSON`, 'i'));
  }

  assert.match(source, /CREATE\s+TABLE\s+RESQCITY_APP\.KNOWLEDGE_DOCUMENTS/i);
  assert.match(source, /IS_ACTIVE\s+IN\s*\(\s*'Y'\s*,\s*'N'\s*\)/i);

  assert.match(source, /CREATE\s+TABLE\s+RESQCITY_APP\.KNOWLEDGE_CHUNKS/i);
  assert.match(source, /EMBEDDING\s+VECTOR\(\*,\s*FLOAT32\)/i);
  assert.match(
    source,
    /EMBEDDING_DIMENSIONS\s+IS\s+NULL\s+OR\s+EMBEDDING_DIMENSIONS\s+BETWEEN\s+64\s+AND\s+8192/i,
  );
});

test('Contract 008 stays read-only, uses local OS auth, and preserves Oracle timestamp precision', () => {
  const source = readNormalized(CONTRACT_PATH, 'contract 008');
  const executable = stripSqlCommentsAndLiterals(source);
  const allowedContainerRouting = /ALTER\s+SESSION\s+SET\s+CONTAINER\s*=\s*FREEPDB1\s*;/gi;

  assert.match(executable, /CONNECT\s+\/\s+AS\s+SYSDBA/i);
  assert.equal((executable.match(allowedContainerRouting) ?? []).length, 1);
  assert.doesNotMatch(
    executable.replace(allowedContainerRouting, ''),
    /\b(?:CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|MERGE|TRUNCATE)\b/i,
    'contract 008 must perform no DDL or DML',
  );
  assert.equal(
    (source.match(/TIMESTAMP WITH TIME ZONE/gi) ?? []).length,
    0,
    'contract 008 must check exact Oracle TIMESTAMP(6) WITH TIME ZONE precision',
  );
  assert.ok(
    (source.match(/TIMESTAMP\(6\) WITH TIME ZONE/gi) ?? []).length >= 10,
    'contract 008 must validate all TIMESTAMP(6) WITH TIME ZONE columns',
  );
  assert.match(source, /INTELLIGENCE_WORK_ITEMS.*LEASE_TOKEN.*VARCHAR2/i);
  assert.match(source, /EXIT\s+SUCCESS\s+ROLLBACK/i);
});
