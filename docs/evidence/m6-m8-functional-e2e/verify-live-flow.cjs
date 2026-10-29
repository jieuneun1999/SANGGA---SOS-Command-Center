// Opt-in, owner-authorized local integration. No migrations, seed or existing-row writes.
// Credentials enter through process environment; receipts contain no tokens/passwords.
const fs = require('node:fs/promises');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const { randomUUID, createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const apiRequire = createRequire(path.join(root, 'apps/api/package.json'));
const ccRequire = createRequire(path.join(root, 'apps/command-center/package.json'));
const oracle = apiRequire('oracledb');
const bcrypt = apiRequire('bcryptjs');
const { chromium, expect } = ccRequire('@playwright/test');
const { io } = ccRequire('socket.io-client');
const prefix = `SYN-E2E-${randomUUID().slice(0, 8)}`;
const fence = randomUUID();
const output = path.join(root, 'tmp/m6-m8-functional-e2e', prefix);
const web = path.join(root, 'tmp/m6-m8-functional-e2e/web-final');
const api = 'http://localhost:3000';
const mobileOrigin = 'http://localhost:8082';
const ccOrigin = 'http://127.0.0.1:3100';
const queueKey = 'resqcity.sos.queue.v1';
const receipt = { run: prefix, startedAt: new Date().toISOString(),
  method: 'Actual Expo export and running Command Center; real loopback Nest, Oracle and Socket.IO',
  native: 'DEFERRED BY OWNER; browser localStorage is not native SQLite',
  checks: [], ids: {}, attempts: [], pageErrors: [], events: [], cleanup: 'NOT RUN' };
const ids = receipt.ids;
let connection, app, browser, observer, mobile, command, token;
let dropNextReceipt = false;
let holdReplayAfterLoss = false;
const seenPayloads = new Map();
const countedTables = ['USERS', 'CITIZENS', 'DEVICES', 'SOS_REPORTS', 'INCIDENTS',
  'INCIDENT_REPORT_LINKS', 'INCIDENT_STATUS_HISTORY', 'DISPATCHES', 'RESPONDER_TEAMS',
  'RESPONDERS', 'RESPONDER_CAPABILITIES', 'VEHICLES', 'RESOURCES', 'RESOURCE_INVENTORY',
  'DISPATCH_RESOURCE_ALLOCATIONS', 'RESOURCE_MOVEMENTS', 'IDEMPOTENCY_COMMANDS', 'AUDIT_LOG'];
async function sql(query, binds = {}) {
  return connection.execute(query, binds, { outFormat: oracle.OUT_FORMAT_OBJECT });
}
async function row(query, binds = {}) { return (await sql(query, binds)).rows[0]; }
async function scalar(query, binds = {}) { return Object.values(await row(query, binds))[0]; }
async function record(name, detail) {
  receipt.checks.push({ name, result: 'PASS', detail });
  await fs.writeFile(path.join(output, 'receipt.json'), JSON.stringify(receipt, null, 2));
  console.log(`PASS ${name}`);
}
async function counts() {
  const values = {};
  for (const table of countedTables) values[table] = await scalar(`SELECT COUNT(*) FROM RESQCITY_APP.${table}`);
  return values;
}
async function insert(table, column, fields) {
  const names = Object.keys(fields);
  const result = await sql(`INSERT INTO RESQCITY_APP.${table} (${names.join(',')})
    VALUES (${names.map((_, i) => `:v${i}`).join(',')}) RETURNING ${column} INTO :newId`,
  { ...Object.fromEntries(Object.values(fields).map((value, i) => [`v${i}`, value])),
    newId: { dir: oracle.BIND_OUT, type: oracle.NUMBER } });
  return result.outBinds.newId[0];
}
async function provision() {
  const passwordHash = await bcrypt.hash(process.env.RESQCITY_M8_TEST_PASSWORD, 10);
  ids.operator = await insert('USERS', 'USER_ID', { USERNAME: `${prefix}-OP`,
    DISPLAY_NAME: 'SYNTHETIC integration operator', ROLE_CODE: 'OPERATOR', STATUS_CODE: 'ACTIVE',
    PASSWORD_HASH: passwordHash });
  ids.citizenUser = await insert('USERS', 'USER_ID', { USERNAME: `${prefix}-CIT`,
    DISPLAY_NAME: 'SYNTHETIC integration citizen', ROLE_CODE: 'CITIZEN', STATUS_CODE: 'ACTIVE', PASSWORD_HASH: passwordHash });
  ids.citizen = await insert('CITIZENS', 'CITIZEN_ID', { USER_ID: ids.citizenUser,
    CITIZEN_CODE: `${prefix}-CIT`, DISPLAY_NAME: 'SYNTHETIC integration citizen' });
  ids.device = await insert('DEVICES', 'DEVICE_ID', { CITIZEN_ID: ids.citizen,
    INSTALLATION_ID: prefix, PLATFORM: 'WEB', STATUS_CODE: 'ACTIVE' });
  const actors = { CREATED_BY_USER_ID: ids.operator, UPDATED_BY_USER_ID: ids.operator };
  ids.team = await insert('RESPONDER_TEAMS', 'TEAM_ID', { TEAM_CODE: `${prefix}-TEAM`,
    TEAM_NAME: `${prefix} isolated team`, STATUS_CODE: 'ACTIVE',
    BASE_LATITUDE: 14.676, BASE_LONGITUDE: 121.0437, ...actors });
  // As in the installed M7 schema, scalar base coordinates alone do not
  // establish a team's optional authoritative Spatial point.
  await sql(`UPDATE RESQCITY_APP.RESPONDER_TEAMS
    SET LOCATION=MDSYS.SDO_GEOMETRY(2001,4326,MDSYS.SDO_POINT_TYPE(121.0437,14.676,NULL),NULL,NULL)
    WHERE TEAM_ID=:id`, { id: ids.team });
  ids.responder = await insert('RESPONDERS', 'RESPONDER_ID', { RESPONDER_CODE: `${prefix}-RESP`,
    DISPLAY_NAME: `${prefix} responder`, TEAM_ID: ids.team, STATUS_CODE: 'AVAILABLE', ...actors });
  await sql(`INSERT INTO RESQCITY_APP.RESPONDER_CAPABILITIES
    (RESPONDER_ID,CAPABILITY_TYPE_CODE,PROFICIENCY_LEVEL) VALUES (:id,'LOGISTICS',5)`, { id: ids.responder });
  ids.vehicle = await insert('VEHICLES', 'VEHICLE_ID', { VEHICLE_CODE: `${prefix}-VEH`,
    VEHICLE_TYPE: 'RESCUE_VAN', PLATE_NUMBER: prefix.slice(-8), TEAM_ID: ids.team,
    STATUS_CODE: 'AVAILABLE', CAPACITY: 8, CURRENT_LATITUDE: 14.676, CURRENT_LONGITUDE: 121.0437, ...actors });
  ids.resource = await insert('RESOURCES', 'RESOURCE_ID', { RESOURCE_CODE: `${prefix}-RES`,
    RESOURCE_NAME: `${prefix} equipment`, CATEGORY_CODE: 'EQUIPMENT', UNIT_OF_MEASURE: 'UNIT',
    MINIMUM_STOCK: 0, IS_ACTIVE: 'Y', ...actors });
  ids.inventory = await insert('RESOURCE_INVENTORY', 'INVENTORY_ID', { RESOURCE_ID: ids.resource,
    TEAM_ID: ids.team, QUANTITY_ON_HAND: 10, QUANTITY_RESERVED: 0, ...actors });
  await connection.commit();
  await record('Unique owned operator/citizen/device/assets provisioned', 'Existing device LAST_SEEN and existing accounts are not used');
}
async function startApi() {
  process.env.RESQCITY_SOS_DEVICE_INSTALLATION_ID = prefix;
  process.env.RESQCITY_CORS_ORIGINS = `${mobileOrigin},${ccOrigin},http://localhost:3100`;
  const { NestFactory } = apiRequire('@nestjs/core');
  const { AppModule } = await import(pathToFileURL(path.join(root, 'apps/api/dist/app.module.js')));
  app = await NestFactory.create(AppModule, { logger: false });
  app.enableCors({ origin: [mobileOrigin, ccOrigin, 'http://localhost:3100'] });
  app.use((request, response, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)
      && request.headers['x-sangga-test-run'] !== fence) {
      return response.status(403).json({ message: 'Isolated test runtime: writes fenced' });
    }
    next();
  });
  await app.listen(3000, '127.0.0.1');
}
async function stopApi() { if (app) { const current = app; app = null; await current.close(); } }
async function request(endpoint, body, options = {}) {
  const response = await fetch(api + endpoint, { method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Sangga-Test-Run': fence,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.key ? { 'Idempotency-Key': options.key } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const result = await response.json();
  assert.equal(response.status, options.status ?? 200,
    `${endpoint} status ${response.status}; code ${result.error?.code ?? 'none'}`);
  return result;
}
async function capture(page, name) { await page.screenshot({ path: path.join(output, `${name}.png`) }); }
async function setupBrowsers() {
  browser = await chromium.launch({ headless: true,
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const mobileContext = await browser.newContext({ viewport: { width: 411, height: 891 },
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  // The in-memory page has no network-resolved address-space classification.
  // Scope Edge's loopback permission to this disposable page origin only.
  await mobileContext.grantPermissions(['local-network-access'], { origin: mobileOrigin });
  const mime = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json',
    '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.css': 'text/css', '.ico': 'image/x-icon' };
  await mobileContext.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin === api || url.origin === 'http://127.0.0.1:3000') {
      if (url.pathname === '/api/sos' && req.method() === 'POST') {
        const payload = req.postDataJSON();
        const stored = await mobile.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), queueKey);
        assert.ok(stored.some(entry => entry.clientReportId === payload.clientReportId), 'Storage must precede real HTTP');
        seenPayloads.set(payload.clientReportId, payload);
        receipt.attempts.push(payload.clientReportId);
        await fs.writeFile(path.join(output, 'receipt.json'), JSON.stringify(receipt, null, 2));
        if (holdReplayAfterLoss) return route.abort('internetdisconnected');
        if (dropNextReceipt) {
          dropNextReceipt = false;
          const committed = await route.fetch({ headers: { ...req.headers(), 'x-sangga-test-run': fence } });
          assert.equal(committed.status(), 201);
          holdReplayAfterLoss = true;
          await record('Receipt lost after actual Oracle commit', 'Browser response aborted after real API 201; payload identity retained');
          return route.abort('connectionreset');
        }
      }
      return route.continue({ headers: { ...req.headers(), 'x-sangga-test-run': fence } });
    }
    if (url.origin === mobileOrigin) {
      if (req.method() === 'HEAD') return route.fulfill({ status: 200 });
      if (req.method() !== 'GET') return route.abort();
      const asset = path.resolve(web, `.${decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)}`);
      if (!asset.startsWith(web + path.sep)) return route.abort();
      try { return route.fulfill({ body: await fs.readFile(asset), contentType: mime[path.extname(asset)] || 'application/octet-stream' }); }
      catch { return route.fulfill({ status: 404 }); }
    }
    return route.abort();
  });
  mobile = await mobileContext.newPage();
  receipt.mobileNetwork = [];
  mobile.on('requestfailed', req => {
    if (new URL(req.url()).port === '3000') receipt.mobileNetwork.push({
      kind: 'failed', method: req.method(), path: new URL(req.url()).pathname, error: req.failure()?.errorText });
  });
  mobile.on('response', response => {
    if (new URL(response.url()).pathname === '/api/sos') receipt.mobileNetwork.push({
      kind: 'response', status: response.status(), allowOrigin: response.headers()['access-control-allow-origin'] });
  });
  mobile.on('console', message => {
    if (message.type() === 'error') receipt.mobileNetwork.push({ kind: 'console', text: message.text() });
  });
  const ccContext = await browser.newContext({ viewport: { width: 1672, height: 941 },
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  await ccContext.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (['http://localhost:3000', 'http://127.0.0.1:3000'].includes(url.origin)) {
      return route.continue({ headers: { ...req.headers(), 'x-sangga-test-run': fence } });
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method())) return route.abort();
    return route.continue();
  });
  command = await ccContext.newPage();
  for (const [label, page] of [['mobile', mobile], ['command-center', command]]) {
    page.setDefaultTimeout(30000);
    page.on('pageerror', error => receipt.pageErrors.push({ label, message: error.message }));
  }
  const html = await fs.readFile(path.join(web, 'index.html'), 'utf8');
  const bundle = html.match(/<script src="([^"]+)"/)[1];
  receipt.mobileBundleSha256 = createHash('sha256').update(await fs.readFile(path.join(web, bundle))).digest('hex');
}
async function mobileRecords() {
  return mobile.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), queueKey);
}
async function runFlow() {
  await startApi();
  assert.equal((await fetch(api + '/oracle/health')).status, 200);
  const login = await request('/api/auth/login', { username: `${prefix}-OP`, password: process.env.RESQCITY_M8_TEST_PASSWORD });
  token = login.accessToken;
  assert.ok(token);
  const citizenLogin = await request('/api/auth/login', { username: `${prefix}-CIT`, password: process.env.RESQCITY_M8_TEST_PASSWORD });
  const forbidden = await fetch(api + '/api/incidents', { headers: { Authorization: `Bearer ${citizenLogin.accessToken}` } });
  assert.equal(forbidden.status, 403);
  await request('/api/auth/login', { username: `${prefix}-OP`, password: randomUUID() }, { status: 401 });
  const denied = await fetch(api + '/api/incidents');
  assert.equal(denied.status, 401);
  const unfenced = await fetch(api + '/api/sos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(unfenced.status, 403);
  await record('Real API health, normal operator login and unauthorized-write/read rejection');
  observer = io(api, { transports: ['websocket'], reconnectionDelay: 100 });
  observer.onAny((name, payload) => receipt.events.push({ name, id: payload.sosReportId ?? payload.entityId,
    status: payload.status ?? payload.payload?.statusCode }));
  await new Promise((resolve, reject) => { observer.once('connect', resolve); observer.once('connect_error', reject); });
  await setupBrowsers();
  await command.goto(ccOrigin);
  await command.getByLabel('Operator Username', { exact: true }).fill(`${prefix}-OP`);
  await command.getByLabel('Password', { exact: true }).fill(process.env.RESQCITY_M8_TEST_PASSWORD);
  await command.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(command.getByRole('searchbox', { name: 'Search SOS reports' })).toBeVisible();
  await record('Command Center signs in through real login form');
  await stopApi();
  await mobile.goto(mobileOrigin);
  await mobile.getByRole('button', { name: 'SOS. Start an emergency report' }).click();
  await mobile.getByRole('button', { name: /^Other Emergency\./ }).click();
  await mobile.getByRole('button', { name: 'Increase people count' }).click();
  await mobile.getByRole('textbox').fill(`LOCAL TEST SYNTHETIC ${prefix}. Integration only. Do not dispatch outside this isolated fixture.`);
  await capture(mobile, 'm03-real-flow');
  await mobile.getByRole('button', { name: 'Continue', exact: true }).click();
  await capture(mobile, 'm04-real-flow');
  await mobile.getByRole('button', { name: 'Send SOS', exact: true }).click();
  await expect.poll(async () => (await mobileRecords())[0]?.status).toBe('PENDING');
  const clientId = (await mobileRecords())[0].clientReportId;
  await mobile.reload();
  assert.equal((await mobileRecords())[0].clientReportId, clientId);
  await mobile.getByRole('button', { name: 'Progress', exact: true }).click();
  await expect(mobile.getByRole('heading', { name: 'Report progress', exact: true })).toBeVisible();
  await capture(mobile, 'm05-real-api-outage');
  await record('Real API outage and browser restart retain one PENDING report', { clientId });
  dropNextReceipt = true;
  await startApi();
  await expect.poll(() => observer.connected, { timeout: 15000 }).toBe(true);
  await mobile.reload();
  await expect.poll(async () => scalar('SELECT COUNT(*) FROM RESQCITY_APP.SOS_REPORTS WHERE DEVICE_ID=:id', { id: ids.device }),
    { timeout: 30000 }).toBe(1);
  await expect.poll(() => receipt.checks.some(check => check.name === 'Receipt lost after actual Oracle commit'), { timeout: 30000 }).toBe(true);
  await expect.poll(async () => (await mobileRecords())[0]?.status).toBe('PENDING');
  await capture(mobile, 'm05-real-commit-lost-response');
  holdReplayAfterLoss = false;
  await mobile.reload();
  await expect.poll(async () => (await mobileRecords())[0]?.status, { timeout: 30000 }).toBe('SENT');
  ids.report = (await mobileRecords())[0].serverId;
  receipt.reference = (await mobileRecords())[0].serverReference;
  const persisted = await row(`SELECT SOS_REPORT_ID, CLIENT_REPORT_ID, EMERGENCY_TYPE, PEOPLE_COUNT, STATUS_CODE,
    LATITUDE, LONGITUDE, DBMS_LOB.SUBSTR(DESCRIPTION,4000,1) DESCRIPTION FROM RESQCITY_APP.SOS_REPORTS WHERE SOS_REPORT_ID=:id`, { id: ids.report });
  assert.equal(persisted.CLIENT_REPORT_ID, clientId);
  assert.equal(persisted.PEOPLE_COUNT, 2);
  assert.equal(persisted.EMERGENCY_TYPE, 'OTHER');
  assert.equal(persisted.STATUS_CODE, 'RECEIVED');
  assert.equal(persisted.LATITUDE, seenPayloads.get(clientId).latitude);
  assert.equal(persisted.LONGITUDE, seenPayloads.get(clientId).longitude);
  assert.equal(await scalar('SELECT COUNT(*) FROM RESQCITY_APP.SOS_REPORTS WHERE DEVICE_ID=:id', { id: ids.device }), 1);
  await command.getByRole('searchbox', { name: 'Search SOS reports' }).fill(receipt.reference);
  const queueRow = command.getByRole('button').filter({ hasText: receipt.reference });
  await expect(queueRow).toHaveCount(1);
  await queueRow.click();
  await capture(command, 'c01-realtime-received');
  await record('Reconnect and lost-receipt replay converge to one Oracle report and one C01 row',
    { reportId: ids.report, reference: receipt.reference, people: 2, payloadMatchesOracle: true });
  const marker = command.locator('.maplibregl-marker')
    .and(command.locator(`[aria-label*="${receipt.reference}"]`));
  await expect(marker).toHaveCount(1);
  await expect(command.getByRole('region', { name: 'Report location', exact: true }))
    .toContainText(`${persisted.LATITUDE.toFixed(5)}, ${persisted.LONGITUDE.toFixed(5)}`);
  await expect(command.getByRole('region', { name: 'People affected', exact: true })).toContainText('2 people');
  await record('Selected C01 queue/inspector/map marker share report identity');
  await command.getByRole('button', { name: /^Acknowledge report$/i }).click();
  await expect.poll(async () => scalar('SELECT STATUS_CODE FROM RESQCITY_APP.SOS_REPORTS WHERE SOS_REPORT_ID=:id', { id: ids.report })).toBe('VERIFIED');
  await mobile.getByRole('button', { name: 'Reports', exact: true }).click();
  await mobile.getByRole('button', { name: /^Other Emergency, status:/ }).click();
  await expect(mobile.getByText('VERIFIED', { exact: true }).first()).toBeVisible({ timeout: 20000 });
  await expect(mobile.getByText('AWAITING', { exact: true })).toHaveCount(4);
  await capture(mobile, 'm07-real-verified');
  await capture(command, 'c01-real-verified');
  await record('Real UI acknowledgement commits VERIFIED and Mobile polls matching identity', 'Four future stages remain AWAITING');
  const payload = { ...seenPayloads.get(clientId), clientReportId: `${prefix}-RACE` };
  const races = await Promise.all(Array.from({ length: 6 }, () => request('/api/sos', payload, { status: 201 })));
  ids.raceReport = races[0].sosReportId;
  assert.ok(races.every(result => result.sosReportId === ids.raceReport));
  assert.equal(await scalar('SELECT COUNT(*) FROM RESQCITY_APP.SOS_REPORTS WHERE CLIENT_REPORT_ID=:id', { id: payload.clientReportId }), 1);
  await expect.poll(() => receipt.events.filter(event => event.name === 'sos.created' && event.id === ids.raceReport).length).toBe(1);
  assert.equal(receipt.events.filter(event => event.name === 'sos.created' && event.id === ids.report).length, 1);
  await record('Six concurrent real SOS requests: one row, same receipt and one observed creation publication',
    'Observed per-process run only; no exactly-once network guarantee');
  const created = await request('/api/incidents/from-report', { sosReportId: ids.report,
    title: `${prefix} isolated response`, summary: 'LOCAL TEST SYNTHETIC. Exact fixture cleanup follows.', priorityCode: 'HIGH' }, { status: 201 });
  ids.incident = created.incidentId;
  await request(`/api/incidents/${ids.incident}/reports`, { sosReportId: ids.raceReport, linkType: 'RELATED' });
  const incident = await request(`/api/incidents/${ids.incident}`);
  assert.deepEqual([...incident.linkedReportIds].sort(), [ids.report, ids.raceReport].sort());
  assert.equal((await request('/api/incidents')).find(item => item.incidentId === ids.incident).linkedReportIds.length, 2);
  await request(`/api/incidents/${ids.incident}/priority`, { priorityCode: 'CRITICAL' });
  await request(`/api/incidents/${ids.incident}/status`, { statusCode: 'ACKNOWLEDGED', changeReason: prefix });
  const teamsBefore = await request(`/api/spatial/teams?incidentId=${ids.incident}&capabilityCode=LOGISTICS&limit=50`);
  assert.ok(teamsBefore.some(item => item.teamId === ids.team));
  const hospitals = await request(`/api/spatial/hospitals?incidentId=${ids.incident}&limit=10`);
  const evacuation = await request(`/api/spatial/evacuation-centers?incidentId=${ids.incident}&requiredCapacity=1&limit=10`);
  for (const candidates of [hospitals, evacuation]) {
    assert.ok(candidates.every(item => Number.isFinite(item.distanceMeters) && item.distanceMeters >= 0));
    for (let index = 1; index < candidates.length; index++) assert.ok(candidates[index].distanceMeters >= candidates[index - 1].distanceMeters);
  }
  await record('Real Oracle Spatial eligibility and ordered facility candidates', { hospitalCount: hospitals.length, evacuationCount: evacuation.length });
  const recommended = await request('/api/dispatches', { incidentId: ids.incident, teamId: ids.team,
    responderId: ids.responder, vehicleId: ids.vehicle, resourceRequests: [{ inventoryId: ids.inventory, quantity: 3 }] },
    { key: randomUUID(), status: 201 });
  ids.dispatch = recommended.dispatch.dispatchId;
  assert.equal(await scalar('SELECT QUANTITY_RESERVED FROM RESQCITY_APP.RESOURCE_INVENTORY WHERE INVENTORY_ID=:id', { id: ids.inventory }), 0);
  const approvalKey = randomUUID();
  const approval = await request(`/api/dispatches/${ids.dispatch}/approve`, { resourceRequests: [{ inventoryId: ids.inventory, quantity: 3 }] }, { key: approvalKey });
  await request(`/api/dispatches/${ids.dispatch}/approve`, { resourceRequests: [{ inventoryId: ids.inventory, quantity: 3 }] }, { key: approvalKey });
  assert.equal(await scalar('SELECT QUANTITY_RESERVED FROM RESQCITY_APP.RESOURCE_INVENTORY WHERE INVENTORY_ID=:id', { id: ids.inventory }), 3);
  await record('Real incident links and dispatch recommendation/approval/replay', 'Recommendation reserves zero; approval replay reserves exactly three once');
  const teamsAfter = await request(`/api/spatial/teams?incidentId=${ids.incident}&capabilityCode=LOGISTICS&limit=50`);
  assert.ok(!teamsAfter.some(item => item.teamId === ids.team), 'Assigned team cannot remain a suitable candidate');
  receipt.incidentReference = incident.incidentReference;
  receipt.dispatchReference = recommended.dispatch.dispatchReference;
  for (const [route, search, query, heading] of [
    ['/incidents', 'Search incident reference or title', receipt.incidentReference, 'Incidents'],
    ['/dispatches', 'Search dispatch reference, incident, team, or location', receipt.dispatchReference, 'Dispatches'],
  ]) {
    await command.goto(ccOrigin + route);
    const searchBox = command.getByRole('searchbox');
    await expect(searchBox.first()).toBeVisible();
    await searchBox.first().fill(query);
    await expect(command.getByText(query, { exact: true }).first()).toBeVisible();
    await capture(command, heading.toLowerCase() + '-real-data');
  }
  const teams = await request('/api/assets/teams');
  assert.ok(teams.some(item => item.teamId === ids.team));
  const vehicles = await request('/api/assets/vehicles');
  assert.equal(vehicles.find(item => item.vehicleId === ids.vehicle).statusCode, 'ASSIGNED');
  await command.goto(ccOrigin + '/resources');
  await expect(command.getByRole('searchbox').first()).toBeVisible();
  await command.getByRole('searchbox').first().fill(prefix);
  await expect(command.getByText(`${prefix}-TEAM`, { exact: true }).first()).toBeVisible();
  await capture(command, 'c05-real-assigned-assets');
  await command.goto(ccOrigin + '/overview');
  await expect(command.getByText(receipt.dispatchReference, { exact: true })).toBeVisible();
  await capture(command, 'c02-active-response');
  await command.goto(ccOrigin + '/dispatches');
  await command.getByRole('searchbox').first().fill(receipt.dispatchReference);
  for (const [label, status] of [['Mark En Route', 'EN_ROUTE'], ['Mark Arrived', 'ARRIVED'], ['Mark Complete', 'COMPLETED']]) {
    await command.getByRole('button', { name: label, exact: true }).click();
    await expect.poll(async () => scalar('SELECT STATUS_CODE FROM RESQCITY_APP.DISPATCHES WHERE DISPATCH_ID=:id', { id: ids.dispatch })).toBe(status);
    assert.equal(await scalar('SELECT STATUS_CODE FROM RESQCITY_APP.DISPATCHES WHERE DISPATCH_ID=:id', { id: ids.dispatch }), status);
  }
  await record('C04 actual next-action buttons commit EN_ROUTE, ARRIVED and COMPLETED');
  assert.notEqual((await request(`/api/incidents/${ids.incident}`)).statusCode, 'RESOLVED');
  assert.equal(await scalar('SELECT QUANTITY_RESERVED FROM RESQCITY_APP.RESOURCE_INVENTORY WHERE INVENTORY_ID=:id', { id: ids.inventory }), 0);
  assert.equal((await request(`/api/incidents/${ids.incident}`)).statusCode, 'IN_PROGRESS');
  await request(`/api/incidents/${ids.incident}/status`, { statusCode: 'IN_PROGRESS', changeReason: prefix }, { status: 409 });
  await command.goto(ccOrigin + '/incidents');
  await command.getByRole('searchbox').first().fill(receipt.incidentReference);
  for (const status of ['RESOLVED', 'CLOSED']) {
    await command.getByLabel('Update status to', { exact: true }).selectOption(status);
    await command.getByRole('button', { name: 'Update Status', exact: true }).click();
    await expect.poll(async () => scalar('SELECT STATUS_CODE FROM RESQCITY_APP.INCIDENTS WHERE INCIDENT_ID=:id', { id: ids.incident })).toBe(status);
  }
  await record('Dispatch lifecycle and resource release; incident closure separately authorized', 'Dispatch completion did not auto-resolve incident');
  for (const route of ['/overview', '/facilities', '/history']) {
    await command.goto(ccOrigin + route);
    await expect(command.locator('main')).toBeVisible();
    await capture(command, route.slice(1) + '-real-data');
  }
  await command.getByRole('tab', { name: /Incident Archive/ }).click();
  await command.getByRole('searchbox').first().fill(receipt.incidentReference);
  await expect(command.getByText(receipt.incidentReference, { exact: true }).first()).toBeVisible();
  await expect(command.getByRole('list', { name: 'Returned record timeline' })).toBeVisible();
  await capture(command, 'c07-terminal-incident-timeline');
  await command.getByRole('tab', { name: /Dispatch History/ }).click();
  await command.getByRole('searchbox').first().fill(receipt.dispatchReference);
  await expect(command.getByText(receipt.dispatchReference, { exact: true }).first()).toBeVisible();
  await capture(command, 'c07-completed-dispatch');
  await record('C07 real terminal incident and completed dispatch archives with recorded timeline');
  const snapshot = await request('/api/operations/snapshot');
  assert.ok(!snapshot.sosInbox.some(item => item.id === ids.report));
  await mobile.reload();
  await mobile.getByRole('button', { name: 'Reports', exact: true }).click();
  await mobile.getByRole('button', { name: /^Other Emergency, status:/ }).click();
  await expect(mobile.getByText('AWAITING', { exact: true })).toHaveCount(4);
  await capture(mobile, 'm07-linked-status-contract-limit');
  await record('Mobile LINKED report contract limitation remains truthful', 'Public inbox excludes LINKED; no invented dispatch lifecycle readback');
  assert.deepEqual(receipt.pageErrors, []);
  void approval;
}
async function cleanup() {
  await connection.rollback();
  // Recover only this run's exact fixture graph, even if an HTTP response was lost.
  const own = async (table, id, filter, binds) => (await sql(`SELECT ${id} ID FROM RESQCITY_APP.${table} WHERE ${filter}`, binds)).rows.map(entry => entry.ID);
  const remove = async (table, column, values) => {
    if (!values.length) return;
    const binds = Object.fromEntries(values.map((value, i) => [`v${i}`, value]));
    await sql(`DELETE FROM RESQCITY_APP.${table} WHERE ${column} IN (${values.map((_, i) => `:v${i}`).join(',')})`, binds);
  };
  const actors = await own('USERS', 'USER_ID', 'USERNAME IN (:op,:cit)', { op: `${prefix}-OP`, cit: `${prefix}-CIT` });
  if (!actors.length) return;
  const incidentIds = ids.operator ? await own('INCIDENTS', 'INCIDENT_ID', 'CREATED_BY_USER_ID=:id', { id: ids.operator }) : [];
  const dispatchIds = ids.operator ? await own('DISPATCHES', 'DISPATCH_ID', 'RECOMMENDED_BY_USER_ID=:id', { id: ids.operator }) : [];
  await remove('AUDIT_LOG', 'ACTOR_USER_ID', actors);
  await remove('IDEMPOTENCY_COMMANDS', 'ACTOR_USER_ID', actors);
  await remove('INCIDENT_STATUS_HISTORY', 'INCIDENT_ID', incidentIds);
  await remove('INCIDENT_REPORT_LINKS', 'INCIDENT_ID', incidentIds);
  await remove('DISPATCH_RESOURCE_ALLOCATIONS', 'DISPATCH_ID', dispatchIds);
  await remove('DISPATCHES', 'DISPATCH_ID', dispatchIds);
  await remove('INCIDENTS', 'INCIDENT_ID', incidentIds);
  if (ids.device) await remove('SOS_REPORTS', 'DEVICE_ID', [ids.device]);
  if (ids.inventory) {
    await remove('RESOURCE_MOVEMENTS', 'INVENTORY_ID', [ids.inventory]);
    await remove('RESOURCE_INVENTORY', 'INVENTORY_ID', [ids.inventory]);
  }
  if (ids.responder) {
    await remove('RESPONDER_CAPABILITIES', 'RESPONDER_ID', [ids.responder]);
    await remove('RESPONDERS', 'RESPONDER_ID', [ids.responder]);
  }
  for (const [table, column, id] of [['VEHICLES', 'VEHICLE_ID', ids.vehicle],
    ['RESPONDER_TEAMS', 'TEAM_ID', ids.team], ['RESOURCES', 'RESOURCE_ID', ids.resource],
    ['DEVICES', 'DEVICE_ID', ids.device], ['CITIZENS', 'CITIZEN_ID', ids.citizen]]) {
    if (id) await remove(table, column, [id]);
  }
  await remove('USERS', 'USER_ID', actors);
  await connection.commit();
}
(async () => {
  assert.equal(process.env.RESQCITY_LIVE_E2E_APPROVED, 'yes', 'Explicit opt-in required');
  assert.equal(process.env.ORACLE_CONNECT_STRING, '127.0.0.1:1521/FREEPDB1');
  assert.equal(process.env.ORACLE_USER, 'RESQCITY_APP');
  for (const key of ['ORACLE_PASSWORD', 'RESQCITY_JWT_SECRET', 'RESQCITY_M8_TEST_PASSWORD']) assert.ok(process.env[key]);
  await fs.mkdir(output, { recursive: true });
  connection = await oracle.getConnection({ user: process.env.ORACLE_USER,
    password: process.env.ORACLE_PASSWORD, connectString: process.env.ORACLE_CONNECT_STRING });
  receipt.before = await counts();
  try {
    await provision();
    await runFlow();
    receipt.result = 'PASS';
  } catch (error) {
    receipt.result = 'FAIL'; receipt.failure = String(error);
    if (mobile) receipt.queueOnFailure = await mobileRecords().catch(() => []);
    if (mobile) await capture(mobile, 'failure-mobile').catch(() => {});
    if (command) {
      await capture(command, 'failure-command').catch(() => {});
      await fs.writeFile(path.join(output, 'failure-command.txt'), await command.locator('body').innerText()).catch(() => {});
    }
    process.exitCode = 1;
  } finally {
    observer?.disconnect();
    await browser?.close();
    await stopApi();
    try {
      await cleanup();
      receipt.after = await counts();
      assert.deepEqual(receipt.after, receipt.before, 'All tracked table counts must match after exact cleanup');
      receipt.cleanup = 'PASS: exact new fixture graph removed; all 18 table counts match';
    } catch (error) { receipt.cleanup = 'FAIL'; receipt.cleanupFailure = String(error); process.exitCode = 1; }
    await connection.close();
    receipt.finishedAt = new Date().toISOString();
    await fs.writeFile(path.join(output, 'receipt.json'), JSON.stringify(receipt, null, 2));
    console.log(JSON.stringify(receipt, null, 2));
  }
})().catch(error => { console.error(String(error)); process.exitCode = 1; });
