'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repositoryRoot = path.resolve(__dirname, '..', '..');
const assessmentWorkflowPath = path.join(
  repositoryRoot,
  'n8n',
  'workflows',
  'sangga-emergency-assessment.json',
);
const ingestWorkflowPath = path.join(
  repositoryRoot,
  'n8n',
  'workflows',
  'sangga-ingest-knowledge-nvidia.json',
);
const corpusPath = path.join(
  repositoryRoot,
  'database',
  'knowledge',
  'sangga-qc-corpus.json',
);

function assertNoEmbeddedSecretsOrEnvAccess(value, location = 'workflow') {
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      assertNoEmbeddedSecretsOrEnvAccess(entry, `${location}[${index}]`),
    );
    return;
  }

  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      assertNoEmbeddedSecretsOrEnvAccess(entry, `${location}.${key}`);
    }
    return;
  }

  if (typeof value === 'string') {
    assert.equal(
      /\$env|\$vars|process\.env/i.test(value),
      false,
      `${location} must not reference environment variables or $vars`,
    );
    assert.equal(
      /nvapi-[A-Za-z0-9_-]+|AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{16,}/i.test(
        value,
      ),
      false,
      `${location} must not hardcode API keys or tokens`,
    );
    assert.equal(
      /Bearer\s+[A-Za-z0-9._-]{16,}/i.test(value),
      false,
      `${location} must not hardcode Bearer tokens`,
    );
  }
}

function assertValidWorkflowGraph(workflow) {
  assert.equal(workflow.active, false, `${workflow.name} must remain inactive by default`);
  assert.equal(workflow.settings?.executionOrder, 'v1');
  assert.ok(Array.isArray(workflow.nodes) && workflow.nodes.length > 0);
  assert.ok(workflow.connections && typeof workflow.connections === 'object');

  const nodeNames = new Set(workflow.nodes.map((node) => node.name));
  assert.equal(nodeNames.size, workflow.nodes.length, 'node names must be unique');

  for (const [sourceName, outputs] of Object.entries(workflow.connections)) {
    assert.equal(nodeNames.has(sourceName), true, `connection source ${sourceName} must exist`);
    for (const branch of outputs.main ?? []) {
      for (const edge of branch) {
        assert.equal(nodeNames.has(edge.node), true, `connection target ${edge.node} must exist`);
      }
    }
  }
}

test('SANGGA Emergency Assessment workflow satisfies n8n 2.36.9 contract, zero-secret hygiene, and error handling', () => {
  const workflow = JSON.parse(fs.readFileSync(assessmentWorkflowPath, 'utf8'));

  assert.equal(workflow.name, 'SANGGA — Emergency Assessment');
  assertValidWorkflowGraph(workflow);
  assertNoEmbeddedSecretsOrEnvAccess(workflow);

  const scheduleTrigger = workflow.nodes.find(
    (n) => n.type === 'n8n-nodes-base.scheduleTrigger',
  );
  const manualTrigger = workflow.nodes.find(
    (n) => n.type === 'n8n-nodes-base.manualTrigger',
  );
  assert.ok(scheduleTrigger, 'Schedule Trigger is required');
  assert.ok(manualTrigger, 'Manual Trigger is required');
  assert.equal(scheduleTrigger.typeVersion, 1.2);
  assert.equal(
    scheduleTrigger.parameters?.rule?.interval?.[0]?.secondsInterval,
    10,
  );

  const expectedIntegrationEndpoints = [
    '/api/integration/intelligence/claim',
    '/context',
    '/external-evidence',
    '/verify',
    '/rag',
    '/ai-assess',
    '/result',
    '/fail',
  ];
  const httpNodes = workflow.nodes.filter(
    (n) => n.type === 'n8n-nodes-base.httpRequest',
  );
  assert.equal(httpNodes.length, 9);

  for (const endpoint of expectedIntegrationEndpoints) {
    assert.equal(
      httpNodes.some((n) => String(n.parameters?.url ?? '').includes(endpoint)),
      true,
      `assessment workflow must invoke ${endpoint}`,
    );
  }

  for (const node of httpNodes) {
    assert.equal(node.typeVersion, 4.2);
    assert.equal(node.parameters?.authentication, 'genericCredentialType');
    assert.notEqual(
      node.parameters?.authentication,
      'none',
      `${node.name} must use an n8n credential`,
    );
  }

  const nemotronNode = workflow.nodes.find(
    (n) => n.name === 'NVIDIA Nemotron Embed Query',
  );
  assert.ok(nemotronNode, 'NVIDIA Nemotron Embed Query node is required');
  assert.equal(
    nemotronNode.parameters?.url,
    'https://integrate.api.nvidia.com/v1/embeddings',
  );
  assert.equal(nemotronNode.parameters?.genericAuthType, 'httpBearerAuth');
  assert.ok(nemotronNode.credentials?.httpBearerAuth?.id);
  assert.match(nemotronNode.parameters?.jsonBody ?? '', /nvidia\/nemotron-3\.5-embed-8b/);
  assert.match(nemotronNode.parameters?.jsonBody ?? '', /input_type:\s*'query'/);
  assert.match(nemotronNode.parameters?.jsonBody ?? '', /truncate:\s*'END'/);

  const ragNode = workflow.nodes.find(
    (n) => n.name === 'Search Oracle Vector RAG',
  );
  assert.ok(ragNode);
  assert.match(
    ragNode.parameters?.jsonBody ?? '',
    /data\[0\]\.embedding/,
    'RAG call must pass Nemotron data[0].embedding',
  );

  const fallibleNodes = [
    'Fetch Work Context',
    'Fetch External Evidence',
    'Run Deterministic Verification',
    'NVIDIA Nemotron Embed Query',
    'Search Oracle Vector RAG',
    'Run Gemini AI Assessment',
    'Persist Intelligence Assessment',
  ];
  for (const nodeName of fallibleNodes) {
    const node = workflow.nodes.find((n) => n.name === nodeName);
    assert.equal(
      node?.onError,
      'continueErrorOutput',
      `${nodeName} must set onError: continueErrorOutput`,
    );
    const errTargets = workflow.connections[nodeName]?.main?.[1] ?? [];
    assert.equal(
      errTargets.some((edge) => edge.node === 'Report Work Failure'),
      true,
      `${nodeName} error output must route to Report Work Failure`,
    );
  }
});

