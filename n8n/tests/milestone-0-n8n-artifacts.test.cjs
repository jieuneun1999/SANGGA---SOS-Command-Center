'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repositoryRoot = path.resolve(__dirname, '..', '..');
const composePath = path.join(repositoryRoot, 'docker', 'n8n.compose.yml');
const workflowPath = path.join(
  repositoryRoot,
  'n8n',
  'workflows',
  'verify-resqcity-oracle.json',
);
const frozenDocumentPath = path.join(
  repositoryRoot,
  'ResQCity_Project_Concept_Frozen_Implementation.md',
);

const pinnedImage =
  'docker.n8n.io/n8nio/n8n:2.36.9@sha256:a9e2e3c8006ed453238266669ea1274be7136f515abe290a2f75a0ab9044c93d';
const frozenDocumentSha256 =
  '889441469B917CD557E7F3FD5E4AEDFFA123D6061881C67778A45B397F08F476';
const fixedProbeUrl =
  'http://host.docker.internal:3000/oracle/feasibility/read-write';
const workflowId = '7e3b9f85-2f94-4ca3-8a34-4a9f5d7c2e61';

function assertTextMatch(text, pattern, message) {
  assert.match(text, pattern, message);
}

function assertNoForbiddenWorkflowContent(value, location = 'workflow') {
  const forbiddenKeys = new Set([
    'credentials',
    'credential',
    'token',
    'password',
    'secret',
    'apiKey',
    'authorization',
    'query',
    'queryParameters',
    'body',
    'bodyParameters',
    'rawBody',
    'sql',
    'statement',
    'code',
    'jsCode',
  ]);

  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      assertNoForbiddenWorkflowContent(entry, `${location}[${index}]`),
    );
    return;
  }

  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, entry]) => {
      assert.equal(
        forbiddenKeys.has(key),
        false,
        `${location}.${key} is prohibited in the credential-free fixed probe`,
      );
      assertNoForbiddenWorkflowContent(entry, `${location}.${key}`);
    });
    return;
  }

  if (typeof value === 'string') {
    assert.equal(
      /\$env|\$vars|process\.env|\{\{\s*\$/.test(value),
      false,
      `${location} must not contain environment expressions`,
    );
    assert.equal(
      /\b(?:SELECT|INSERT|UPDATE|DELETE|MERGE|DROP|ALTER|CREATE)\b/i.test(
        value,
      ),
      false,
      `${location} must not contain arbitrary SQL text`,
    );
  }
}

test('Milestone 0 n8n repository artifacts satisfy the fixed local probe contract', () => {
  assert.equal(fs.existsSync(composePath), true, `missing ${composePath}`);
  assert.equal(fs.existsSync(workflowPath), true, `missing ${workflowPath}`);
  assert.equal(
    fs.existsSync(frozenDocumentPath),
    true,
    `missing ${frozenDocumentPath}`,
  );

  const compose = fs.readFileSync(composePath, 'utf8');
  const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

  assertTextMatch(compose, /^services:\s*$/m, 'Compose must declare services');
  assertTextMatch(
    compose,
    /^  n8n:\s*$/m,
    'Compose must contain the single n8n service',
  );
  const servicesBlockMatch = compose.match(
    /^services:\r?\n([\s\S]*?)(?=^[A-Za-z0-9_-]+:[ \t]*$|$)/m,
  );
  assert.ok(servicesBlockMatch, 'Compose services block is required');
  const serviceNames = [
    ...servicesBlockMatch[1].matchAll(/^  ([A-Za-z0-9_-]+):[ \t]*$/gm),
  ].map((match) => match[1]);
  assert.deepEqual(serviceNames, ['n8n']);
  assertTextMatch(
    compose,
    new RegExp(`^    image:[ \\t]*${pinnedImage.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}[ \\t]*$`, 'm'),
    'Compose must pin the verified n8n image and digest',
  );
  assertTextMatch(compose, /^    container_name:[ \t]*resqcity-n8n[ \t]*$/m);
  assertTextMatch(compose, /^      - ["']?127\.0\.0\.1:15679:5678["']?[ \t]*$/m);
  assertTextMatch(compose, /^    restart:[ \t]*unless-stopped[ \t]*$/m);
  assertTextMatch(
    compose,
    /^      - ["']?resqcity-n8n-data:\/home\/node\/\.n8n["']?[ \t]*$/m,
  );
  assertTextMatch(
    compose,
    /^      - ["']?\.\.\/n8n\/workflows:\/workflows:ro["']?[ \t]*$/m,
  );
  assertTextMatch(compose, /^      - ["']?resqcity-dev["']?[ \t]*$/m);
  assertTextMatch(compose, /^      - ["']?host\.docker\.internal:host-gateway["']?[ \t]*$/m);
  assertTextMatch(
    compose,
    /^  resqcity-n8n-data:\s*\r?\n    name:[ \t]*resqcity-n8n-data[ \t]*$/m,
  );
  assertTextMatch(
    compose,
    /^  resqcity-dev:\s*\r?\n    external:[ \t]*true[ \t]*$/m,
  );
  assertTextMatch(compose, /^\s+cpus:[ \t]*["']?1(?:\.0)?["']?[ \t]*$/m);
  assertTextMatch(compose, /^\s+memory:[ \t]*["']?1[Gg][Bb]?["']?[ \t]*$/m);
  assertTextMatch(compose, /^\s+- CMD[ \t]*$/m);
  assertTextMatch(compose, /^\s+- node[ \t]*$/m);
  assertTextMatch(compose, /127\.0\.0\.1:5678\/healthz/);

  const expectedEnvironment = {
    GENERIC_TIMEZONE: 'Asia/Manila',
    TZ: 'Asia/Manila',
    N8N_PROTOCOL: 'http',
    N8N_PORT: '5678',
    N8N_EDITOR_BASE_URL: 'http://127.0.0.1:15679/',
    WEBHOOK_URL: 'http://127.0.0.1:15679/',
    N8N_SECURE_COOKIE: 'false',
    N8N_DIAGNOSTICS_ENABLED: 'false',
    N8N_PERSONALIZATION_ENABLED: 'false',
    N8N_TEMPLATES_ENABLED: 'false',
    N8N_BLOCK_ENV_ACCESS_IN_NODE: 'true',
    N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS: 'true',
  };
  Object.entries(expectedEnvironment).forEach(([key, value]) => {
    const escapedValue = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assertTextMatch(
      compose,
      new RegExp(`^      ${key}:[ \\t]*["']?${escapedValue}["']?[ \\t]*$`, 'm'),
      `Compose must set ${key}`,
    );
  });
  assert.equal(/N8N_ENCRYPTION_KEY|OWNER_PASSWORD|API_KEY|ORACLE_PASSWORD/i.test(compose), false);

  assert.equal(workflow.name, 'Verify ResQCity Oracle via NestJS');
  assert.equal(workflow.id, workflowId, 'workflow must have a stable importable id');
  assert.equal(workflow.active, false, 'workflow must remain inactive');
  assert.equal(Array.isArray(workflow.nodes), true);
  assert.equal(workflow.nodes.length, 2, 'workflow must contain only trigger and HTTP nodes');

  const manualTrigger = workflow.nodes.find(
    (node) => node.type === 'n8n-nodes-base.manualTrigger',
  );
  const httpRequest = workflow.nodes.find(
    (node) => node.type === 'n8n-nodes-base.httpRequest',
  );
  assert.ok(manualTrigger, 'manual trigger node is required');
  assert.ok(httpRequest, 'HTTP Request node is required');
  assert.equal(manualTrigger.name, 'Run Milestone 0 verification');
  assert.equal(httpRequest.name, 'Call NestJS Oracle probe');
  assert.equal(manualTrigger.typeVersion, 1);
  assert.equal(httpRequest.typeVersion, 4.2);
  assert.deepEqual(manualTrigger.parameters, {});

  assert.equal(httpRequest.parameters.method, 'POST');
  assert.equal(httpRequest.parameters.url, fixedProbeUrl);
  assert.equal(httpRequest.parameters.authentication, 'none');
  assert.equal(httpRequest.parameters.sendQuery, false);
  assert.equal(httpRequest.parameters.sendHeaders, false);
  assert.equal(httpRequest.parameters.sendBody, false);
  assert.equal(httpRequest.parameters.options.timeout, 30000);
  assert.equal(
    httpRequest.parameters.options.response.response.responseFormat,
    'autodetect',
  );
  assert.equal(httpRequest.retryOnFail, true);
  assert.equal(httpRequest.maxTries, 3);
  assert.equal(httpRequest.waitBetweenTries, 5000);

  assert.deepEqual(workflow.connections, {
    [manualTrigger.name]: {
      main: [
        [
          {
            node: httpRequest.name,
            type: 'main',
            index: 0,
          },
        ],
      ],
    },
  });
  assert.equal(
    workflow.nodes.some((node) => /webhook|code|set|sql/i.test(node.type)),
    false,
    'workflow must not contain Webhook, Code, Set/Edit Fields, or SQL nodes',
  );
  assert.equal(
    /controlled feasibility proof.*n8n.*NestJS.*Oracle.*not a production workflow/i.test(
      workflow.description || '',
    ),
    true,
    'workflow description must explain the controlled, non-production purpose',
  );
  assertNoForbiddenWorkflowContent(workflow);

  const frozenHash = crypto
    .createHash('sha256')
    .update(fs.readFileSync(frozenDocumentPath))
    .digest('hex')
    .toUpperCase();
  assert.equal(frozenHash, frozenDocumentSha256, 'frozen document hash must remain unchanged');
});
