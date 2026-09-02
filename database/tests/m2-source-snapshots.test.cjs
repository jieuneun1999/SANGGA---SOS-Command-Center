'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const REPOSITORY_ROOT = path.resolve(__dirname, '..', '..');
const SOURCE_ROOT = path.join(REPOSITORY_ROOT, 'database', 'seeds', 'source');
const MANIFEST_PATH = path.join(SOURCE_ROOT, 'manifest.json');

// These are independent acceptance literals.  They are intentionally not
// derived from a manifest: a changed manifest must fail the contract rather
// than redefine the expected source data.
const EXPECTED_SNAPSHOTS = Object.freeze([
  Object.freeze({
    file: 'psa_qc_barangays_2026.csv',
    rawRows: 142,
    normalizedRows: 142,
  }),
  Object.freeze({
    file: 'qc_barangay_districts_2026.csv',
    rawRows: 142,
    normalizedRows: 142,
  }),
  Object.freeze({
    file: 'qc_government_hospitals_2025.csv',
    rawRows: 11,
    normalizedRows: 11,
  }),
  Object.freeze({
    file: 'qc_evacuation_sites_flood_fire_2026.csv',
    rawRows: 415,
    normalizedRows: 415,
  }),
  Object.freeze({
    file: 'qc_evacuation_sites_earthquake_2026.csv',
    rawRows: 7,
    normalizedRows: 7,
  }),
  Object.freeze({
    file: 'qc_operational_evacuation_subset_2026.csv',
    rawRows: 24,
    normalizedRows: 24,
  }),
]);

const EXPECTED_DISTRICT_COUNTS = Object.freeze({
  1: 37,
  2: 5,
  3: 37,
  4: 38,
  5: 14,
  6: 11,
});

const EXPECTED_POPULATION_2024 = 3_084_270;

const EXPECTED_HOSPITAL_NAMES = Object.freeze([
  'Novaliches District Hospital',
  'Quezon City General Hospital',
  'Rosario Maclang Bautista General Hospital',
  'National Children’s Hospital',
  'Philippine Orthopedic Center',
  'Quirino Memorial Medical Center',
  'Lung Center of the Philippines',
  'Philippine Children’s Medical Center',
  'National Kidney and Transplant Institute',
  'Philippine Heart Center',
  'East Avenue Medical Center',
]);

const EXPECTED_EARTHQUAKE_SITES = Object.freeze([
  'Veterans Memorial Medical Center',
  'Commonwealth Avenue (From Sandigan Bayan to Litex)',
  'University of the Philippines Diliman Grounds',
  'N. S. Amoranto Stadium',
  'Quezon Memorial Circle',
  'Neopolitan Business District',
  'Manila Seedling Bank',
]);

const EXPECTED_ALIAS_VARIANTS = Object.freeze([
  Object.freeze({ source: 'Aurora', directory: 'Doña Aurora' }),
  Object.freeze({ source: 'Claro', directory: 'Quirino 3-B (Claro)' }),
  Object.freeze({ source: 'Sienna', directory: 'Siena' }),
  Object.freeze({ source: 'Balong Bato', directory: 'Balon Bato' }),
  Object.freeze({ source: 'Saint Peter', directory: 'St. Peter' }),
  Object.freeze({ source: 'Saint Ignatius', directory: 'St. Ignatius' }),
  Object.freeze({ source: 'San Isidro', directory: 'San Isidro Galas' }),
  Object.freeze({ source: 'Santa Cruz', directory: 'Sta. Cruz' }),
  Object.freeze({ source: 'Santa Lucia', directory: 'Sta. Lucia' }),
  Object.freeze({ source: 'Santa Monica', directory: 'Sta. Monica' }),
  Object.freeze({ source: 'Santa Teresita', directory: 'Sta. Teresita' }),
  Object.freeze({ source: 'Santo Cristo', directory: 'Sto. Cristo' }),
  Object.freeze({ source: 'Santo Domingo', directory: 'Sto. Domingo' }),
  Object.freeze({ source: 'Santo Niño', directory: 'Sto. Niño' }),
  Object.freeze({ source: 'U.P. Campus', directory: 'UP Campus' }),
  Object.freeze({ source: 'U.P. Village', directory: 'UP Village' }),
  Object.freeze({ source: 'Duyan-duyan', directory: 'Duyan-Duyan' }),
  Object.freeze({ source: 'Phil-Am', directory: 'Phil-am' }),
]);

