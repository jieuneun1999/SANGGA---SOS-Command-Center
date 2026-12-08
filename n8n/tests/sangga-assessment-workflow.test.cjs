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
      /nvapi-[A-Za-z0-9_-]+|AIza[0-9A-Za-z_-]{20,}|sk-(?:or-v1-)?[A-Za-z0-9]{16,}/i.test(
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

function assertRuntimeConfigNode(workflow) {
  const configNodes = workflow.nodes.filter(
    (n) => n.name === 'SANGGA Runtime Config',
  );
  assert.equal(
    configNodes.length,
    1,
    `${workflow.name} must contain exactly one SANGGA Runtime Config node`,
  );

  const configNode = configNodes[0];
  assert.equal(configNode.type, 'n8n-nodes-base.set');
  assert.equal(configNode.typeVersion, 3.4);

  const assignments = configNode.parameters?.assignments?.assignments ?? [];
  const byName = new Map(assignments.map((item) => [item.name, item]));
  assert.equal(
    byName.get('apiBaseUrl')?.value,
    'http://host.docker.internal:4400',
  );
  assert.equal(
    byName.get('nvidiaEmbedModel')?.value,
    'nvidia/nemotron-3.5-embed-8b',
  );
  assert.equal(byName.get('leaseOwner')?.value, 'n8n-sangga-worker');
  assert.equal(byName.get('leaseSeconds')?.value, 120);
  assert.equal(byName.get('topK')?.value, 5);
}

test('SANGGA Emergency Assessment workflow satisfies n8n 2.36.9 contract, port 4400 config, leaseToken propagation, DeepSeek V4.1 Flash naming, and fallback paths', () => {
  const rawText = fs.readFileSync(assessmentWorkflowPath, 'utf8');
  assert.equal(
    /:3000/.test(rawText),
    false,
    'assessment workflow must contain zero hardcoded :3000 URLs',
  );
  assert.equal(
    /gemini/i.test(rawText),
    false,
    'assessment workflow must contain zero Gemini references',
  );

  const workflow = JSON.parse(rawText);

  assert.equal(workflow.name, 'SANGGA — Emergency Assessment');
  assertValidWorkflowGraph(workflow);
  assertNoEmbeddedSecretsOrEnvAccess(workflow);
  assertRuntimeConfigNode(workflow);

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
  assert.equal(
    workflow.connections['Schedule Trigger']?.main?.[0]?.some(
      (edge) => edge.node === 'SANGGA Runtime Config',
    ),
    true,
  );
  assert.equal(
    workflow.connections['Manual Trigger']?.main?.[0]?.some(
      (edge) => edge.node === 'SANGGA Runtime Config',
    ),
    true,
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
    const matching = httpNodes.find((n) =>
      String(n.parameters?.url ?? '').includes(endpoint),
    );
    assert.ok(matching, `assessment workflow must invoke ${endpoint}`);
    assert.match(
      String(matching.parameters?.url ?? ''),
      /\$\('SANGGA Runtime Config'\)\.first\(\)\.json\.apiBaseUrl/,
      `${matching.name} must derive apiBaseUrl from SANGGA Runtime Config`,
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

  const deepseekNode = workflow.nodes.find(
    (n) => n.name === 'Run DeepSeek V4.1 Flash Assessment',
  );
  assert.ok(
    deepseekNode,
    'Run DeepSeek V4.1 Flash Assessment node is required',
  );
  assert.equal(
    workflow.nodes.some((n) => /Run Gemini/i.test(n.name)),
    false,
  );

  const leasePropagatingNodeNames = [
    'Fetch External Evidence',
    'Run Deterministic Verification',
    'Search Oracle Vector RAG',
    'Run DeepSeek V4.1 Flash Assessment',
    'Persist Intelligence Assessment',
    'Report Work Failure',
  ];
  for (const nodeName of leasePropagatingNodeNames) {
    const node = workflow.nodes.find((n) => n.name === nodeName);
    assert.ok(node, `${nodeName} must exist`);
    const bodyExpr = String(node.parameters?.jsonBody ?? '');
    assert.match(
      bodyExpr,
      /leaseToken:\s*\$\('Claim Intelligence Work Item'\)\.item\.json\.workItem\.leaseToken/,
      `${nodeName} must pass leaseToken from Claim Intelligence Work Item`,
    );
    assert.match(
      bodyExpr,
      /attemptCount:\s*\$\('Claim Intelligence Work Item'\)\.item\.json\.workItem\.attemptCount/,
      `${nodeName} must pass attemptCount from Claim Intelligence Work Item`,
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

  const emptyRagFallback = workflow.nodes.find(
    (n) => n.name === 'Empty RAG Fallback',
  );
  assert.ok(emptyRagFallback, 'Empty RAG Fallback Set node is required');
  assert.equal(emptyRagFallback.type, 'n8n-nodes-base.set');
  assert.equal(emptyRagFallback.typeVersion, 3.4);
  const ragFallbackAssignments = new Map(
    (emptyRagFallback.parameters?.assignments?.assignments ?? []).map((a) => [
      a.name,
      a,
    ]),
  );
  assert.equal(ragFallbackAssignments.get('status')?.value, 'UNAVAILABLE');
  assert.match(
    String(ragFallbackAssignments.get('limitations')?.value ?? ''),
    /NVIDIA Nemotron query embedding failed in n8n; continuing with empty RAG context\./,
  );
  assert.equal(
    nemotronNode.onError,
    'continueErrorOutput',
    'NVIDIA Nemotron Embed Query must set continueErrorOutput',
  );
  assert.equal(
    workflow.connections['NVIDIA Nemotron Embed Query']?.main?.[1]?.some(
      (edge) => edge.node === 'Empty RAG Fallback',
    ),
    true,
    'NVIDIA Nemotron Embed Query error branch must route to Empty RAG Fallback',
  );
  assert.equal(
    workflow.connections['Empty RAG Fallback']?.main?.[0]?.some(
      (edge) => edge.node === 'Resolve RAG Context',
    ),
    true,
  );
  assert.equal(
    workflow.connections['Resolve RAG Context']?.main?.[0]?.some(
      (edge) => edge.node === 'Run DeepSeek V4.1 Flash Assessment',
    ),
    true,
  );

  const extNode = workflow.nodes.find(
    (n) => n.name === 'Fetch External Evidence',
  );
  assert.equal(extNode?.onError, 'continueErrorOutput');
  assert.equal(
    workflow.connections['Fetch External Evidence']?.main?.[1]?.some(
      (edge) => edge.node === 'External Evidence Fallback',
    ),
    true,
    'Fetch External Evidence error branch must route to safe fallback',
  );
  assert.equal(
    workflow.connections['External Evidence Fallback']?.main?.[0]?.some(
      (edge) => edge.node === 'Resolve External Evidence',
    ),
    true,
  );
  assert.equal(
    workflow.connections['Resolve External Evidence']?.main?.[0]?.some(
      (edge) => edge.node === 'Run Deterministic Verification',
    ),
    true,
  );

  const ragNode = workflow.nodes.find(
    (n) => n.name === 'Search Oracle Vector RAG',
  );
  assert.ok(ragNode);
  assert.match(
    ragNode.parameters?.jsonBody ?? '',
    /data\[0\]\.embedding/,
    'RAG call must pass Nemotron data[0].embedding',
  );

  const fatalNodes = [
    'Fetch Work Context',
    'Run Deterministic Verification',
    'Search Oracle Vector RAG',
    'Run DeepSeek V4.1 Flash Assessment',
    'Persist Intelligence Assessment',
  ];
  for (const nodeName of fatalNodes) {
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

test('SANGGA Knowledge Ingestion workflow satisfies n8n 2.36.9 contract, port 4400 config, and passage embedding rules', () => {
  const rawText = fs.readFileSync(ingestWorkflowPath, 'utf8');
  assert.equal(
    /:3000/.test(rawText),
    false,
    'ingest workflow must contain zero hardcoded :3000 URLs',
  );

  const workflow = JSON.parse(rawText);

  assert.equal(workflow.name, 'SANGGA — Knowledge Ingestion (NVIDIA Nemotron)');
  assertValidWorkflowGraph(workflow);
  assertNoEmbeddedSecretsOrEnvAccess(workflow);
  assertRuntimeConfigNode(workflow);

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
  assert.equal(
    workflow.connections['Manual Trigger']?.main?.[0]?.some(
      (edge) => edge.node === 'SANGGA Runtime Config',
    ),
    true,
  );
  assert.ok(splitOut);
  assert.equal(splitOut.parameters?.fieldToSplitOut, 'chunks');

  assert.ok(fetchCorpus);
  assert.match(
    String(fetchCorpus.parameters?.url ?? ''),
    /\$\('SANGGA Runtime Config'\)\.first\(\)\.json\.apiBaseUrl \+ '\/api\/integration\/intelligence\/knowledge\/corpus'/,
  );
  assert.equal(fetchCorpus.parameters?.genericAuthType, 'httpHeaderAuth');

  assert.ok(nemotronPassage);
  assert.equal(
    nemotronPassage.parameters?.url,
    'https://integrate.api.nvidia.com/v1/embeddings',
  );
  assert.equal(nemotronPassage.parameters?.genericAuthType, 'httpBearerAuth');
  assert.ok(nemotronPassage.credentials?.httpBearerAuth?.id);
  assert.match(nemotronPassage.parameters?.jsonBody ?? '', /nvidia\/nemotron-3\.5-embed-8b/);
  assert.match(nemotronPassage.parameters?.jsonBody ?? '', /input_type:\s*'passage'/);
  assert.match(nemotronPassage.parameters?.jsonBody ?? '', /truncate:\s*'END'/);

  assert.ok(upsertOracle);
  assert.match(
    String(upsertOracle.parameters?.url ?? ''),
    /\$\('SANGGA Runtime Config'\)\.first\(\)\.json\.apiBaseUrl \+ '\/api\/integration\/intelligence\/knowledge\/upsert'/,
  );
  assert.match(upsertOracle.parameters?.jsonBody ?? '', /data\[0\]\.embedding/);
});

test('Curated Quezon City SOP corpus is v1.1.0 with 12 academic-adaptation documents, zero Gemini references, and zero citizen PII', () => {
  const rawCorpusText = fs.readFileSync(corpusPath, 'utf8');
  assert.equal(
    /gemini/i.test(rawCorpusText),
    false,
    'corpus must contain zero Gemini references',
  );

  const corpus = JSON.parse(rawCorpusText);
  assert.equal(corpus.corpusVersion, 'sangga-qc-corpus-v1.1.0');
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
    assert.match(
      String(doc.sourceName ?? ''),
      /\(Academic Adaptation\)/,
      `${doc.documentKey} sourceName must state (Academic Adaptation)`,
    );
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

  const dspDoc = corpus.documents.find((d) => d.documentKey === 'SOP-QC-DSP-07');
  const dspChunk1 = dspDoc?.chunks.find((c) => c.chunkKey === 'SOP-QC-DSP-07#1');
  assert.match(
    dspChunk1?.text ?? '',
    /advisory AI situation summaries \(DeepSeek V4\.1 Flash via OpenRouter\)/,
  );
});
