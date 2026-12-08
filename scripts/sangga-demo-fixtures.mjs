#!/usr/bin/env node
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const modePrepare = args.has('--prepare');
const modeCleanup = args.has('--cleanup');
const offlineFallback = args.has('--offline-fallback');
const showHelp = args.has('--help') || args.has('-h');

if (showHelp || (!modePrepare && !modeCleanup)) {
  console.log(
    JSON.stringify(
      {
        usage:
          'node scripts/sangga-demo-fixtures.mjs [--prepare | --cleanup] [--offline-fallback]',
        env: {
          API_BASE_URL: 'Optional (default http://127.0.0.1:4400)',
          DEMO_STAFF_USERNAME: 'Optional staff username for intelligence/admin prep',
          DEMO_STAFF_PASSWORD: 'Optional staff password (never printed)',
          DEMO_TRACKING_PROOF: 'Optional client tracking proof (>=16 chars, never printed)',
          ORACLE_USER: 'Required for --cleanup DB deletion',
          ORACLE_PASSWORD: 'Required for --cleanup DB deletion (never printed)',
          ORACLE_CONNECT_STRING: 'Required for --cleanup DB deletion',
        },
      },
      null,
      2,
    ),
  );
  process.exit(showHelp ? 0 : 1);
}

if (modePrepare && modeCleanup) {
  console.error(
    JSON.stringify({
      error: 'Pass either --prepare or --cleanup, not both.',
    }),
  );
  process.exit(1);
}

const API_BASE_URL = (
  process.env.API_BASE_URL?.trim() || 'http://127.0.0.1:4400'
).replace(/\/+$/, '');

const SYNTHETIC_REPORTS = [
  {
    clientReportId: 'SYN-DEMO-FLOOD-001',
    emergencyType: 'FLOOD',
    peopleCount: 4,
    reportedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    latitude: 14.6584,
    longitude: 121.0315,
    gpsAccuracyMeters: 14,
    description:
      'SYN-DEMO-FLOOD-001: Knee-deep floodwater rising near Bagong Pag-asa creek; ground-floor residents requesting evacuation check.',
  },
  {
    clientReportId: 'SYN-DEMO-TRAPPED-002',
    emergencyType: 'TRAPPED',
    peopleCount: 2,
    reportedAt: new Date(Date.now() - 3 * 60_000).toISOString(),
    latitude: 14.6845,
    longitude: 121.0952,
    gpsAccuracyMeters: 11,
    description:
      'SYN-DEMO-TRAPPED-002: Blocked stairwell after minor wall collapse near Batasan Hills barangay road; 2 people sheltered inside.',
  },
];

function deriveDemoProof(clientReportId) {
  const configured = process.env.DEMO_TRACKING_PROOF?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  const salt = process.env.DEMO_FIXTURE_SALT?.trim() || randomUUID();
  return createHash('sha256')
    .update(`syn-demo-proof:${clientReportId}:${salt}`, 'utf8')
    .digest('hex')
    .slice(0, 32);
}

function buildOfflineSummary(mode, reason) {
  return {
    mode,
    offlineFallback: true,
    reason,
    syntheticPrefix: 'SYN-DEMO-*',
    scenarios: SYNTHETIC_REPORTS.map((r) => ({
      clientReportId: r.clientReportId,
      emergencyType: r.emergencyType,
      peopleCount: r.peopleCount,
      latitude: r.latitude,
      longitude: r.longitude,
      expectedLifecycleStages: [
        'RECEIVED',
        'VERIFIED',
        'DISPATCHED',
        'EN_ROUTE',
        'ON_SCENE',
        'RESOLVED',
      ],
    })),
    notes: [
      'Offline fallback summary emitted; no Oracle or API state was modified.',
      'Start services via pwsh -File scripts/start-sangga-demo.ps1 -StartServices before live --prepare.',
    ],
  };
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return { status: response.status, ok: response.ok, body };
  } finally {
    clearTimeout(timeout);
  }
}