const EXPECTED_QUERY_FILES = Object.freeze([
  '001_sos_inbox.sql',
  '002_active_incidents.sql',
  '003_incident_report_links.sql',
  '004_available_assets.sql',
  '005_evacuation_capacity.sql',
  '006_resource_stock.sql',
  '007_dispatch_board.sql',
  '008_barangay_incident_summary.sql',
  '009_incident_timeline.sql',
  '010_hospital_directory.sql',
]);

function normalizeHeader(value) {
  return String(value)
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normalizePath(value) {
  return String(value)
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^database\/seeds\/source\//, '');
}

function normalizeDisplay(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

function parseCsv(text, fileName) {
  const input = String(text).replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  const finishRow = () => {
    rows.push(row);
    row = [];
  };

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (inQuotes) {
      if (character === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      inQuotes = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field);
      field = '';
      finishRow();
    } else if (character === '\r') {
      if (input[index + 1] === '\n') {
        index += 1;
      }
      row.push(field);
      field = '';
      finishRow();
    } else {
      field += character;
    }
  }

  assert.equal(inQuotes, false, `${fileName} has an unterminated quoted field`);
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    finishRow();
  }

  while (rows.length > 0 && rows.at(-1).every((value) => value.trim() === '')) {
    rows.pop();
  }
  assert.ok(rows.length >= 1, `${fileName} must contain a CSV header`);

  const headers = rows[0].map((value) => value.trim());
  const normalizedHeaders = headers.map(normalizeHeader);
  assert.equal(
    new Set(normalizedHeaders).size,
    normalizedHeaders.length,
    `${fileName} must not contain duplicate normalized CSV headers`,
  );

  const dataRows = rows.slice(1).map((values, rowIndex) => {
    assert.equal(
      values.length,
      headers.length,
      `${fileName} row ${rowIndex + 2} must have ${headers.length} fields`,
    );
    return Object.fromEntries(
      normalizedHeaders.map((header, columnIndex) => [header, values[columnIndex].trim()]),
    );
  });

  return { headers, normalizedHeaders, rows: dataRows };
}

function readSnapshot(fileName) {
  const filePath = path.join(SOURCE_ROOT, fileName);
  assert.ok(fs.existsSync(filePath), `required M2 source snapshot is missing: ${filePath}`);
  const bytes = fs.readFileSync(filePath);
  const csv = parseCsv(bytes.toString('utf8'), fileName);
  return { fileName, filePath, bytes, ...csv };
}

function readAllSnapshots() {
  return new Map(EXPECTED_SNAPSHOTS.map(({ file }) => [file, readSnapshot(file)]));
}

function getColumn(snapshot, label, aliases) {
  const normalizedAliases = aliases.map(normalizeHeader);
  const column = normalizedAliases.find((candidate) => snapshot.normalizedHeaders.includes(candidate));
  assert.ok(
    column,
    `${snapshot.fileName} must expose ${label} using one of: ${aliases.join(', ')}`,
  );
  return column;
}

function requireColumns(snapshot, definitions) {
  return Object.fromEntries(
    Object.entries(definitions).map(([key, definition]) => [
      key,
      getColumn(snapshot, definition.label, definition.aliases),
    ]),
  );
}

function requireNonEmpty(row, column, label) {
  assert.ok(row[column] && row[column].trim().length > 0, `${label} must not be blank`);
}

function parseNumber(value, label) {
  const number = Number(String(value).replace(/,/g, '').trim());
  assert.ok(Number.isFinite(number), `${label} must be finite numeric data`);
  return number;
}