test('SANGGA Knowledge Ingestion workflow satisfies n8n 2.36.9 contract and passage embedding rules', () => {
  const workflow = JSON.parse(fs.readFileSync(ingestWorkflowPath, 'utf8'));

  assert.equal(workflow.name, 'SANGGA — Knowledge Ingestion (NVIDIA Nemotron)');
  assertValidWorkflowGraph(workflow);
  assertNoEmbeddedSecretsOrEnvAccess(workflow);

  const manualTrigger = workflow.nodes.find(
    (n) => n.type === 'n8n-nodes-base.manualTrigger',
  );
  const splitOut = workflow.nodes.find(
    (n) => n.type === 'n8n-nodes-base.splitOut',
  );
  const fetchCorpus = workflow.nodes.find(
    (n) => n.name === 'Fetch Curated SOP Corpus',
  );
  const nemotronPassage = workflow.nodes.find(
    (n) => n.name === 'NVIDIA Nemotron Embed Passage',
  );
  const upsertOracle = workflow.nodes.find(
    (n) => n.name === 'Upsert Chunk Vector to Oracle',
  );

  assert.ok(manualTrigger);
  assert.ok(splitOut);
  assert.equal(splitOut.parameters?.fieldToSplitOut, 'chunks');

  assert.ok(fetchCorpus);
  assert.equal(
    fetchCorpus.parameters?.url,
    'http://host.docker.internal:3000/api/integration/intelligence/knowledge/corpus',
  );
  assert.equal(fetchCorpus.parameters?.genericAuthType, 'httpHeaderAuth');

  assert.ok(nemotronPassage);
  assert.equal(
    nemotronPassage.parameters?.url,
    'https://integrate.api.nvidia.com/v1/embeddings',
  );
  assert.equal(nemotronPassage.parameters?.genericAuthType, 'httpBearerAuth');
  assert.match(nemotronPassage.parameters?.jsonBody ?? '', /nvidia\/nemotron-3\.5-embed-8b/);
  assert.match(nemotronPassage.parameters?.jsonBody ?? '', /input_type:\s*'passage'/);
  assert.match(nemotronPassage.parameters?.jsonBody ?? '', /truncate:\s*'END'/);

  assert.ok(upsertOracle);
  assert.equal(
    upsertOracle.parameters?.url,
    'http://host.docker.internal:3000/api/integration/intelligence/knowledge/upsert',
  );
  assert.match(upsertOracle.parameters?.jsonBody ?? '', /data\[0\]\.embedding/);
});

test('Curated Quezon City SOP corpus contains 12 domain documents with zero citizen PII', () => {
  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));
  assert.equal(corpus.documents.length, 12);

  const allowedCategories = new Set([
    'MEDICAL',
    'FIRE',
    'FLOOD',
    'TRAPPED',
    'SUPPLIES',
    'OTHER',
    'GENERAL',
  ]);
  const docKeys = new Set();
  const chunkKeys = new Set();

  for (const doc of corpus.documents) {
    assert.ok(doc.documentKey);
    assert.equal(docKeys.has(doc.documentKey), false, `duplicate documentKey ${doc.documentKey}`);
    docKeys.add(doc.documentKey);
    assert.equal(allowedCategories.has(doc.categoryCode), true, `invalid categoryCode ${doc.categoryCode}`);
    assert.ok(Array.isArray(doc.chunks) && doc.chunks.length >= 1);

    for (const chunk of doc.chunks) {
      assert.ok(chunk.chunkKey);
      assert.equal(chunkKeys.has(chunk.chunkKey), false, `duplicate chunkKey ${chunk.chunkKey}`);
      chunkKeys.add(chunk.chunkKey);
      assert.equal(typeof chunk.chunkIndex, 'number');
      assert.ok(chunk.text.trim().length > 40);
      assert.equal(/\+63\d{9,}|09\d{9}|@gmail\.com|@yahoo\.com/i.test(chunk.text), false);
    }
  }
});