async function runPrepare() {
  let health;
  try {
    health = await fetchJson(`${API_BASE_URL}/health`);
  } catch (error) {
    if (offlineFallback) {
      console.log(
        JSON.stringify(
          buildOfflineSummary(
            'prepare',
            error instanceof Error ? error.message : 'API unreachable',
          ),
          null,
          2,
        ),
      );
      return;
    }
    console.error(
      JSON.stringify({
        error: `API unreachable at ${API_BASE_URL}/health`,
        hint: 'Re-run with --offline-fallback or start API first.',
      }),
    );
    process.exit(1);
  }

  if (!health.ok) {
    if (offlineFallback) {
      console.log(
        JSON.stringify(
          buildOfflineSummary('prepare', `API /health returned ${health.status}`),
          null,
          2,
        ),
      );
      return;
    }
    console.error(
      JSON.stringify({
        error: `API /health returned HTTP ${health.status}`,
      }),
    );
    process.exit(1);
  }

  const preparedReports = [];
  for (const report of SYNTHETIC_REPORTS) {
    const trackingProof = deriveDemoProof(report.clientReportId);
    const created = await fetchJson(`${API_BASE_URL}/api/sos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...report, trackingProof }),
    });

    if (!created.ok || !created.body?.sosReportId) {
      console.error(
        JSON.stringify({
          error: `Failed to submit synthetic SOS ${report.clientReportId}`,
          status: created.status,
        }),
      );
      process.exit(1);
    }

    const sosReportId = created.body.sosReportId;
    const trackingToken = created.body.trackingToken;
    let currentStage = null;
    if (typeof trackingToken === 'string' && trackingToken.length > 0) {
      const statusRes = await fetchJson(
        `${API_BASE_URL}/api/sos/${sosReportId}/status`,
        {
          headers: { 'X-SOS-Tracking-Token': trackingToken },
        },
      );
      if (statusRes.ok) {
        currentStage = statusRes.body?.currentStage ?? null;
      }
    }

    preparedReports.push({
      clientReportId: report.clientReportId,
      sosReportId,
      sosReference: created.body.sosReference ?? null,
      status: created.body.status ?? null,
      currentStage,
      trackingTokenIssued: Boolean(trackingToken),
    });
  }

  let staffPrepared = false;
  const staffUsername =
    process.env.DEMO_STAFF_USERNAME?.trim() ||
    process.env.RESQCITY_DEMO_USERNAME?.trim() ||
    '';
  const staffPassword =
    process.env.DEMO_STAFF_PASSWORD ||
    process.env.RESQCITY_DEMO_PASSWORD ||
    '';

  if (staffUsername && staffPassword) {
    const login = await fetchJson(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: staffUsername, password: staffPassword }),
    });

    if (!login.ok || !login.body?.accessToken) {
      console.error(
        JSON.stringify({
          error: 'Staff demo login failed; verify runtime credentials.',
          status: login.status,
        }),
      );
      process.exit(1);
    }

    const accessToken = login.body.accessToken;
    staffPrepared = true;

    for (const item of preparedReports) {
      const intelRes = await fetchJson(
        `${API_BASE_URL}/api/intelligence/reports/${item.sosReportId}/run-once`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        },
      );
      item.intelligenceMode = intelRes.ok
        ? (intelRes.body?.executionMode ?? 'OK')
        : `HTTP_${intelRes.status}`;
      item.assessmentStatus = intelRes.ok
        ? (intelRes.body?.assessment?.assessmentStatus ?? null)
        : null;
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: 'prepare',
        apiBaseUrl: API_BASE_URL,
        staffPrepared,
        preparedReports,
      },
      null,
      2,
    ),
  );
}

async function executeIgnoringMissingTable(connection, sql, binds) {
  try {
    return await connection.execute(sql, binds);
  } catch (error) {
    const err = error ?? {};
    const msg = typeof err.message === 'string' ? err.message : '';
    if (err.errorNum === 942 || /ORA-00942/i.test(msg)) {
      return { rowsAffected: 0 };
    }
    throw error;
  }
}

async function runCleanup() {
  const user = process.env.ORACLE_USER?.trim() || '';
  const password = process.env.ORACLE_PASSWORD ?? '';
  const connectString = process.env.ORACLE_CONNECT_STRING?.trim() || '';

  if (!user || process.env.ORACLE_PASSWORD === undefined || !connectString) {
    if (offlineFallback) {
      console.log(
        JSON.stringify(
          buildOfflineSummary(
            'cleanup',
            'Oracle runtime credentials are unset; skipped DB cleanup.',
          ),
          null,
          2,
        ),
      );
      return;
    }
    console.error(
      JSON.stringify({
        error:
          'ORACLE_USER, ORACLE_PASSWORD, and ORACLE_CONNECT_STRING are required for --cleanup.',
        hint: 'Pass --offline-fallback to emit a dry summary when Oracle is offline.',
      }),
    );
    process.exit(1);
  }

  const req = createRequire(resolve(repoRoot, 'apps/api/package.json'));
  const oracledb = req('oracledb');

  let connection;
  try {
    connection = await oracledb.getConnection({ user, password, connectString });
    const sosRes = await connection.execute(
      `SELECT SOS_REPORT_ID AS "id"
         FROM RESQCITY_APP.SOS_REPORTS
        WHERE CLIENT_REPORT_ID LIKE 'SYN-DEMO-%'
           OR SOS_REFERENCE LIKE 'SYN-DEMO-%'`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );
    const sosIds = (sosRes.rows ?? []).map((r) => Number(r.id)).filter(Number.isFinite);

    const incRes = await connection.execute(
      `SELECT INCIDENT_ID AS "id"
         FROM RESQCITY_APP.INCIDENTS
        WHERE INCIDENT_REFERENCE LIKE 'SYN-DEMO-%'`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );
    const incIds = (incRes.rows ?? []).map((r) => Number(r.id)).filter(Number.isFinite);

    let deletedReports = 0;
    for (const sosReportId of sosIds) {
      await executeIgnoringMissingTable(
        connection,
        `DELETE FROM RESQCITY_APP.INTELLIGENCE_ASSESSMENTS WHERE SOS_REPORT_ID = :sosReportId`,
        { sosReportId },
      );
      await executeIgnoringMissingTable(
        connection,
        `DELETE FROM RESQCITY_APP.INTELLIGENCE_WORK_ITEMS WHERE SOS_REPORT_ID = :sosReportId`,
        { sosReportId },
      );
      await executeIgnoringMissingTable(
        connection,
        `DELETE FROM RESQCITY_APP.SOS_REPORT_TRACKING WHERE SOS_REPORT_ID = :sosReportId`,
        { sosReportId },
      );
      await connection.execute(
        `DELETE FROM RESQCITY_APP.INCIDENT_REPORT_LINKS WHERE SOS_REPORT_ID = :sosReportId`,
        { sosReportId },
      );
      await connection.execute(
        `DELETE FROM RESQCITY_APP.AUDIT_LOG WHERE ENTITY_TYPE = 'SOS_REPORT' AND ENTITY_ID = :sosReportId`,
        { sosReportId },
      );
      const del = await connection.execute(
        `DELETE FROM RESQCITY_APP.SOS_REPORTS WHERE SOS_REPORT_ID = :sosReportId`,
        { sosReportId },
      );
      deletedReports += del.rowsAffected ?? 0;
    }

    for (const incidentId of incIds) {
      await connection.execute(
        `DELETE FROM RESQCITY_APP.DISPATCH_RESOURCE_ALLOCATIONS
          WHERE DISPATCH_ID IN (SELECT DISPATCH_ID FROM RESQCITY_APP.DISPATCHES WHERE INCIDENT_ID = :incidentId)`,
        { incidentId },
      );
      await connection.execute(
        `DELETE FROM RESQCITY_APP.DISPATCHES WHERE INCIDENT_ID = :incidentId`,
        { incidentId },
      );
      await connection.execute(
        `DELETE FROM RESQCITY_APP.INCIDENT_STATUS_HISTORY WHERE INCIDENT_ID = :incidentId`,
        { incidentId },
      );
      await connection.execute(
        `DELETE FROM RESQCITY_APP.INCIDENT_REPORT_LINKS WHERE INCIDENT_ID = :incidentId`,
        { incidentId },
      );
      await connection.execute(
        `DELETE FROM RESQCITY_APP.AUDIT_LOG WHERE ENTITY_TYPE = 'INCIDENT' AND ENTITY_ID = :incidentId`,
        { incidentId },
      );
      await connection.execute(
        `DELETE FROM RESQCITY_APP.INCIDENTS WHERE INCIDENT_ID = :incidentId`,
        { incidentId },
      );
    }

    await connection.execute(
      `DELETE FROM RESQCITY_APP.VEHICLES WHERE VEHICLE_CODE LIKE 'SYN-DEMO-%'`,
    );
    await connection.execute(
      `DELETE FROM RESQCITY_APP.RESPONDER_TEAMS WHERE TEAM_CODE LIKE 'SYN-DEMO-%'`,
    );
    await connection.execute(
      `DELETE FROM RESQCITY_APP.RESOURCES WHERE RESOURCE_CODE LIKE 'SYN-DEMO-%'`,
    );

    await connection.commit();
    console.log(
      JSON.stringify(
        {
          mode: 'cleanup',
          syntheticReportsMatched: sosIds.length,
          deletedReports,
          syntheticIncidentsCleaned: incIds.length,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch {
        // Ignore rollback error on cleanup failure.
      }
    }
    if (offlineFallback) {
      console.log(
        JSON.stringify(
          buildOfflineSummary(
            'cleanup',
            error?.code ? `Oracle ${error.code}` : 'Oracle unavailable',
          ),
          null,
          2,
        ),
      );
      return;
    }
    console.error(
      JSON.stringify({
        error: 'Failed to clean up synthetic demo fixtures.',
        code: error?.code ?? error?.errorNum ?? 'UNKNOWN',
      }),
    );
    process.exit(1);
  } finally {
    if (connection) {
      await connection.close();
    }
  }
}

if (modePrepare) {
  await runPrepare();
} else if (modeCleanup) {
  await runCleanup();
}
