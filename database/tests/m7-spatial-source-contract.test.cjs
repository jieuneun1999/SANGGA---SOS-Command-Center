'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const MIGRATION_PATH = path.resolve(__dirname, '..', 'migrations', '003_m6_m8_operational_core.sql');
const SCHEMA_PATH = path.resolve(__dirname, '..', 'schema', '009_m7_spatial.sql');
const SPATIAL_CONTRACT_PATH = path.resolve(__dirname, '006_m7_spatial_contract.sql');
const M8_CONTRACT_PATH = path.resolve(__dirname, '007_m8_atomic_dispatch_contract.sql');
const HELPER_NAME = 'RQC_M7_REGISTER_METADATA_TMP';
const POINT_VALIDATION_HELPER_NAME = 'RQC_M7_VALIDATE_POINTS_TMP';
const POINT_TABLES = Object.freeze([
  'SOS_REPORTS',
  'INCIDENTS',
  'EVACUATION_CENTERS',
  'VERIFICATION_EVIDENCE',
  'HOSPITALS',
  'PUBLIC_EVACUATION_SITES',
  'RESPONDER_TEAMS',
]);
const EXPECTED_METADATA_ROWS = Object.freeze([
  Object.freeze({ tableName: 'SOS_REPORTS', columnName: 'LOCATION' }),
  Object.freeze({ tableName: 'INCIDENTS', columnName: 'LOCATION' }),
  Object.freeze({ tableName: 'EVACUATION_CENTERS', columnName: 'LOCATION' }),
  Object.freeze({ tableName: 'VERIFICATION_EVIDENCE', columnName: 'LOCATION' }),
  Object.freeze({ tableName: 'HOSPITALS', columnName: 'LOCATION' }),
  Object.freeze({ tableName: 'PUBLIC_EVACUATION_SITES', columnName: 'LOCATION' }),
  Object.freeze({ tableName: 'RESPONDER_TEAMS', columnName: 'LOCATION' }),
  Object.freeze({ tableName: 'BARANGAY_BOUNDARIES', columnName: 'GEOMETRY' }),
]);

function readSchema() {
  assert.ok(fs.existsSync(SCHEMA_PATH), `M7 schema fragment is missing: ${SCHEMA_PATH}`);
  return fs.readFileSync(SCHEMA_PATH, 'utf8').replace(/\r\n/g, '\n');
}

function readMigration() {
  assert.ok(fs.existsSync(MIGRATION_PATH), `M6-M8 migration is missing: ${MIGRATION_PATH}`);
  return fs.readFileSync(MIGRATION_PATH, 'utf8').replace(/\r\n/g, '\n');
}

function readSpatialContract() {
  assert.ok(fs.existsSync(SPATIAL_CONTRACT_PATH), `M7 Spatial contract is missing: ${SPATIAL_CONTRACT_PATH}`);
  return fs.readFileSync(SPATIAL_CONTRACT_PATH, 'utf8').replace(/\r\n/g, '\n');
}

function readM8Contract() {
  assert.ok(fs.existsSync(M8_CONTRACT_PATH), `M8 contract is missing: ${M8_CONTRACT_PATH}`);
  return fs.readFileSync(M8_CONTRACT_PATH, 'utf8').replace(/\r\n/g, '\n');
}

function sourceSection(source, startMarker, endMarker, label) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);

  assert.ok(start >= 0, `${label} start marker must exist`);
  assert.ok(end > start, `${label} end marker must follow its start marker`);
  return source.slice(start, end);
}