function manifestKey(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function manifestEntries(manifest) {
  if (Array.isArray(manifest)) {
    return manifest;
  }
  const candidate = manifest.files ?? manifest.datasets ?? manifest.entries;
  if (Array.isArray(candidate)) {
    return candidate;
  }
  if (candidate && typeof candidate === 'object') {
    return Object.entries(candidate).map(([key, value]) => ({
      ...(value && typeof value === 'object' ? value : {}),
      file: value?.file ?? value?.path ?? value?.filename ?? key,
    }));
  }
  if (manifest && typeof manifest === 'object') {
    const keyedEntries = Object.entries(manifest).filter(([, value]) => value && typeof value === 'object');
    if (keyedEntries.length > 0) {
      return keyedEntries.map(([key, value]) => ({
        ...value,
        file: value.file ?? value.path ?? value.filename ?? key,
      }));
    }
  }
  throw new Error('manifest.json must contain an array or map of source-file entries');
}

function readManifest() {
  assert.ok(fs.existsSync(MANIFEST_PATH), `required M2 source manifest is missing: ${MANIFEST_PATH}`);
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const entries = manifestEntries(manifest);
  return { manifest, entries };
}

function findManifestEntry(entries, fileName) {
  const target = normalizePath(fileName);
  const entry = entries.find((candidate) => {
    const candidateFile = candidate.file ?? candidate.path ?? candidate.filename;
    return candidateFile && normalizePath(candidateFile) === target;
  });
  assert.ok(entry, `manifest.json must contain an entry for ${fileName}`);
  return entry;
}

function getManifestField(entry, label, aliases) {
  const normalizedEntry = Object.fromEntries(
    Object.entries(entry).map(([key, value]) => [manifestKey(key), value]),
  );
  const key = aliases.map(manifestKey).find((candidate) => Object.hasOwn(normalizedEntry, candidate));
  assert.ok(key, `manifest entry must include ${label} (${aliases.join(', ')})`);
  return normalizedEntry[key];
}

function assertManifestEntry(entry, expected) {
  const publisher = getManifestField(entry, 'publisher', ['publisher']);
  const title = getManifestField(entry, 'source title', ['title', 'source_title', 'dataset_title']);
  const url = getManifestField(entry, 'source URL', ['url', 'source_url', 'sourceUrl']);
  const asOf = getManifestField(entry, 'source-as-of date', [
    'as_of',
    'as_of_date',
    'source_as_of',
    'source_as_of_date',
  ]);
  const retrievedAt = getManifestField(entry, 'retrieved-at timestamp', [
    'retrieved_at',
    'retrievedAt',
    'retrieved_timestamp',
  ]);
  const rawRowCount = getManifestField(entry, 'raw row count', ['raw_row_count', 'raw_count']);
  const normalizedRowCount = getManifestField(entry, 'normalized row count', [
    'normalized_row_count',
    'normalized_count',
  ]);
  const sha256 = getManifestField(entry, 'SHA-256', ['sha256', 'content_sha256', 'content_hash']);
  const isSynthetic = getManifestField(entry, 'is_synthetic flag', ['is_synthetic', 'synthetic']);
  const notes = getManifestField(entry, 'normalization notes', ['notes', 'normalization_notes']);

  assert.equal(typeof publisher, 'string', `${expected.file} manifest publisher must be text`);
  assert.ok(publisher.trim(), `${expected.file} manifest publisher must not be blank`);
  assert.equal(typeof title, 'string', `${expected.file} manifest title must be text`);
  assert.ok(title.trim(), `${expected.file} manifest title must not be blank`);
  assert.equal(typeof url, 'string', `${expected.file} manifest source URL must be text`);
  assert.match(url, /^https?:\/\//, `${expected.file} manifest source URL must be HTTPS/HTTP`);
  assert.equal(typeof asOf, 'string', `${expected.file} manifest source-as-of value must be text`);
  assert.ok(asOf.trim(), `${expected.file} manifest source-as-of value must not be blank`);
  assert.equal(typeof retrievedAt, 'string', `${expected.file} manifest retrieved-at value must be text`);
  assert.ok(retrievedAt.trim(), `${expected.file} manifest retrieved-at value must not be blank`);
  assert.ok(!Number.isNaN(Date.parse(retrievedAt)), `${expected.file} manifest retrieved-at must be parseable`);
  assert.equal(rawRowCount, expected.rawRows, `${expected.file} manifest raw row count must be ${expected.rawRows}`);
  assert.equal(
    normalizedRowCount,
    expected.normalizedRows,
    `${expected.file} manifest normalized row count must be ${expected.normalizedRows}`,
  );
  assert.equal(typeof sha256, 'string', `${expected.file} manifest SHA-256 must be text`);
  assert.match(sha256, /^[a-f0-9]{64}$/i, `${expected.file} manifest SHA-256 must be 64 hex characters`);
  assert.ok(
    typeof isSynthetic === 'boolean' || isSynthetic === 'Y' || isSynthetic === 'N',
    `${expected.file} manifest is_synthetic must be boolean or Y/N`,
  );
  assert.equal(typeof notes, 'string', `${expected.file} manifest notes must be text`);
  assert.ok(notes.trim(), `${expected.file} manifest notes must not be blank`);

  const snapshot = readSnapshot(expected.file);
  const actualHash = crypto.createHash('sha256').update(snapshot.bytes).digest('hex');
  assert.equal(
    sha256.toLowerCase(),
    actualHash,
    `${expected.file} manifest SHA-256 must match the committed snapshot bytes`,
  );
}

const PSA_COLUMNS = Object.freeze({
  name: Object.freeze({ label: 'PSGC barangay name', aliases: ['psgc_name', 'barangay_name', 'name'] }),
  psgcCode: Object.freeze({
    label: '10-digit PSGC code',
    aliases: ['psgc_10_code', 'psgc10_code', 'psgc_code', 'psgc'],
  }),
  correspondenceCode: Object.freeze({
    label: 'correspondence code',
    aliases: ['correspondence_code', 'correspondence', 'correspondence_code_9'],
  }),
  urbanRural: Object.freeze({
    label: 'urban/rural classification',
    aliases: ['urban_rural_code', 'urban_rural', 'urban_rural_classification', 'classification'],
  }),
  population: Object.freeze({
    label: '2024 POPCEN population',
    aliases: ['population_2024', 'popcen_2024', '2024_popcen', 'population'],
  }),
});

const DISTRICT_COLUMNS = Object.freeze({
  psgcCode: Object.freeze({
    label: 'district snapshot PSGC code',
    aliases: ['psgc_10_code', 'psgc10_code', 'psgc_code', 'barangay_code'],
  }),
  districtNo: Object.freeze({
    label: 'QC district number',
    aliases: ['district_no', 'district_number', 'district'],
  }),
  displayName: Object.freeze({
    label: 'QC display barangay name',
    aliases: ['display_name', 'qc_display_name', 'barangay_name', 'name'],
  }),
});

const HOSPITAL_COLUMNS = Object.freeze({
  name: Object.freeze({ label: 'hospital name', aliases: ['hospital_name', 'facility_name', 'facility', 'name'] }),
  code: Object.freeze({ label: 'hospital code', aliases: ['hospital_code', 'code', 'facility_code'] }),
  ownership: Object.freeze({ label: 'hospital ownership', aliases: ['ownership_code', 'ownership', 'owner'] }),
  address: Object.freeze({
    label: 'hospital official address',
    aliases: ['address_text', 'official_address', 'address'],
  }),
});

const FLOOD_FIRE_COLUMNS = Object.freeze({
  districtNo: Object.freeze({ label: 'flood/fire district number', aliases: ['district_no', 'district_number', 'district'] }),
  barangayName: Object.freeze({
    label: 'raw flood/fire barangay name',
    aliases: ['source_barangay_name', 'barangay_name', 'source_name', 'barangay'],
  }),
  siteName: Object.freeze({
    label: 'flood/fire site name',
    aliases: ['site_name', 'facility_name', 'facility', 'evacuation_site'],
  }),
});

const FLOOD_FIRE_ADDRESS_ALIASES = Object.freeze(['address_text', 'address', 'context']);

const EARTHQUAKE_COLUMNS = Object.freeze({
  districtNo: Object.freeze({ label: 'earthquake district number', aliases: ['district_no', 'district_number', 'district'] }),
  siteName: Object.freeze({
    label: 'official earthquake location',
    aliases: ['site_name', 'official_location', 'location', 'facility_name'],
  }),
  address: Object.freeze({
    label: 'official earthquake address/context',
    aliases: ['address_text', 'official_address_context', 'address_context', 'address', 'context'],
  }),
});

const OPERATIONAL_COLUMNS = Object.freeze({
  sourceRowKey: Object.freeze({
    label: 'operational source row key',
    aliases: ['source_row_key', 'source_key', 'public_site_id', 'site_key'],
  }),
  districtNo: Object.freeze({ label: 'operational district number', aliases: ['district_no', 'district_number', 'district'] }),
  barangayName: Object.freeze({
    label: 'operational barangay name',
    aliases: ['source_barangay_name', 'barangay_name', 'barangay'],
  }),
  siteName: Object.freeze({ label: 'operational site name', aliases: ['site_name', 'facility_name', 'facility'] }),
  latitude: Object.freeze({ label: 'operational latitude', aliases: ['latitude', 'lat'] }),
  longitude: Object.freeze({ label: 'operational longitude', aliases: ['longitude', 'lon', 'lng'] }),
  verificationUrl: Object.freeze({
    label: 'per-row coordinate verification source URL',
    aliases: ['verification_source_url', 'verification_url', 'coordinate_source_url', 'source_url'],
  }),
});

test('catches missing or incomplete M2 source-manifest provenance', () => {
  const { entries } = readManifest();
  assert.equal(entries.length, EXPECTED_SNAPSHOTS.length, 'manifest must have one entry for each required snapshot');
  for (const expected of EXPECTED_SNAPSHOTS) {
    assertManifestEntry(findManifestEntry(entries, expected.file), expected);
  }
});

test('catches quoted-CSV parsing drift and wrong public snapshot row counts', () => {
  const snapshots = readAllSnapshots();
  for (const expected of EXPECTED_SNAPSHOTS) {
    const snapshot = snapshots.get(expected.file);
    assert.equal(snapshot.rows.length, expected.rawRows, `${expected.file} must contain ${expected.rawRows} data rows`);
    assert.ok(snapshot.headers.length >= 2, `${expected.file} must expose at least two CSV columns`);
    for (const row of snapshot.rows) {
      assert.equal(Object.keys(row).length, snapshot.headers.length, `${expected.file} rows must retain quoted fields`);
    }
  }
});

test('catches barangay snapshots with missing PSGC rows, urban flags, population, or district split', () => {
  const snapshots = readAllSnapshots();
  const psa = snapshots.get('psa_qc_barangays_2026.csv');
  const districts = snapshots.get('qc_barangay_districts_2026.csv');
  const psaColumns = requireColumns(psa, PSA_COLUMNS);
  const districtColumns = requireColumns(districts, DISTRICT_COLUMNS);

  const psgcCodes = new Set();
  const correspondenceCodes = new Set();
  let population = 0;
  const psaNames = new Set();
  for (const [index, row] of psa.rows.entries()) {
    requireNonEmpty(row, psaColumns.name, `PSA row ${index + 2} name`);
    requireNonEmpty(row, psaColumns.psgcCode, `PSA row ${index + 2} PSGC code`);
    requireNonEmpty(row, psaColumns.correspondenceCode, `PSA row ${index + 2} correspondence code`);
    requireNonEmpty(row, psaColumns.urbanRural, `PSA row ${index + 2} urban/rural value`);
    requireNonEmpty(row, psaColumns.population, `PSA row ${index + 2} population`);
    assert.match(row[psaColumns.psgcCode], /^\d{10}$/, `PSA row ${index + 2} PSGC code must be 10 digits`);
    assert.match(row[psaColumns.correspondenceCode], /^\d{9}$/, `PSA row ${index + 2} correspondence code must be 9 digits`);
    assert.equal(row[psaColumns.urbanRural].toUpperCase(), 'URBAN', `PSA row ${index + 2} must be URBAN`);
    const parsedPopulation = parseNumber(row[psaColumns.population], `PSA row ${index + 2} population`);
    assert.ok(Number.isInteger(parsedPopulation) && parsedPopulation >= 0, `PSA row ${index + 2} population must be a nonnegative integer`);
    psgcCodes.add(row[psaColumns.psgcCode]);
    correspondenceCodes.add(row[psaColumns.correspondenceCode]);
    population += parsedPopulation;
    psaNames.add(normalizeDisplay(row[psaColumns.name]));
  }
  assert.equal(psgcCodes.size, 142, 'PSA PSGC codes must be unique across all 142 rows');
  assert.equal(correspondenceCodes.size, 142, 'PSA correspondence codes must be unique across all 142 rows');
  assert.equal(population, EXPECTED_POPULATION_2024, 'PSA 2024 POPCEN population checksum must be 3,084,270');

  const districtCodes = new Set();
  const districtCounts = new Map();
  const mappedPsgcCodes = new Set();
  const directoryNames = new Set();
  for (const [index, row] of districts.rows.entries()) {
    requireNonEmpty(row, districtColumns.psgcCode, `district row ${index + 2} PSGC code`);
    requireNonEmpty(row, districtColumns.districtNo, `district row ${index + 2} district number`);
    requireNonEmpty(row, districtColumns.displayName, `district row ${index + 2} display name`);
    const districtNo = parseNumber(row[districtColumns.districtNo], `district row ${index + 2} district number`);
    assert.ok(Number.isInteger(districtNo) && districtNo >= 1 && districtNo <= 6, `district row ${index + 2} must map to district 1..6`);
    assert.ok(psgcCodes.has(row[districtColumns.psgcCode]), `district row ${index + 2} must reference a PSA PSGC code`);
    districtCodes.add(districtNo);
    mappedPsgcCodes.add(row[districtColumns.psgcCode]);
    districtCounts.set(districtNo, (districtCounts.get(districtNo) ?? 0) + 1);
    directoryNames.add(normalizeDisplay(row[districtColumns.displayName]));
  }
  assert.equal(districtCodes.size, 6, 'district snapshot must represent all six QC districts');
  assert.equal(mappedPsgcCodes.size, 142, 'district snapshot must map every PSA PSGC row exactly once');
  for (const [districtNo, expectedCount] of Object.entries(EXPECTED_DISTRICT_COUNTS)) {
    assert.equal(districtCounts.get(Number(districtNo)), expectedCount, `district ${districtNo} must contain ${expectedCount} barangays`);
  }

  for (const variant of EXPECTED_ALIAS_VARIANTS) {
    assert.ok(psaNames.has(normalizeDisplay(variant.source)), `PSA snapshot must retain source name ${variant.source}`);
    assert.ok(directoryNames.has(normalizeDisplay(variant.directory)), `directory snapshot must retain known alias ${variant.directory}`);
  }
});

test('catches hospital and evacuation snapshots that drift from official rows or required fields', () => {
  const snapshots = readAllSnapshots();
  const hospitals = snapshots.get('qc_government_hospitals_2025.csv');
  const floodFire = snapshots.get('qc_evacuation_sites_flood_fire_2026.csv');
  const earthquake = snapshots.get('qc_evacuation_sites_earthquake_2026.csv');
  const hospitalColumns = requireColumns(hospitals, HOSPITAL_COLUMNS);
  const floodColumns = requireColumns(floodFire, FLOOD_FIRE_COLUMNS);
  const floodAddressColumn = FLOOD_FIRE_ADDRESS_ALIASES
    .map(normalizeHeader)
    .find((candidate) => floodFire.normalizedHeaders.includes(candidate));
  const earthquakeColumns = requireColumns(earthquake, EARTHQUAKE_COLUMNS);

  const hospitalNames = new Set();
  for (const [index, row] of hospitals.rows.entries()) {
    for (const [key, column] of Object.entries(hospitalColumns)) {
      requireNonEmpty(row, column, `hospital row ${index + 2} ${key}`);
    }
    hospitalNames.add(normalizeDisplay(row[hospitalColumns.name]));
  }
  assert.equal(hospitalNames.size, 11, 'hospital names must be unique across 11 rows');
  for (const expectedName of EXPECTED_HOSPITAL_NAMES) {
    assert.ok(hospitalNames.has(normalizeDisplay(expectedName)), `hospital snapshot must include ${expectedName}`);
  }

  const floodNames = new Set();
  for (const [index, row] of floodFire.rows.entries()) {
    for (const [key, column] of Object.entries(floodColumns)) {
      requireNonEmpty(row, column, `flood/fire row ${index + 2} ${key}`);
    }
    if (floodAddressColumn) {
      requireNonEmpty(row, floodAddressColumn, `flood/fire row ${index + 2} address`);
    }
    floodNames.add(`${row[floodColumns.districtNo]}|${row[floodColumns.barangayName]}|${row[floodColumns.siteName]}`);
  }
  assert.equal(floodFire.rows.length, 415, 'flood/fire source snapshot must retain all 415 published rows');
  assert.ok(floodNames.size <= 415, 'flood/fire parser must preserve duplicate source rows rather than inventing rows');

  const earthquakeNames = new Set();
  for (const [index, row] of earthquake.rows.entries()) {
    for (const [key, column] of Object.entries(earthquakeColumns)) {
      requireNonEmpty(row, column, `earthquake row ${index + 2} ${key}`);
    }
    earthquakeNames.add(normalizeDisplay(row[earthquakeColumns.siteName]));
  }
  assert.equal(earthquakeNames.size, 7, 'earthquake source locations must be unique across seven rows');
  for (const expectedName of EXPECTED_EARTHQUAKE_SITES) {
    assert.ok(earthquakeNames.has(normalizeDisplay(expectedName)), `earthquake snapshot must include ${expectedName}`);
  }
});

test('catches operational evacuation rows missing verification URLs or plausible nonzero QC coordinates', () => {
  const operational = readSnapshot('qc_operational_evacuation_subset_2026.csv');
  const columns = requireColumns(operational, OPERATIONAL_COLUMNS);
  const districtCounts = new Map();
  const sourceKeys = new Set();

  assert.equal(operational.rows.length, 24, 'operational evacuation subset must contain 24 rows');
  for (const [index, row] of operational.rows.entries()) {
    for (const [key, column] of Object.entries(columns)) {
      requireNonEmpty(row, column, `operational row ${index + 2} ${key}`);
    }
    const districtNo = parseNumber(row[columns.districtNo], `operational row ${index + 2} district number`);
    const latitude = parseNumber(row[columns.latitude], `operational row ${index + 2} latitude`);
    const longitude = parseNumber(row[columns.longitude], `operational row ${index + 2} longitude`);
    assert.ok(Number.isInteger(districtNo) && districtNo >= 1 && districtNo <= 6, `operational row ${index + 2} must reference district 1..6`);
    assert.ok(Number.isFinite(latitude) && Number.isFinite(longitude), `operational row ${index + 2} coordinates must be finite`);
    assert.notEqual(latitude, 0, `operational row ${index + 2} latitude must not be zero`);
    assert.notEqual(longitude, 0, `operational row ${index + 2} longitude must not be zero`);
    assert.ok(latitude >= 14.50 && latitude <= 14.90, `operational row ${index + 2} latitude must be plausible for Quezon City`);
    assert.ok(longitude >= 120.85 && longitude <= 121.25, `operational row ${index + 2} longitude must be plausible for Quezon City`);
    assert.match(row[columns.verificationUrl], /^https?:\/\//, `operational row ${index + 2} must carry a verification_source_url`);
    assert.ok(!sourceKeys.has(row[columns.sourceRowKey]), `operational row ${index + 2} source row key must be unique`);
    sourceKeys.add(row[columns.sourceRowKey]);
    districtCounts.set(districtNo, (districtCounts.get(districtNo) ?? 0) + 1);
  }
  for (const districtNo of Object.keys(EXPECTED_DISTRICT_COUNTS)) {
    assert.ok((districtCounts.get(Number(districtNo)) ?? 0) >= 4, `operational subset needs at least four rows in district ${districtNo}`);
  }
});

test('catches missing canonical M2 query scripts', () => {
  const queryRoot = path.join(REPOSITORY_ROOT, 'database', 'queries', 'm2');
  for (const fileName of EXPECTED_QUERY_FILES) {
    const filePath = path.join(queryRoot, fileName);
    assert.ok(fs.existsSync(filePath), `canonical M2 query script is missing: ${filePath}`);
    assert.ok(fs.statSync(filePath).isFile(), `${filePath} must be a regular file`);
    assert.ok(fs.readFileSync(filePath, 'utf8').trim(), `${filePath} must not be empty`);
  }
});
