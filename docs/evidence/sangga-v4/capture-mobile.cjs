// Drives the actual Expo web export through the citizen flow and saves screenshots.
// All API responses are synthetic SIM- fixtures answered inside the browser; no server,
// Oracle or emergency service is contacted. Browser localStorage is not native SQLite.
// Usage: node capture-mobile.cjs <exportDir> <outputDir> [label]
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '../../..');
const { chromium } = createRequire(path.join(root, 'apps/command-center/package.json'))('@playwright/test');
const [exportDir, outputDir, label = 'capture'] = process.argv.slice(2).map((v, i) => (i < 2 ? path.resolve(v) : v));
const queueKey = 'resqcity.sos.queue.v1';
const welcomeKey = 'sangga.citizen.welcome.v1';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.ico': 'image/x-icon' };

function serve() {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(exportDir, urlPath);
    if (!file.startsWith(exportDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(exportDir, 'index.html');
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const minutesAgo = (m) => new Date(Date.now() - m * 60_000).toISOString();
function rec(id, status, type, minutes, extra = {}) {
  return {
    clientReportId: id, status, retryCount: extra.retryCount ?? 0, createdAt: minutesAgo(minutes), updatedAt: minutesAgo(minutes - 1),
    payload: { clientReportId: id, emergencyType: type, peopleCount: extra.people ?? 1, latitude: 14.6507, longitude: 121.0494,
      reportedAt: minutesAgo(minutes), ...(extra.description ? { description: extra.description } : {}) },
    ...(status === 'SENT' ? { serverId: extra.serverId, serverReference: extra.reference } : {}),
  };
}
const SENT_FIRE = rec('sim-fire-1', 'SENT', 'FIRE', 9, { serverId: 685, reference: 'SOS-SIM-5EEF9F0AC1E9F', people: 3, description: 'SIM fixture. Smoke from a ground-floor store.' });
const MIXED = [
  rec('sim-flood-1', 'ERROR', 'FLOOD', 80, { retryCount: 1 }),
  rec('sim-other-1', 'PENDING', 'OTHER', 30, { retryCount: 2 }),
  rec('sim-med-1', 'SENT', 'MEDICAL', 20, { serverId: 702, reference: 'SOS-SIM-8A41C2B27F10' }),
  SENT_FIRE,
];

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: 'chrome' });
  const shots = [];
  const errors = [];

  async function session({ width, height, seed = [], snapshotStatus = null, sos = 'ok', offline = false, firstLaunch = false }) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    await context.addInitScript(([key, value, flag, fresh]) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(key, value); if (!fresh) localStorage.setItem(flag, 'seen-before-capture'); sessionStorage.setItem('seeded', '1'); } } catch { /* about:blank has no storage */ } }, [queueKey, JSON.stringify(seed), welcomeKey, firstLaunch]);
    const state = { release: null, offline: false };
    await context.route('**/api/operations/snapshot', (route) => route.fulfill({ json: { sosInbox: snapshotStatus ? [{ id: '685', reference: SENT_FIRE.serverReference, status: snapshotStatus, receivedAt: minutesAgo(8), reportedAt: minutesAgo(9) }] : [], responders: [], evacuationCenters: [], hospitals: [] } }));
    await context.route('**/api/sos', async (route) => {
      if (state.offline) return route.abort('internetdisconnected');
      if (sos === 'hold') await new Promise((resolve) => { state.release = resolve; });
      if (sos === 'error') return route.fulfill({ status: 422, json: { message: 'SIM validation' } });
      return route.fulfill({ status: 201, json: { sosReportId: 731, sosReference: 'SOS-SIM-31D0C4A2F9E1' } });
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${width}x${height}: ${e.message}`));
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.evaluate(() => Promise.all([...document.fonts].map((face) => face.load().catch(() => null))));
    await page.waitForTimeout(900);
    if (offline) {
      state.offline = true;
      await context.setOffline(true);
      await page.waitForTimeout(600);
    }
    return { page, context, state };
  }
  async function shot(page, name, width, height) {
    await page.waitForTimeout(450);
    const file = path.join(outputDir, `${name}-${width}x${height}.png`);
    await page.screenshot({ path: file });
    shots.push(path.relative(root, file).replaceAll('\\', '/'));
  }
  const tap = (page, name) => page.getByRole('button', { name, exact: false }).first().click();

  const checks = [];
  for (const [width, height] of [[393, 852], [360, 740], [411, 891]]) {
    const full = width === 393;
    let s = await session({ width, height, firstLaunch: true });
    await s.page.getByRole('button', { name: 'Continue to SOS' }).waitFor();
    await shot(s.page, 'welcome-first-launch', width, height);
    await s.page.getByRole('button', { name: 'Continue to SOS' }).click();
    await s.page.getByRole('button', { name: /SOS. Start an emergency report/ }).waitFor();
    const flagWritten = await s.page.evaluate((k) => localStorage.getItem(k) !== null, welcomeKey);
    await s.page.reload({ waitUntil: 'networkidle' });
    await s.page.waitForTimeout(900);
    const welcomeAfterReload = await s.page.getByRole('button', { name: 'Continue to SOS' }).count();
    const sosAfterReload = await s.page.getByRole('button', { name: /SOS. Start an emergency report/ }).count();
    checks.push({ width, flagWritten, welcomeAfterReload, sosAfterReload, pass: flagWritten && welcomeAfterReload === 0 && sosAfterReload === 1 });
    await s.context.close();
    s = await session({ width, height });
    await shot(s.page, 'm01-sos-home', width, height);
    await tap(s.page, 'SOS');
    await shot(s.page, 'm02-category', width, height);
    await tap(s.page, 'Medical Emergency');
    await s.page.getByRole('button', { name: 'Increase people count' }).click();
    await s.page.locator('textarea').fill('SIM fixture. Elderly man collapsed outside the pharmacy. Breathing, not responsive.');
    await shot(s.page, 'm03-location-details', width, height);
    await s.page.getByRole('button', { name: /^Continue/ }).click();
    await shot(s.page, 'm04-review', width, height);
    await s.context.close();
    if (full) {
      s = await session({ width, height, sos: 'hold' });
      await tap(s.page, 'SOS'); await tap(s.page, 'Fire & Smoke');
      await s.page.getByRole('button', { name: /^Continue/ }).click();
      await s.page.getByRole('button', { name: 'Send SOS' }).click();
      await shot(s.page, 'm05-saving', width, height);
      s.state.release?.();
      await s.page.waitForTimeout(800);
      await shot(s.page, 'm05-sent', width, height);
      await s.context.close();

      s = await session({ width, height, offline: true });
      await shot(s.page, 'm01-offline', width, height);
      await tap(s.page, 'SOS'); await tap(s.page, 'Traffic Accident');
      await s.page.getByRole('button', { name: /^Continue/ }).click();
      await shot(s.page, 'm04-review-offline', width, height);
      await s.page.getByRole('button', { name: 'Send SOS' }).click();
      await shot(s.page, 'm05-offline-queued', width, height);
      await s.context.close();

      s = await session({ width, height, seed: [rec('sim-err-1', 'ERROR', 'MEDICAL', 3, { retryCount: 2 })] });
      await tap(s.page, 'Progress');
      await shot(s.page, 'm05-retry-error', width, height);
      await s.context.close();

      s = await session({ width, height, seed: [rec('sim-pend-1', 'PENDING', 'MEDICAL', 3, { retryCount: 1 })], sos: 'hold' });
      await tap(s.page, 'Progress');
      await shot(s.page, 'm05-retry-available', width, height);
      await s.page.getByRole('button', { name: 'Retry now' }).click();
      await shot(s.page, 'm05-sending-retry', width, height);
      s.state.release?.();
      await s.context.close();

      s = await session({ width, height });
      await tap(s.page, 'Reports');
      await shot(s.page, 'm06-empty', width, height);
      await s.context.close();
    }
    s = await session({ width, height, seed: MIXED, sos: 'hold' });
    await tap(s.page, 'Reports');
    await shot(s.page, 'm06-saved-reports', width, height);
    await s.context.close();
    for (const status of full ? ['RECEIVED', 'VERIFIED'] : ['VERIFIED']) {
      s = await session({ width, height, seed: [SENT_FIRE], snapshotStatus: status });
      await tap(s.page, 'Reports');
      await s.page.getByRole('button', { name: /Fire & Smoke/ }).first().click();
      await s.page.waitForTimeout(1200);
      await shot(s.page, `m07-status-${status.toLowerCase()}`, width, height);
      await s.context.close();
    }
  }
  await browser.close();
  server.close();
  const receipt = { label, exportDir: path.relative(root, exportDir), capturedAt: new Date().toISOString(), method: 'Actual Expo web export in installed Chrome (Playwright channel chrome), reduced motion, deviceScaleFactor 2; synthetic SIM- API fixtures via request interception; seeded browser localStorage queue', limits: 'Web rendering only. Not native Android/iOS, not native SQLite, no software keyboard.', pageErrors: errors, welcomeChecks: checks, shots };
  fs.writeFileSync(path.join(outputDir, 'receipt.json'), JSON.stringify(receipt, null, 2));
  console.log(`${shots.length} screenshots, ${errors.length} page errors, welcome checks ${JSON.stringify(checks)} -> ${outputDir}`);
}
main().catch((error) => { console.error(error); process.exit(1); });
