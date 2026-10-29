// Isolated browser fixture: no development server, real API or database writes.
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const { chromium, expect } = require('../../../apps/command-center/node_modules/@playwright/test');

const root = path.resolve(__dirname, '../../..');
const phase = process.argv[2] || 'initial';
assert.match(phase, /^[a-z0-9-]+$/);
const web = path.join(root, `tmp/m6-m8-functional-e2e/${phase === 'final' ? 'web-final' : 'web'}`);
const output = path.join(root, `tmp/m6-m8-functional-e2e/browser-fixture-${phase}`);
const origin = 'http://localhost:8082';
const queueKey = 'resqcity.sos.queue.v1';
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.css': 'text/css', '.ico': 'image/x-icon' };
const receipt = {
  method: 'Actual Expo export in isolated Edge; all HTTP intercepted in memory',
  backend: 'MOCK FIXTURE ONLY; zero Oracle writes',
  sourceBaseline: 'e21701b301ab06bf83ad49fec5e34fc6459fa738 plus current local corrections',
  scenarios: [], blockedUnexpectedRequests: [], pageErrors: [],
};

(async () => {
  await fs.mkdir(output, { recursive: true });
  const html = await fs.readFile(path.join(web, 'index.html'), 'utf8');
  const bundlePath = html.match(/<script src="([^"]+)"/)?.[1];
  assert.ok(bundlePath, 'Export must reference its actual compiled bundle');
  receipt.bundleSha256 = createHash('sha256').update(await fs.readFile(path.join(web, bundlePath))).digest('hex');
  const browser = await chromium.launch({ headless: true,
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  const context = await browser.newContext({ viewport: { width: 411, height: 891 },
    reducedMotion: 'reduce', serviceWorkers: 'block' });
  let online = false;
  let reportStatus = 'RECEIVED';
  let persistedPayload;
  const attempts = [];
  const cors = { 'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.port === '3000' && ['localhost', '127.0.0.1'].includes(url.hostname)) {
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (url.pathname === '/api/sos' && request.method() === 'POST') {
        const payload = request.postDataJSON();
        const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), queueKey);
        assert.ok(stored.some((row) => row.clientReportId === payload.clientReportId), 'Save must precede HTTP');
        attempts.push(payload.clientReportId);
        if (!online) return route.abort('connectionfailed');
        persistedPayload = payload;
        return route.fulfill({ headers: cors, contentType: 'application/json',
          body: JSON.stringify({ sosReportId: 99001, sosReference: 'SYN-WEB-99001', status: reportStatus }) });
      }
      if (url.pathname === '/api/operations/snapshot' && request.method() === 'GET') {
        return route.fulfill({ headers: cors, contentType: 'application/json', body: JSON.stringify({
          sosInbox: persistedPayload ? [{ ...persistedPayload, id: 99001,
            reference: 'SYN-WEB-99001', status: reportStatus,
            receivedAt: persistedPayload.reportedAt }] : [],
          responders: [], evacuationCenters: [], hospitals: [],
        }) });
      }
    }
    if (url.origin === origin && request.method() === 'HEAD') {
      return route.fulfill({ status: 200 });
    }
    if (url.origin === origin && request.method() === 'GET') {
      const file = path.resolve(web, `.${decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)}`);
      if (!file.startsWith(web + path.sep)) return route.abort();
      try {
        return route.fulfill({ body: await fs.readFile(file), contentType: mime[path.extname(file)] || 'application/octet-stream' });
      } catch { return route.fulfill({ status: 404, body: 'Fixture asset unavailable' }); }
    }
    receipt.blockedUnexpectedRequests.push({ origin: url.origin, pathname: url.pathname, method: request.method() });
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(25_000);
  page.on('pageerror', (error) => receipt.pageErrors.push(error.message));
  const capture = async (name) => {
    await page.screenshot({ path: path.join(output, `${name}.png`) });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  };
  try {
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'SOS. Start an emergency report' })).toBeVisible();
    await capture('m01-home-fixture');
    await page.getByRole('button', { name: 'SOS. Start an emergency report' }).click();
    await expect(page.getByRole('button', { name: /^Other Emergency\./ })).toBeVisible();
    await capture('m02-categories-fixture');
    await page.getByRole('button', { name: /^Other Emergency\./ }).click();
    await expect(page.getByRole('button', { name: 'Increase people count' })).toBeVisible();
    await page.getByRole('button', { name: 'Increase people count' }).click();
    await page.getByRole('textbox').fill('LOCAL TEST SYNTHETIC. Isolated browser fixture. No Oracle write.');
    await capture('m03-details-fixture');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByText('LOCAL TEST SYNTHETIC. Isolated browser fixture. No Oracle write.', { exact: true })).toBeVisible();
    await capture('m04-review-fixture');
    await page.getByRole('button', { name: 'Send SOS', exact: true }).click();
    const records = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), queueKey);
    await expect.poll(async () => (await records())[0]?.status).toBe('PENDING');
    const original = (await records())[0].clientReportId;
    await capture('m05-outage-fixture');
    receipt.scenarios.push('M01–M05: real UI, category/details/review, browser storage before mocked HTTP, outage PENDING');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect.poll(async () => (await records()).length).toBe(1);
    assert.equal((await records())[0].clientReportId, original);
    assert.equal((await records())[0].status, 'PENDING');
    receipt.scenarios.push('Browser reload preserves exactly one pending report and its original client identity');
    online = true;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect.poll(async () => (await records())[0]?.status, { timeout: 30_000 }).toBe('SENT');
    await page.getByRole('button', { name: 'Reports', exact: true }).click();
    await expect(page.getByText('SYN-WEB-99001', { exact: true })).toBeVisible();
    await capture('m06-sent-fixture');
    await page.getByRole('button', { name: /^Other Emergency, status:/ }).click();
    await expect(page.getByText('AWAITING', { exact: true })).toHaveCount(4);
    reportStatus = 'VERIFIED';
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Operations verified your SOS report.', { exact: true })).toBeAttached();
    await page.getByRole('button', { name: 'Reports', exact: true }).click();
    await page.getByRole('button', { name: /^Other Emergency, status:/ }).click();
    await expect(page.getByText('VERIFIED', { exact: true }).first()).toBeVisible();
    await capture('m07-verified-fixture');
    await page.setViewportSize({ width: 360, height: 740 });
    await capture('m07-compact-fixture');
    assert.deepEqual([...new Set(attempts)], [original]);
    assert.equal((await records()).length, 1);
    assert.equal((await records())[0].payload.peopleCount, 2);
    receipt.scenarios.push('Mocked recovery: SENT with one original identity; Saved Reports and matching VERIFIED readback; four future stages remain AWAITING');
    await page.evaluate((key) => {
      const entries = JSON.parse(localStorage.getItem(key) || '[]');
      const second = { ...entries[0], clientReportId: 'SYN-WEB-unconfirmed-second',
        serverId: 99002, serverReference: 'SYN-WEB-99002',
        createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
        payload: { ...entries[0].payload, clientReportId: 'SYN-WEB-unconfirmed-second', emergencyType: 'MEDICAL' } };
      localStorage.setItem(key, JSON.stringify([...entries, second]));
    }, queueKey);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Reports', exact: true }).click();
    await page.getByRole('button', { name: /^Medical Emergency, status:/ }).click();
    await expect(page.getByText('SUBMITTED', { exact: true })).toBeVisible();
    await expect(page.getByText('VERIFIED', { exact: true })).toHaveCount(0);
    await expect(page.getByText('AWAITING', { exact: true })).toHaveCount(4);
    await capture('m07-different-report-unconfirmed-fixture');
    receipt.scenarios.push('A separate seeded browser fixture never inherits another report’s VERIFIED observation');
    assert.deepEqual(receipt.pageErrors, []);
    assert.deepEqual(receipt.blockedUnexpectedRequests, []);
    receipt.result = 'PASS';
  } catch (error) {
    receipt.result = 'FAIL'; receipt.failure = String(error);
    await fs.writeFile(path.join(output, 'failure-body.txt'), await page.locator('body').innerText());
    await capture('failure');
    process.exitCode = 1;
  } finally {
    await fs.writeFile(path.join(output, 'receipt.json'), JSON.stringify(receipt, null, 2));
    await browser.close();
    console.log(JSON.stringify(receipt, null, 2));
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