function tableQueries(source, tableName) {
  const marker = `FROM RESQCITY_APP.${tableName}`;
  const queries = [];
  let queryStart = source.indexOf(marker);

  while (queryStart >= 0) {
    const queryEnd = source.indexOf('IF l_bad <> 0 THEN', queryStart);
    assert.ok(queryEnd > queryStart, `${tableName} point query must have a failure gate`);
    queries.push(source.slice(queryStart, queryEnd));
    queryStart = source.indexOf(marker, queryEnd);
  }

  return queries;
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

function escapedLiteral(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('M6-M8 privilege preflight requires both direct owner system privileges', () => {
  const source = readMigration();
  const versionPrompt = source.indexOf('PROMPT M6_M8_VERSION_PREFLIGHT|PASS');
  const privilegePrompt = source.indexOf('PROMPT M6_M8_PRIVILEGE_PREFLIGHT|PASS');
  assert.ok(versionPrompt >= 0, 'version preflight prompt must exist');
  assert.ok(privilegePrompt > versionPrompt, 'privilege preflight prompt must follow version preflight');
  const privilegeSource = source.slice(versionPrompt, privilegePrompt);

  assert.match(privilegeSource, /FROM\s+DBA_SYS_PRIVS/i, 'privilege gate must inspect direct system grants');
  assert.match(privilegeSource, /GRANTEE\s*=\s*'RESQCITY_APP'/i, 'privilege gate must inspect RESQCITY_APP grants');
  assert.match(
    privilegeSource,
    /SELECT\s+'CREATE\s+TABLE'\s+AS\s+required_privilege/i,
    'privilege gate must require exactly CREATE TABLE',
  );
  assert.match(
    privilegeSource,
    /SELECT\s+'CREATE\s+SEQUENCE'\s+AS\s+required_privilege/i,
    'privilege gate must require exactly CREATE SEQUENCE',
  );
  assert.match(
    privilegeSource,
    /PRIVILEGE\s*=\s*required_privilege/i,
    'privilege gate must compare DBA_SYS_PRIVS rows to the exact required privilege names',
  );
  assert.match(
    privilegeSource,
    /RAISE_APPLICATION_ERROR\s*\(\s*-20890[\s\S]*missing direct system privileges[\s\S]*l_missing/is,
    'privilege gate must fail with a safe message naming missing direct privileges',
  );
  assert.doesNotMatch(privilegeSource, /DBA_ROLE_PRIVS|ROLE_SYS_PRIVS/i, 'role-derived grants must not satisfy the gate');
});

test('M6-M8 storage preflight enforces 64 MiB quota and tablespace headroom', () => {
  const source = readMigration();
  const privilegePrompt = source.indexOf('PROMPT M6_M8_PRIVILEGE_PREFLIGHT|PASS');
  const storagePrompt = source.indexOf('PROMPT M6_M8_STORAGE_PREFLIGHT|PASS');
  assert.ok(privilegePrompt >= 0, 'privilege preflight prompt must exist');
  assert.ok(storagePrompt > privilegePrompt, 'storage preflight prompt must follow privilege preflight');
  const storageSource = source.slice(privilegePrompt, storagePrompt);

  assert.match(storageSource, /DBA_TS_QUOTAS/i, 'storage gate must inspect the owner quota');
  assert.match(storageSource, /DBA_FREE_SPACE/i, 'storage gate must inspect current free tablespace space');
  assert.match(storageSource, /DBA_DATA_FILES/i, 'storage gate must inspect datafile capacity');
  assert.match(storageSource, /WHERE\s+u\.USERNAME\s*=\s*'RESQCITY_APP'/i, 'storage gate must inspect the owner default tablespace');
  assert.match(storageSource, /AUTOEXTENSIBLE\s*=\s*'YES'/i, 'storage gate must account for autoextend capacity');
  assert.match(storageSource, /MAXBYTES\s*-\s*BYTES/i, 'storage gate must account for remaining autoextend capacity');
  assert.match(
    storageSource,
    /l_min_headroom\s+CONSTANT\s+NUMBER\s*:=\s*64\s*\*\s*1024\s*\*\s*1024/i,
    'storage gate must enforce a 64 MiB minimum in bytes',
  );
  assert.match(
    storageSource,
    /l_max_bytes\s*<>\s*-1\s+AND\s+l_max_bytes\s*-\s*l_used_bytes\s*<\s*l_min_headroom/is,
    'finite quota must retain at least 64 MiB remaining headroom',
  );
  assert.match(
    storageSource,
    /l_max_bytes\s*=\s*-1[\s\S]*l_quota_text\s*:=\s*'UNLIMITED'/is,
    'unlimited quota must skip only the quota-headroom check',
  );
  assert.match(
    storageSource,
    /l_usable_bytes\s*<\s*l_min_headroom/i,
    'current or autoextend tablespace capacity must retain at least 64 MiB',
  );
  assert.match(
    storageSource,
    /RAISE_APPLICATION_ERROR\s*\(\s*-20891[\s\S]*64 MiB[\s\S]*l_usable_bytes/is,
    'storage gate must fail with a safe message including the capacity evidence',
  );
});

test('M6-M8 privilege and storage gates run before both schema includes', () => {
  const source = readMigration();
  const versionPrompt = source.indexOf('PROMPT M6_M8_VERSION_PREFLIGHT|PASS');
  const privilegePrompt = source.indexOf('PROMPT M6_M8_PRIVILEGE_PREFLIGHT|PASS');
  const storagePrompt = source.indexOf('PROMPT M6_M8_STORAGE_PREFLIGHT|PASS');
  const authInclude = source.indexOf('@@../schema/008_m6_m8_auth_and_idempotency.sql');
  const spatialInclude = source.indexOf('@@../schema/009_m7_spatial.sql');

  assert.ok(versionPrompt >= 0, 'version preflight prompt must exist');
  assert.ok(privilegePrompt > versionPrompt, 'privilege preflight must follow version preflight');
  assert.ok(storagePrompt > privilegePrompt, 'storage preflight must follow privilege preflight');
  assert.ok(authInclude > storagePrompt, 'auth schema include must follow both preflight gates');
  assert.ok(spatialInclude > storagePrompt, 'Spatial schema include must follow both preflight gates');
});

test('M6-M8 migration contains no executable GRANT or REVOKE statement', () => {
  const source = readMigration();
  const executableSql = stripSqlCommentsAndLiterals(source);

  assert.doesNotMatch(
    executableSql,
    /\b(?:GRANT|REVOKE)\b/i,
    'migration 003 must never grant or revoke privileges; local DBA changes are outside the migration',
  );
});

test('M7 metadata registration is a temporary RESQCITY_APP definer helper', () => {
  const source = readSchema();
  const helperPattern = new RegExp(
    `CREATE\\s+OR\\s+REPLACE\\s+PROCEDURE\\s+RESQCITY_APP\\.${HELPER_NAME}\\s+AUTHID\\s+DEFINER`,
    'i',
  );
  const helperMatch = helperPattern.exec(source);

  assert.ok(helperMatch, 'metadata helper must be created in RESQCITY_APP with AUTHID DEFINER');

  const helperStart = helperMatch.index;
  const helperEnd = source.indexOf('\n/\n', helperStart);
  assert.notEqual(helperEnd, -1, 'metadata helper must be a complete SQL*Plus PL/SQL unit');
  const helperSource = source.slice(helperStart, helperEnd);

  assert.match(
    helperSource,
    /MDSYS\.SDO_DIM_ARRAY\s*\(\s*MDSYS\.SDO_DIM_ELEMENT\s*\(\s*'Longitude'\s*,\s*-180\s*,\s*180\s*,\s*0\.000001\s*\)\s*,\s*MDSYS\.SDO_DIM_ELEMENT\s*\(\s*'Latitude'\s*,\s*-90\s*,\s*90\s*,\s*0\.000001\s*\)\s*\)/is,
    'metadata helper must preserve longitude/latitude bounds, order, and tolerance',
  );

  const apiCalls = helperSource.match(/MDSYS\.SDO_UTIL\.INSERT_SDO_GEOM_METADATA\s*\(/gi) ?? [];
  assert.equal(apiCalls.length, EXPECTED_METADATA_ROWS.length, 'metadata helper must register exactly eight rows');

  for (const { tableName, columnName } of EXPECTED_METADATA_ROWS) {
    const rowPattern = new RegExp(
      `MDSYS\\.SDO_UTIL\\.INSERT_SDO_GEOM_METADATA\\s*\\(\\s*'RESQCITY_APP'\\s*,\\s*'${escapedLiteral(tableName)}'\\s*,\\s*'${escapedLiteral(columnName)}'\\s*,\\s*l_diminfo\\s*,\\s*4326\\s*\\)`,
      'i',
    );
    assert.match(
      helperSource,
      rowPattern,
      `metadata helper must register RESQCITY_APP.${tableName}.${columnName} through SDO_UTIL`,
    );
  }

  assert.doesNotMatch(
    source,
    /EXECUTE\s+IMMEDIATE\s*['"][^'"]*DROP\s+PROCEDURE/i,
    'metadata helper cleanup must not use dynamic DROP during an active failure handler',
  );

  const invocationPattern = new RegExp(
    `BEGIN\\s+RESQCITY_APP\\.${HELPER_NAME};\\s+END;\\s*/`,
    'i',
  );
  const invocationMatch = invocationPattern.exec(source);
  assert.ok(invocationMatch, 'migration must invoke the temporary metadata helper');

  const dropPattern = new RegExp(
    `^DROP\\s+PROCEDURE\\s+RESQCITY_APP\\.${HELPER_NAME}\\s*;`,
    'im',
  );
  const dropMatch = dropPattern.exec(source);
  assert.ok(dropMatch, 'migration must drop the temporary metadata helper');
  assert.ok(
    dropMatch.index > invocationMatch.index,
    'temporary metadata helper must be dropped after invocation',
  );
  assert.equal(
    source.slice(invocationMatch.index + invocationMatch[0].length, dropMatch.index).trim(),
    '',
    'helper invocation must be followed immediately by its cleanup',
  );

  assert.doesNotMatch(
    source,
    /\bGRANT\s+INHERIT\s+PRIVILEGES\b/i,
    'migration must not introduce an INHERIT PRIVILEGES grant',
  );
  assert.doesNotMatch(
    source,
    /\bIDENTIFIED\s+BY\s+['"]|\b(?:PASSWORD|ORACLE_PASSWORD|CREDENTIAL)\s*[:=]/i,
    'migration must not contain credentials or password directives',
  );
});

test('M7 team-location postflight qualifies SDO_POINT dereferences through its table alias', () => {
  const source = readMigration();
  const postflightStart = source.indexOf('-- Team-location postflight:');
  const postflightEnd = source.indexOf('PROMPT M6_M8_TEAM_LOCATION_POSTFLIGHT|PASS', postflightStart);

  assert.ok(postflightStart >= 0, 'team-location postflight block must exist');
  assert.ok(postflightEnd > postflightStart, 'team-location postflight prompt must follow its block');

  const postflightSource = source.slice(postflightStart, postflightEnd);

  assert.match(
    postflightSource,
    /FROM\s+RESQCITY_APP\.RESPONDER_TEAMS\s+t\b/i,
    'team-location postflight must alias RESPONDER_TEAMS as t',
  );
  assert.match(
    postflightSource,
    /t\.LOCATION\.SDO_POINT\.X/i,
    'team-location postflight must qualify the SDO_POINT.X dereference',
  );
  assert.match(
    postflightSource,
    /t\.LOCATION\.SDO_POINT\.Y/i,
    'team-location postflight must qualify the SDO_POINT.Y dereference',
  );
  assert.doesNotMatch(
    postflightSource,
    /(?:^|[^.\w])LOCATION\.SDO_POINT\.[XY]\b/i,
    'team-location postflight must not use unqualified SDO_POINT dereferences',
  );
});

test('M7 migration isolates point validation in a temporary owner definer helper', () => {
  const source = readMigration();
  const helperPattern = new RegExp(
    `CREATE\\s+OR\\s+REPLACE\\s+PROCEDURE\\s+RESQCITY_APP\\.${POINT_VALIDATION_HELPER_NAME}\\s+AUTHID\\s+DEFINER`,
    'i',
  );
  const helperMatch = helperPattern.exec(source);

  assert.ok(helperMatch, 'point-validation helper must be created in RESQCITY_APP with AUTHID DEFINER');

  const helperStart = helperMatch.index;
  const helperEnd = source.indexOf('\n/\n', helperStart);
  assert.notEqual(helperEnd, -1, 'point-validation helper must be a complete SQL*Plus PL/SQL unit');
  const helperSource = source.slice(helperStart, helperEnd);

  const validateCalls = helperSource.match(/MDSYS\.SDO_GEOM\.VALIDATE_GEOMETRY_WITH_CONTEXT\s*\(/gi) ?? [];
  assert.equal(validateCalls.length, POINT_TABLES.length, 'point-validation helper must retain all seven geometry checks');
  for (const errorCode of [-20950, -20951, -20952, -20953, -20954, -20955, -20964]) {
    assert.match(
      helperSource,
      new RegExp(`RAISE_APPLICATION_ERROR\\s*\\(\\s*${errorCode}`),
      `point-validation helper must retain error code ${errorCode}`,
    );
  }

  const pointSource = sourceSection(
    source,
    '-- Existing null geometry values remain legal',
    'PROMPT M6_M8_POINT_GEOMETRY_POSTFLIGHT|PASS',
    'migration point-geometry postflight',
  );
  assert.doesNotMatch(
    pointSource.replace(helperSource, ''),
    /MDSYS\.SDO_GEOM\.VALIDATE_GEOMETRY_WITH_CONTEXT\s*\(/i,
    'point-validation postflight must not invoke MDSYS.SDO_GEOM directly as SYS',
  );

  const absenceSource = sourceSection(
    source,
    '-- Spatial is additive and first-run only.',
    'PROMPT M6_M8_SPATIAL_ABSENCE_PREFLIGHT|PASS',
    'Spatial absence preflight',
  );
  assert.match(
    absenceSource,
    new RegExp(`OBJECT_NAME\\s+IN\\s*\\([\\s\\S]*'${POINT_VALIDATION_HELPER_NAME}'`, 'i'),
    'Spatial absence preflight must reject a leftover point-validation helper',
  );

  const invocationPattern = new RegExp(
    `BEGIN\\s+RESQCITY_APP\\.${POINT_VALIDATION_HELPER_NAME}\\s*;\\s*END;\\s*/`,
    'ig',
  );
  const invocationMatches = [...source.matchAll(invocationPattern)];
  assert.equal(invocationMatches.length, 1, 'migration must invoke the point-validation helper exactly once');

  const dropPattern = new RegExp(
    `^DROP\\s+PROCEDURE\\s+RESQCITY_APP\\.${POINT_VALIDATION_HELPER_NAME}\\s*;`,
    'im',
  );
  const dropMatch = dropPattern.exec(source);
  assert.ok(dropMatch, 'migration must drop the temporary point-validation helper');
  assert.ok(dropMatch.index > invocationMatches[0].index, 'helper cleanup must follow its invocation');
  assert.equal(
    source.slice(invocationMatches[0].index + invocationMatches[0][0].length, dropMatch.index).trim(),
    '',
    'point-validation helper invocation must be followed immediately by cleanup',
  );
  assert.ok(
    dropMatch.index < source.indexOf('PROMPT M6_M8_POINT_GEOMETRY_POSTFLIGHT|PASS'),
    'point-validation helper cleanup must precede the existing PASS prompt',
  );
});

test('M7 Spatial contract stays read-only without invoker-rights geometry calls', () => {
  const source = readSpatialContract();
  assert.doesNotMatch(
    source,
    /MDSYS\.SDO_GEOM\.VALIDATE_GEOMETRY_WITH_CONTEXT\s*\(/i,
    'read-only Spatial contract must not call invoker-rights geometry validation directly',
  );

  const executableSql = stripSqlCommentsAndLiterals(source);
  const allowedContainerRouting = /ALTER\s+SESSION\s+SET\s+CONTAINER\s*=\s*FREEPDB1\s*;/gi;
  assert.equal(
    (executableSql.match(allowedContainerRouting) ?? []).length,
    1,
    'read-only Spatial contract may contain exactly one PDB routing ALTER SESSION statement',
  );
  const executableWithoutContainerRouting = executableSql.replace(allowedContainerRouting, '');
  assert.doesNotMatch(
    executableWithoutContainerRouting,
    /\b(?:CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|MERGE|TRUNCATE)\b/i,
    'read-only Spatial contract must contain no DDL or DML beyond the exact PDB routing ALTER SESSION',
  );
  assert.match(source, /PROMPT M7_METADATA\|PASS/i, 'read-only Spatial contract must retain metadata validation');
  assert.match(source, /ALL_SDO_GEOM_METADATA/i, 'read-only Spatial contract must retain metadata gates');
  assert.match(source, /PROMPT M7_INDEXES\|PASS/i, 'read-only Spatial contract must retain index validation');
  assert.match(source, /ALL_INDEXES/i, 'read-only Spatial contract must retain Spatial index gates');
  assert.match(source, /PROMPT M7_POINT_GEOMETRY\|PASS/i, 'read-only Spatial contract must retain its PASS prompt');
});

test('M7 Spatial contract uses local OS auth before switching to FREEPDB1', () => {
  const source = readSpatialContract();
  const executableSql = stripSqlCommentsAndLiterals(source);

  assert.match(
    executableSql,
    /CONNECT\s+\/\s+AS\s+SYSDBA\s+ALTER\s+SESSION\s+SET\s+CONTAINER\s*=\s*FREEPDB1\s*;/i,
    'Spatial contract must use local OS authentication followed by the PDB switch',
  );
  assert.doesNotMatch(
    executableSql,
    /CONNECT\s+\/@FREEPDB1\s+AS\s+SYSDBA/i,
    'Spatial contract must not use the failing remote-style OS-auth connection',
  );
  assert.equal(
    (executableSql.match(/CONNECT\s+\/\s+AS\s+SYSDBA/gi) ?? []).length,
    1,
    'Spatial contract must contain exactly one local OS-auth connection',
  );
  assert.equal(
    (executableSql.match(/ALTER\s+SESSION\s+SET\s+CONTAINER\s*=\s*FREEPDB1\s*;/gi) ?? []).length,
    1,
    'Spatial contract must contain exactly one FREEPDB1 session switch',
  );
});

test('M7 point-geometry validation queries alias all LOCATION dereferences in migration and contract', () => {
  const migrationSource = sourceSection(
    readMigration(),
    '-- Existing null geometry values remain legal',
    'PROMPT M6_M8_POINT_GEOMETRY_POSTFLIGHT|PASS',
    'migration point-geometry postflight',
  );
  const contractSource = sourceSection(
    readSpatialContract(),
    '-- Existing non-null geometries must remain 2D points',
    'PROMPT M7_POINT_GEOMETRY|PASS',
    'M7 Spatial contract point-geometry checks',
  );

  for (const tableName of POINT_TABLES) {
    for (const [artifactName, artifactSource] of [
      ['migration', migrationSource],
      ['contract', contractSource],
    ]) {
      const queries = tableQueries(artifactSource, tableName);
      const expectedQueryCount = artifactName === 'contract' && tableName === 'RESPONDER_TEAMS' ? 2 : 1;
      assert.equal(
        queries.length,
        expectedQueryCount,
        `${artifactName} must contain ${expectedQueryCount} point query${expectedQueryCount === 1 ? '' : 'ies'} for ${tableName}`,
      );
      const query = queries[0];

      assert.match(
        query,
        new RegExp(`FROM\\s+RESQCITY_APP\\.${tableName}\\s+t\\b`, 'i'),
        `${artifactName} ${tableName} point query must alias its source table as t`,
      );
      assert.match(query, /t\.LOCATION\s+IS\s+NOT\s+NULL/i, `${artifactName} ${tableName} query must qualify LOCATION`);
      assert.match(
        query,
        /NVL\s*\(\s*t\.LOCATION\.SDO_GTYPE\s*,/i,
        `${artifactName} ${tableName} query must qualify LOCATION.SDO_GTYPE`,
      );
      assert.match(
        query,
        /NVL\s*\(\s*t\.LOCATION\.SDO_SRID\s*,/i,
        `${artifactName} ${tableName} query must qualify LOCATION.SDO_SRID`,
      );
      if (artifactName === 'migration') {
        assert.match(
          query,
          /VALIDATE_GEOMETRY_WITH_CONTEXT\s*\(\s*t\.LOCATION\s*,/i,
          `${artifactName} ${tableName} query must qualify the validation argument`,
        );
      } else {
        assert.doesNotMatch(
          query,
          /MDSYS\.SDO_GEOM\.VALIDATE_GEOMETRY_WITH_CONTEXT\s*\(/i,
          `${artifactName} ${tableName} query must not call invoker-rights geometry validation directly`,
        );
      }
      assert.doesNotMatch(
        query,
        /(?:^|[^.\w])LOCATION(?:\.SDO_(?:GTYPE|SRID))?\b/i,
        `${artifactName} ${tableName} query must not use unqualified LOCATION dereferences`,
      );
    }
  }

  const responderQueries = tableQueries(contractSource, 'RESPONDER_TEAMS');
  assert.equal(responderQueries.length, 2, 'M7 Spatial contract must include the responder-team SDO_POINT query');
  const responderBackfillQuery = responderQueries[1];

  assert.match(
    responderBackfillQuery,
    /FROM\s+RESQCITY_APP\.RESPONDER_TEAMS\s+t\b/i,
    'contract responder-team backfill query must alias its source table as t',
  );
  assert.match(
    responderBackfillQuery,
    /t\.LOCATION\s+IS\s+NULL/i,
    'contract responder-team backfill query must qualify LOCATION',
  );
  assert.match(
    responderBackfillQuery,
    /NVL\s*\(\s*t\.LOCATION\.SDO_POINT\.X\s*,/i,
    'contract responder-team backfill query must qualify LOCATION.SDO_POINT.X',
  );
  assert.match(
    responderBackfillQuery,
    /NVL\s*\(\s*t\.LOCATION\.SDO_POINT\.Y\s*,/i,
    'contract responder-team backfill query must qualify LOCATION.SDO_POINT.Y',
  );
  assert.doesNotMatch(
    responderBackfillQuery,
    /(?:^|[^.\w])LOCATION\.SDO_POINT\.[XY]\b/i,
    'contract responder-team backfill query must not use unqualified SDO_POINT dereferences',
  );
});

test('M6-M8 migration recompiles M2 dependents before its invalid-object gate', () => {
  const source = readMigration();
  const compileMarker = source.indexOf('-- Recompile M2 dependents invalidated by additive M6-M8 DDL');
  const invalidGate = source.indexOf('RESQCITY_APP contains invalid objects');

  assert.ok(compileMarker >= 0, 'migration must declare its dependent-object recompilation block');
  assert.ok(invalidGate > compileMarker, 'dependent-object recompilation must precede the invalid-object gate');

  for (const packageName of ['PKG_AUDIT', 'PKG_DISPATCH', 'PKG_INCIDENT', 'PKG_RESOURCE', 'PKG_SOS']) {
    assert.match(
      source.slice(compileMarker, invalidGate),
      new RegExp(`ALTER\\s+PACKAGE\\s+RESQCITY_APP\\.${packageName}\\s+COMPILE\\s+BODY\\s*;`, 'i'),
      `${packageName} body must be recompiled after additive DDL`,
    );
  }

  for (const viewName of [
    'V_ACTIVE_DISPATCHES',
    'V_AVAILABLE_RESPONDERS',
    'V_AVAILABLE_RESPONSE_ASSETS',
    'V_RESOURCE_STOCK',
  ]) {
    assert.match(
      source.slice(compileMarker, invalidGate),
      new RegExp(`ALTER\\s+VIEW\\s+RESQCITY_APP\\.${viewName}\\s+COMPILE\\s*;`, 'i'),
      `${viewName} must be recompiled after additive DDL`,
    );
  }
});

test('M7 Spatial contract preserves Oracle timestamp precision in boundary columns', () => {
  const source = readSpatialContract();
  assert.equal(
    (source.match(/TIMESTAMP WITH TIME ZONE/gi) ?? []).length,
    0,
    'boundary column contract must use Oracle dictionary timestamp precision',
  );
  assert.equal(
    (source.match(/TIMESTAMP\(6\) WITH TIME ZONE/gi) ?? []).length,
    3,
    'boundary column contract must check all three TIMESTAMP(6) WITH TIME ZONE columns',
  );
});

test('M8 contract preserves Oracle timestamp precision in idempotency columns', () => {
  const source = readM8Contract();
  assert.equal(
    (source.match(/TIMESTAMP WITH TIME ZONE/gi) ?? []).length,
    0,
    'idempotency column contract must use Oracle dictionary timestamp precision',
  );
  assert.equal(
    (source.match(/TIMESTAMP\(6\) WITH TIME ZONE/gi) ?? []).length,
    2,
    'idempotency column contract must check both TIMESTAMP(6) WITH TIME ZONE columns',
  );
});

test('M8 contract accepts Oracle timezone index representation and valid error ranges', () => {
  const source = readM8Contract();
  assert.match(
    source,
    /ALL_IND_EXPRESSIONS/i,
    'idempotency actor/creation index contract must inspect Oracle function-based index expressions',
  );
  assert.match(
    source,
    /SYS_EXTRACT_UTC|CREATED_AT/i,
    'idempotency actor/creation index contract must prove the CREATED_AT expression',
  );
  assert.match(
    source,
    /l_created_expression_match/i,
    'idempotency actor/creation index contract must inspect LONG expressions in PL/SQL',
  );
  assert.doesNotMatch(
    source,
    /UPPER\s*\(\s*created_expression\.COLUMN_EXPRESSION\s*\)/i,
    'LONG index expressions must not be passed directly to SQL string functions',
  );
  assert.doesNotMatch(
    source,
    /RAISE_APPLICATION_ERROR\s*\(\s*-21\d{3}\b/i,
    'Oracle raise_application_error codes must remain within the -20000..-20999 range',
  );
});
