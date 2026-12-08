import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import oracledb from 'oracledb';

import type { OracleConnection } from '../oracle-feasibility.service.js';
import { OraclePoolService } from '../oracle/oracle-pool.service.js';
import { OracleTransactionService } from '../oracle/oracle-transaction.service.js';
import {
  toSafeNumber,
  toSafeString,
  toSafeTimestamp,
} from '../sos/oracle-normalization.js';
import { SpatialService } from '../spatial/spatial.service.js';
import type {
  NearbyHospital,
  NearbyReport,
  SuitableEvacuationCenter,
  SuitableTeam,
} from '../spatial/spatial.types.js';
import { isKnowledgeCategoryCode, sha256Hex } from './intelligence.contract.js';
import type {
  AiAssessmentResult,
  AssessmentStatus,
  CompleteAssessmentInput,
  CompleteAssessmentResult,
  DeterministicVerificationResult,
  ExternalEvidenceBundle,
  IntelligenceAssessmentRecord,
  IntelligenceLinkedIncident,
  IntelligenceReportFact,
  IntelligenceRepository,
  IntelligenceSpatialContext,
  IntelligenceWorkContext,
  IntelligenceWorkItem,
  KnowledgeCategoryCode,
  RagCitation,
  ReportIntelligenceResponse,
  UpsertKnowledgeChunkInput,
  UpsertKnowledgeResult,
  WorkItemLeaseClaim,
  WorkItemStatus,
} from './intelligence.types.js';

type Row = Record<string, unknown>;

const OUT_FORMAT_OBJECT = oracledb.OUT_FORMAT_OBJECT;
const POINT_SQL = `MDSYS.SDO_GEOMETRY(
  2001,
  4326,
  MDSYS.SDO_POINT_TYPE(:longitude, :latitude, NULL),
  NULL,
  NULL
)`;

const EMERGENCY_TO_CAPABILITY: Record<string, string | null> = {
  MEDICAL: 'MEDICAL',
  FLOOD: 'WATER_RESCUE',
  FIRE: 'FIRE_SUPPRESSION',
  TRAPPED: 'SEARCH_RESCUE',
  SUPPLIES: 'LOGISTICS',
  OTHER: null,
};

export const ENQUEUE_WORK_ITEM_SQL = `
MERGE INTO RESQCITY_APP.INTELLIGENCE_WORK_ITEMS t
USING (
  SELECT :workKey AS WORK_KEY,
         :sosReportId AS SOS_REPORT_ID,
         :correlationId AS CORRELATION_ID
    FROM DUAL
) s
ON (t.WORK_KEY = s.WORK_KEY)
WHEN NOT MATCHED THEN
  INSERT (
    WORK_KEY,
    SOS_REPORT_ID,
    STATUS_CODE,
    ATTEMPT_COUNT,
    MAX_ATTEMPTS,
    CORRELATION_ID,
    CREATED_AT,
    UPDATED_AT
  )
  VALUES (
    s.WORK_KEY,
    s.SOS_REPORT_ID,
    'PENDING',
    0,
    5,
    s.CORRELATION_ID,
    SYSTIMESTAMP,
    SYSTIMESTAMP
  )`;

export const WORK_ITEM_SELECT_COLUMNS = `
  WORK_ITEM_ID AS "workItemId",
  WORK_KEY AS "workKey",
  SOS_REPORT_ID AS "sosReportId",
  STATUS_CODE AS "statusCode",
  ATTEMPT_COUNT AS "attemptCount",
  MAX_ATTEMPTS AS "maxAttempts",
  LEASE_OWNER AS "leaseOwner",
  LEASE_TOKEN AS "leaseToken",
  LEASE_EXPIRES_AT AS "leaseExpiresAt",
  NEXT_RETRY_AT AS "nextRetryAt",
  LAST_ERROR AS "lastError",
  CORRELATION_ID AS "correlationId",
  COMPLETED_AT AS "completedAt",
  CREATED_AT AS "createdAt",
  UPDATED_AT AS "updatedAt"`;

export const WORK_ITEM_BY_KEY_SQL = `
SELECT ${WORK_ITEM_SELECT_COLUMNS}
  FROM RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
 WHERE WORK_KEY = :workKey`;

export const WORK_ITEM_BY_ID_SQL = `
SELECT ${WORK_ITEM_SELECT_COLUMNS}
  FROM RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
 WHERE WORK_ITEM_ID = :workItemId`;

export const WORK_ITEM_BY_REPORT_ID_SQL = `
SELECT ${WORK_ITEM_SELECT_COLUMNS}
  FROM RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
 WHERE SOS_REPORT_ID = :sosReportId
 ORDER BY WORK_ITEM_ID DESC
 FETCH FIRST 1 ROW ONLY`;

export const CLAIM_CANDIDATE_IDS_SQL = `
SELECT WORK_ITEM_ID AS "workItemId"
  FROM RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
 WHERE (
         STATUS_CODE = 'PENDING'
         OR (STATUS_CODE = 'RETRYABLE' AND (NEXT_RETRY_AT IS NULL OR NEXT_RETRY_AT <= SYSTIMESTAMP))
         OR (STATUS_CODE = 'PROCESSING' AND LEASE_EXPIRES_AT IS NOT NULL AND LEASE_EXPIRES_AT < SYSTIMESTAMP)
       )
   AND ATTEMPT_COUNT < MAX_ATTEMPTS
 ORDER BY CASE STATUS_CODE WHEN 'PENDING' THEN 1 WHEN 'RETRYABLE' THEN 2 ELSE 3 END,
          CREATED_AT,
          WORK_ITEM_ID
 FETCH FIRST 5 ROWS ONLY`;

export const LOCK_CLAIMABLE_WORK_ITEM_SQL = `
SELECT ${WORK_ITEM_SELECT_COLUMNS}
  FROM RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
 WHERE WORK_ITEM_ID = :workItemId
   AND (
         STATUS_CODE = 'PENDING'
         OR (STATUS_CODE = 'RETRYABLE' AND (NEXT_RETRY_AT IS NULL OR NEXT_RETRY_AT <= SYSTIMESTAMP))
         OR (STATUS_CODE = 'PROCESSING' AND LEASE_EXPIRES_AT IS NOT NULL AND LEASE_EXPIRES_AT < SYSTIMESTAMP)
       )
   AND ATTEMPT_COUNT < MAX_ATTEMPTS
 FOR UPDATE SKIP LOCKED`;

export const LOCK_SPECIFIC_WORK_ITEM_SQL = `
SELECT ${WORK_ITEM_SELECT_COLUMNS},
       CASE
         WHEN LEASE_EXPIRES_AT IS NULL OR LEASE_EXPIRES_AT < SYSTIMESTAMP THEN 1
         ELSE 0
       END AS "leaseExpired"
  FROM RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
 WHERE WORK_ITEM_ID = :workItemId
 FOR UPDATE`;

export const VERIFY_ACTIVE_LEASE_SQL = `
SELECT ${WORK_ITEM_SELECT_COLUMNS},
       CASE
         WHEN LEASE_EXPIRES_AT IS NULL OR LEASE_EXPIRES_AT < SYSTIMESTAMP THEN 1
         ELSE 0
       END AS "leaseExpired"
  FROM RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
 WHERE WORK_ITEM_ID = :workItemId`;

export const CLAIM_UPDATE_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'PROCESSING',
       ATTEMPT_COUNT = ATTEMPT_COUNT + 1,
       LEASE_OWNER = :leaseOwner,
       LEASE_TOKEN = :leaseToken,
       LEASE_EXPIRES_AT = SYSTIMESTAMP + NUMTODSINTERVAL(:leaseSeconds, 'SECOND'),
       NEXT_RETRY_AT = NULL,
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId`;

export const CLAIM_SPECIFIC_UPDATE_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'PROCESSING',
       ATTEMPT_COUNT = ATTEMPT_COUNT + 1,
       LEASE_OWNER = :leaseOwner,
       LEASE_TOKEN = :leaseToken,
       LEASE_EXPIRES_AT = SYSTIMESTAMP + NUMTODSINTERVAL(:leaseSeconds, 'SECOND'),
       NEXT_RETRY_AT = NULL,
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId
   AND STATUS_CODE <> 'COMPLETED'
   AND ATTEMPT_COUNT < MAX_ATTEMPTS
   AND (
     STATUS_CODE <> 'PROCESSING'
     OR (LEASE_EXPIRES_AT IS NOT NULL AND LEASE_EXPIRES_AT < SYSTIMESTAMP)
   )`;

export const RENEW_WORK_ITEM_LEASE_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET LEASE_EXPIRES_AT = SYSTIMESTAMP + NUMTODSINTERVAL(:leaseSeconds, 'SECOND'),
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId
   AND STATUS_CODE = 'PROCESSING'
   AND LEASE_TOKEN = :leaseToken
   AND LEASE_EXPIRES_AT IS NOT NULL
   AND LEASE_EXPIRES_AT >= SYSTIMESTAMP`;

export const REPORT_FACT_BY_ID_SQL = `
SELECT s.SOS_REPORT_ID AS "sosReportId",
       s.SOS_REFERENCE AS "sosReference",
       s.EMERGENCY_TYPE AS "emergencyType",
       s.PEOPLE_COUNT AS "peopleCount",
       s.DESCRIPTION AS "description",
       s.STATUS_CODE AS "statusCode",
       s.REPORTED_AT AS "reportedAt",
       s.RECEIVED_AT AS "receivedAt",
       s.GPS_ACCURACY_METERS AS "gpsAccuracyMeters",
       s.CONNECTIVITY_CODE AS "connectivityCode",
       s.TRANSPORT_CODE AS "transportCode",
       s.LATITUDE AS "latitude",
       s.LONGITUDE AS "longitude",
       s.BARANGAY_ID AS "barangayId",
       b.DISPLAY_NAME AS "barangayDisplayName",
       b.DISTRICT_NO AS "districtNo"
  FROM RESQCITY_APP.SOS_REPORTS s
  LEFT JOIN RESQCITY_APP.BARANGAYS b
    ON b.BARANGAY_ID = s.BARANGAY_ID
 WHERE s.SOS_REPORT_ID = :sosReportId`;

export const LINKED_INCIDENT_BY_REPORT_SQL = `
SELECT i.INCIDENT_ID AS "incidentId",
       i.INCIDENT_REFERENCE AS "incidentReference",
       i.INCIDENT_TYPE_CODE AS "incidentTypeCode",
       i.STATUS_CODE AS "statusCode",
       i.PRIORITY_CODE AS "priorityCode",
       i.TITLE AS "title",
       l.LINK_TYPE AS "linkType"
  FROM RESQCITY_APP.INCIDENT_REPORT_LINKS l
  JOIN RESQCITY_APP.INCIDENTS i
    ON i.INCIDENT_ID = l.INCIDENT_ID
 WHERE l.SOS_REPORT_ID = :sosReportId
 ORDER BY CASE l.LINK_TYPE WHEN 'PRIMARY' THEN 1 WHEN 'RELATED' THEN 2 ELSE 3 END,
          l.LINKED_AT DESC
 FETCH FIRST 1 ROW ONLY`;

export const POINT_SUITABLE_TEAMS_SQL = `
SELECT *
  FROM (
    SELECT /*+ INDEX(t RQC_M7_TEAMS_LOCATION_SX) */
           t.TEAM_ID AS "teamId",
           t.TEAM_CODE AS "teamCode",
           t.TEAM_NAME AS "teamName",
           t.STATUS_CODE AS "statusCode",
           MDSYS.SDO_NN_DISTANCE(1) AS "distanceMeters",
           (SELECT COUNT(*)
              FROM RESQCITY_APP.RESPONDERS r
             WHERE r.TEAM_ID = t.TEAM_ID
               AND r.STATUS_CODE = 'AVAILABLE') AS "availableResponderCount",
           :capabilityCode AS "capabilityCode"
      FROM RESQCITY_APP.RESPONDER_TEAMS t
     WHERE t.LOCATION IS NOT NULL
       AND t.STATUS_CODE = 'ACTIVE'
       AND NOT EXISTS (
         SELECT 1
           FROM RESQCITY_APP.DISPATCHES d
          WHERE d.TEAM_ID = t.TEAM_ID
            AND d.STATUS_CODE IN ('RECOMMENDED', 'APPROVED', 'EN_ROUTE', 'ARRIVED')
       )
       AND (
         :capabilityCode IS NULL
         OR EXISTS (
           SELECT 1
             FROM RESQCITY_APP.RESPONDERS r
             JOIN RESQCITY_APP.RESPONDER_CAPABILITIES rc
               ON rc.RESPONDER_ID = r.RESPONDER_ID
            WHERE r.TEAM_ID = t.TEAM_ID
              AND r.STATUS_CODE = 'AVAILABLE'
              AND rc.CAPABILITY_TYPE_CODE = :capabilityCode
              AND (rc.EXPIRES_AT IS NULL OR rc.EXPIRES_AT > SYSTIMESTAMP)
         )
       )
       AND MDSYS.SDO_NN(t.LOCATION, ${POINT_SQL}, :nnParams, 1) = 'TRUE'
     ORDER BY MDSYS.SDO_NN_DISTANCE(1), t.TEAM_ID
  )
 WHERE ROWNUM <= :limit`;

export const POINT_HOSPITAL_CANDIDATES_SQL = `
SELECT *
  FROM (
    SELECT /*+ INDEX(h RQC_M7_HOSPITALS_LOCATION_SX) */
           h.HOSPITAL_ID AS "hospitalId",
           h.HOSPITAL_CODE AS "hospitalCode",
           h.HOSPITAL_NAME AS "hospitalName",
           h.OWNERSHIP_CODE AS "ownershipCode",
           h.ADDRESS_TEXT AS "addressText",
           b.DISPLAY_NAME AS "barangayDisplayName",
           MDSYS.SDO_NN_DISTANCE(1) AS "distanceMeters"
      FROM RESQCITY_APP.HOSPITALS h
      LEFT JOIN RESQCITY_APP.BARANGAYS b
        ON b.BARANGAY_ID = h.BARANGAY_ID
     WHERE h.LOCATION IS NOT NULL
       AND h.IS_ACTIVE = 'Y'
       AND MDSYS.SDO_NN(h.LOCATION, ${POINT_SQL}, :nnParams, 1) = 'TRUE'
     ORDER BY MDSYS.SDO_NN_DISTANCE(1), h.HOSPITAL_ID
  )
 WHERE ROWNUM <= :limit`;

export const POINT_EVACUATION_SQL = `
SELECT *
  FROM (
    SELECT /*+ INDEX(e RQC_M7_EVC_LOCATION_SX) */
           e.EVACUATION_CENTER_ID AS "evacuationCenterId",
           e.CENTER_CODE AS "centerCode",
           e.CENTER_NAME AS "centerName",
           e.STATUS_CODE AS "statusCode",
           e.CAPACITY AS "capacity",
           e.OCCUPIED_CAPACITY AS "occupiedCapacity",
           (e.CAPACITY - e.OCCUPIED_CAPACITY) AS "availableCapacity",
           e.ADDRESS_TEXT AS "addressText",
           b.DISPLAY_NAME AS "barangayDisplayName",
           e.OPERATIONAL_VALUES_SYNTHETIC AS "operationalValuesSynthetic",
           MDSYS.SDO_NN_DISTANCE(1) AS "distanceMeters"
      FROM RESQCITY_APP.EVACUATION_CENTERS e
      LEFT JOIN RESQCITY_APP.BARANGAYS b
        ON b.BARANGAY_ID = e.BARANGAY_ID
     WHERE e.LOCATION IS NOT NULL
       AND e.STATUS_CODE = 'OPEN'
       AND (e.CAPACITY - e.OCCUPIED_CAPACITY) >= NVL(:requiredCapacity, 0)
       AND MDSYS.SDO_NN(e.LOCATION, ${POINT_SQL}, :nnParams, 1) = 'TRUE'
     ORDER BY MDSYS.SDO_NN_DISTANCE(1), e.EVACUATION_CENTER_ID
  )
 WHERE ROWNUM <= :limit`;

export const UPSERT_KNOWLEDGE_DOC_SQL = `
MERGE INTO RESQCITY_APP.KNOWLEDGE_DOCUMENTS d
USING (
  SELECT :documentKey AS DOCUMENT_KEY,
         :title AS TITLE,
         :categoryCode AS CATEGORY_CODE,
         :sourceName AS SOURCE_NAME,
         :sourceUrl AS SOURCE_URL,
         :versionTag AS VERSION_TAG,
         :contentHash AS CONTENT_HASH
    FROM DUAL
) s
ON (d.DOCUMENT_KEY = s.DOCUMENT_KEY)
WHEN MATCHED THEN
  UPDATE SET d.TITLE = s.TITLE,
             d.CATEGORY_CODE = s.CATEGORY_CODE,
             d.SOURCE_NAME = s.SOURCE_NAME,
             d.SOURCE_URL = s.SOURCE_URL,
             d.VERSION_TAG = s.VERSION_TAG,
             d.CONTENT_HASH = s.CONTENT_HASH,
             d.IS_ACTIVE = 'Y',
             d.UPDATED_AT = SYSTIMESTAMP
   WHERE d.CONTENT_HASH <> s.CONTENT_HASH
      OR d.TITLE <> s.TITLE
      OR d.CATEGORY_CODE <> s.CATEGORY_CODE
      OR d.VERSION_TAG <> s.VERSION_TAG
      OR d.IS_ACTIVE <> 'Y'
WHEN NOT MATCHED THEN
  INSERT (
    DOCUMENT_KEY,
    TITLE,
    CATEGORY_CODE,
    SOURCE_NAME,
    SOURCE_URL,
    VERSION_TAG,
    CONTENT_HASH,
    IS_ACTIVE,
    CREATED_AT,
    UPDATED_AT
  )
  VALUES (
    s.DOCUMENT_KEY,
    s.TITLE,
    s.CATEGORY_CODE,
    s.SOURCE_NAME,
    s.SOURCE_URL,
    s.VERSION_TAG,
    s.CONTENT_HASH,
    'Y',
    SYSTIMESTAMP,
    SYSTIMESTAMP
  )`;

export const SELECT_KNOWLEDGE_DOC_ID_SQL = `
SELECT DOCUMENT_ID AS "documentId"
  FROM RESQCITY_APP.KNOWLEDGE_DOCUMENTS
 WHERE DOCUMENT_KEY = :documentKey`;

export const LOCK_KNOWLEDGE_CHUNK_SQL = `
SELECT CHUNK_ID AS "chunkId",
       CONTENT_HASH AS "contentHash",
       EMBEDDING_DIMENSIONS AS "embeddingDimensions",
       EMBEDDING_MODEL AS "embeddingModel",
       CASE WHEN EMBEDDING IS NULL THEN 0 ELSE 1 END AS "hasEmbedding"
  FROM RESQCITY_APP.KNOWLEDGE_CHUNKS
 WHERE CHUNK_KEY = :chunkKey
 FOR UPDATE`;

export const UPDATE_KNOWLEDGE_CHUNK_SQL = `
UPDATE RESQCITY_APP.KNOWLEDGE_CHUNKS
   SET DOCUMENT_ID = :documentId,
       CHUNK_INDEX = :chunkIndex,
       CHUNK_TEXT = :chunkText,
       CONTENT_HASH = :contentHash,
       EMBEDDING = TO_VECTOR(:embeddingJson, :dimensions, FLOAT32),
       EMBEDDING_DIMENSIONS = :dimensions,
       EMBEDDING_MODEL = :embeddingModel,
       UPDATED_AT = SYSTIMESTAMP
 WHERE CHUNK_ID = :chunkId`;

export const INSERT_KNOWLEDGE_CHUNK_SQL = `
INSERT INTO RESQCITY_APP.KNOWLEDGE_CHUNKS (
  DOCUMENT_ID,
  CHUNK_KEY,
  CHUNK_INDEX,
  CHUNK_TEXT,
  CONTENT_HASH,
  EMBEDDING,
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
  CREATED_AT,
  UPDATED_AT
) VALUES (
  :documentId,
  :chunkKey,
  :chunkIndex,
  :chunkText,
  :contentHash,
  TO_VECTOR(:embeddingJson, :dimensions, FLOAT32),
  :dimensions,
  :embeddingModel,
  SYSTIMESTAMP,
  SYSTIMESTAMP
)`;

export const ACTIVE_KNOWLEDGE_CHUNK_MODELS_SQL = `
SELECT c.CHUNK_KEY AS "chunkKey",
       c.EMBEDDING_MODEL AS "embeddingModel",
       c.EMBEDDING_DIMENSIONS AS "embeddingDimensions"
  FROM RESQCITY_APP.KNOWLEDGE_CHUNKS c
  JOIN RESQCITY_APP.KNOWLEDGE_DOCUMENTS d
    ON d.DOCUMENT_ID = c.DOCUMENT_ID
 WHERE d.IS_ACTIVE = 'Y'
   AND c.EMBEDDING IS NOT NULL`;

export const KNOWLEDGE_VECTOR_STATS_SQL = `
SELECT COUNT(*) AS "embeddedCount",
       c.EMBEDDING_DIMENSIONS AS "storedDimensions",
       c.EMBEDDING_MODEL AS "embeddingModel"
  FROM RESQCITY_APP.KNOWLEDGE_CHUNKS c
  JOIN RESQCITY_APP.KNOWLEDGE_DOCUMENTS d
    ON d.DOCUMENT_ID = c.DOCUMENT_ID
 WHERE c.EMBEDDING IS NOT NULL
   AND d.IS_ACTIVE = 'Y'
 GROUP BY c.EMBEDDING_DIMENSIONS, c.EMBEDDING_MODEL`;

export const SEARCH_KNOWLEDGE_VECTORS_SQL = `
SELECT c.CHUNK_ID AS "chunkId",
       c.CHUNK_KEY AS "chunkKey",
       c.CHUNK_INDEX AS "chunkIndex",
       c.CHUNK_TEXT AS "chunkText",
       c.EMBEDDING_DIMENSIONS AS "embeddingDimensions",
       c.EMBEDDING_MODEL AS "embeddingModel",
       d.DOCUMENT_ID AS "documentId",
       d.DOCUMENT_KEY AS "documentKey",
       d.TITLE AS "title",
       d.CATEGORY_CODE AS "categoryCode",
       d.SOURCE_NAME AS "sourceName",
       d.SOURCE_URL AS "sourceUrl",
       d.VERSION_TAG AS "versionTag",
       VECTOR_DISTANCE(
         c.EMBEDDING,
         TO_VECTOR(:queryVector, :dimensions, FLOAT32),
         COSINE
       ) AS "distance"
  FROM RESQCITY_APP.KNOWLEDGE_CHUNKS c
  JOIN RESQCITY_APP.KNOWLEDGE_DOCUMENTS d
    ON d.DOCUMENT_ID = c.DOCUMENT_ID
 WHERE c.EMBEDDING IS NOT NULL
   AND c.EMBEDDING_DIMENSIONS = :dimensions
   AND (:embeddingModel IS NULL OR c.EMBEDDING_MODEL = :embeddingModel)
   AND d.IS_ACTIVE = 'Y'
   AND (:categoryCode IS NULL OR d.CATEGORY_CODE = :categoryCode)
 ORDER BY "distance" ASC, c.CHUNK_ID ASC
 FETCH FIRST :topK ROWS ONLY`;

export const ASSESSMENT_SELECT_COLUMNS = `
  ASSESSMENT_ID AS "assessmentId",
  WORK_ITEM_ID AS "workItemId",
  SOS_REPORT_ID AS "sosReportId",
  ASSESSMENT_STATUS AS "assessmentStatus",
  RULE_VERSION AS "ruleVersion",
  VERIFICATION_JSON AS "verificationJson",
  EXTERNAL_EVIDENCE_JSON AS "externalEvidenceJson",
  SPATIAL_CONTEXT_JSON AS "spatialContextJson",
  RAG_CITATIONS_JSON AS "ragCitationsJson",
  AI_ASSESSMENT_JSON AS "aiAssessmentJson",
  LIMITATIONS_JSON AS "limitationsJson",
  MODEL_PROVIDER AS "modelProvider",
  MODEL_NAME AS "modelName",
  ASSESSED_AT AS "assessedAt",
  CREATED_AT AS "createdAt",
  UPDATED_AT AS "updatedAt"`;

export const ASSESSMENT_BY_WORK_ITEM_SQL = `
SELECT ${ASSESSMENT_SELECT_COLUMNS}
  FROM RESQCITY_APP.INTELLIGENCE_ASSESSMENTS
 WHERE WORK_ITEM_ID = :workItemId`;

export const ASSESSMENT_BY_REPORT_ID_SQL = `
SELECT ${ASSESSMENT_SELECT_COLUMNS}
  FROM RESQCITY_APP.INTELLIGENCE_ASSESSMENTS
 WHERE SOS_REPORT_ID = :sosReportId
 ORDER BY ASSESSMENT_ID DESC
 FETCH FIRST 1 ROW ONLY`;

export const LOCK_ASSESSMENT_BY_WORK_ITEM_SQL = `
SELECT ASSESSMENT_ID AS "assessmentId"
  FROM RESQCITY_APP.INTELLIGENCE_ASSESSMENTS
 WHERE WORK_ITEM_ID = :workItemId
 FOR UPDATE`;

export const UPDATE_ASSESSMENT_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_ASSESSMENTS
   SET ASSESSMENT_STATUS = :assessmentStatus,
       RULE_VERSION = :ruleVersion,
       VERIFICATION_JSON = :verificationJson,
       EXTERNAL_EVIDENCE_JSON = :externalEvidenceJson,
       SPATIAL_CONTEXT_JSON = :spatialContextJson,
       RAG_CITATIONS_JSON = :ragCitationsJson,
       AI_ASSESSMENT_JSON = :aiAssessmentJson,
       LIMITATIONS_JSON = :limitationsJson,
       MODEL_PROVIDER = :modelProvider,
       MODEL_NAME = :modelName,
       ASSESSED_AT = :assessedAt,
       UPDATED_AT = SYSTIMESTAMP
 WHERE ASSESSMENT_ID = :assessmentId`;

export const INSERT_ASSESSMENT_SQL = `
INSERT INTO RESQCITY_APP.INTELLIGENCE_ASSESSMENTS (
  WORK_ITEM_ID,
  SOS_REPORT_ID,
  ASSESSMENT_STATUS,
  RULE_VERSION,
  VERIFICATION_JSON,
  EXTERNAL_EVIDENCE_JSON,
  SPATIAL_CONTEXT_JSON,
  RAG_CITATIONS_JSON,
  AI_ASSESSMENT_JSON,
  LIMITATIONS_JSON,
  MODEL_PROVIDER,
  MODEL_NAME,
  ASSESSED_AT,
  CREATED_AT,
  UPDATED_AT
) VALUES (
  :workItemId,
  :sosReportId,
  :assessmentStatus,
  :ruleVersion,
  :verificationJson,
  :externalEvidenceJson,
  :spatialContextJson,
  :ragCitationsJson,
  :aiAssessmentJson,
  :limitationsJson,
  :modelProvider,
  :modelName,
  :assessedAt,
  SYSTIMESTAMP,
  SYSTIMESTAMP
)`;

export const COMPLETE_WORK_ITEM_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'COMPLETED',
       LEASE_TOKEN = NULL,
       LEASE_OWNER = NULL,
       LEASE_EXPIRES_AT = NULL,
       NEXT_RETRY_AT = NULL,
       LAST_ERROR = NULL,
       COMPLETED_AT = SYSTIMESTAMP,
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId`;

export const COMPLETE_WORK_ITEM_WITH_LEASE_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'COMPLETED',
       LEASE_TOKEN = NULL,
       LEASE_OWNER = NULL,
       LEASE_EXPIRES_AT = NULL,
       NEXT_RETRY_AT = NULL,
       LAST_ERROR = NULL,
       COMPLETED_AT = SYSTIMESTAMP,
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId
   AND STATUS_CODE = 'PROCESSING'
   AND LEASE_TOKEN = :leaseToken
   AND LEASE_EXPIRES_AT IS NOT NULL
   AND LEASE_EXPIRES_AT >= SYSTIMESTAMP
   AND (:attemptCount IS NULL OR ATTEMPT_COUNT = :attemptCount)`;

export const FAIL_WORK_ITEM_RETRYABLE_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'RETRYABLE',
       LEASE_TOKEN = NULL,
       LEASE_OWNER = NULL,
       LEASE_EXPIRES_AT = NULL,
       NEXT_RETRY_AT = SYSTIMESTAMP + NUMTODSINTERVAL(:backoffSeconds, 'SECOND'),
       LAST_ERROR = :errorMessage,
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId`;

export const FAIL_WORK_ITEM_RETRYABLE_WITH_LEASE_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'RETRYABLE',
       LEASE_TOKEN = NULL,
       LEASE_OWNER = NULL,
       LEASE_EXPIRES_AT = NULL,
       NEXT_RETRY_AT = SYSTIMESTAMP + NUMTODSINTERVAL(:backoffSeconds, 'SECOND'),
       LAST_ERROR = :errorMessage,
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId
   AND STATUS_CODE = 'PROCESSING'
   AND LEASE_TOKEN = :leaseToken
   AND LEASE_EXPIRES_AT IS NOT NULL
   AND LEASE_EXPIRES_AT >= SYSTIMESTAMP
   AND (:attemptCount IS NULL OR ATTEMPT_COUNT = :attemptCount)`;

export const FAIL_WORK_ITEM_TERMINAL_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'FAILED',
       LEASE_TOKEN = NULL,
       LEASE_OWNER = NULL,
       LEASE_EXPIRES_AT = NULL,
       NEXT_RETRY_AT = NULL,
       LAST_ERROR = :errorMessage,
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId`;

export const FAIL_WORK_ITEM_TERMINAL_WITH_LEASE_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'FAILED',
       LEASE_TOKEN = NULL,
       LEASE_OWNER = NULL,
       LEASE_EXPIRES_AT = NULL,
       NEXT_RETRY_AT = NULL,
       LAST_ERROR = :errorMessage,
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId
   AND STATUS_CODE = 'PROCESSING'
   AND LEASE_TOKEN = :leaseToken
   AND LEASE_EXPIRES_AT IS NOT NULL
   AND LEASE_EXPIRES_AT >= SYSTIMESTAMP
   AND (:attemptCount IS NULL OR ATTEMPT_COUNT = :attemptCount)`;

export const RESET_WORK_ITEM_PENDING_SQL = `
UPDATE RESQCITY_APP.INTELLIGENCE_WORK_ITEMS
   SET STATUS_CODE = 'PENDING',
       ATTEMPT_COUNT = 0,
       LEASE_TOKEN = NULL,
       LEASE_OWNER = NULL,
       LEASE_EXPIRES_AT = NULL,
       NEXT_RETRY_AT = NULL,
       LAST_ERROR = NULL,
       COMPLETED_AT = NULL,
       CORRELATION_ID = COALESCE(:correlationId, CORRELATION_ID),
       UPDATED_AT = SYSTIMESTAMP
 WHERE WORK_ITEM_ID = :workItemId`;

function clobBind(value: string): { val: string; type: oracledb.DbType } {
  return { val: value, type: oracledb.CLOB };
}

async function readTextField(value: unknown): Promise<string | null> {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value;
  if (
    typeof value === 'object' &&
    value !== null &&
    'getData' in value &&
    typeof (value as { getData: unknown }).getData === 'function'
  ) {
    const data = await (
      value as { getData: () => Promise<string | Buffer> }
    ).getData();
    return typeof data === 'string' ? data : data.toString('utf8');
  }
  return toSafeString(value);
}

async function parseJsonField<T>(value: unknown): Promise<T | null> {
  const text = await readTextField(value);
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function requiredId(value: unknown, label: string): number {
  const num = toSafeNumber(value);
  if (num === null || !Number.isSafeInteger(num) || num <= 0) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return num;
}

function requiredInt(value: unknown, label: string): number {
  const num = toSafeNumber(value);
  if (num === null || !Number.isSafeInteger(num) || num < 0) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return num;
}

function requiredString(value: unknown, label: string): string {
  const str = toSafeString(value)?.trim();
  if (!str) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return str;
}

function requiredTimestamp(value: unknown, label: string): string {
  const ts = toSafeTimestamp(value);
  if (!ts || !Number.isFinite(Date.parse(ts))) {
    throw new ServiceUnavailableException(`Oracle returned an invalid ${label}`);
  }
  return ts;
}

function nnParams(limit: number): string {
  return `sdo_batch_size=${Math.max(25, Math.min(250, limit * 10))} unit=M`;
}

const RAG_MAX_COSINE_DISTANCE = 0.65;

function classifyRagMatchQuality(
  distance: number,
): 'STRONG' | 'MODERATE' | 'WEAK' {
  if (distance <= 0.35) return 'STRONG';
  if (distance <= 0.5) return 'MODERATE';
  return 'WEAK';
}

function isLeaseExpiredOrInvalid(
  leaseExpiresAt: string | null,
  sqlLeaseExpired: unknown,
): boolean {
  const flag = toSafeNumber(sqlLeaseExpired);
  if (flag !== null) {
    return flag === 1;
  }
  if (!leaseExpiresAt) return true;
  const parsed = Date.parse(leaseExpiresAt);
  return !Number.isFinite(parsed) || parsed < Date.now();
}

function isClaimableSpecificRow(
  current: IntelligenceWorkItem,
  sqlLeaseExpired: unknown,
): boolean {
  if (current.statusCode === 'COMPLETED') return false;
  if (current.attemptCount >= current.maxAttempts) return false;
  if (current.statusCode !== 'PROCESSING') return true;
  if (!current.leaseExpiresAt) return false;
  return isLeaseExpiredOrInvalid(current.leaseExpiresAt, sqlLeaseExpired);
}

function hasActiveLeaseMatch(
  workItem: IntelligenceWorkItem,
  lease: WorkItemLeaseClaim,
  sqlLeaseExpired: unknown,
): boolean {
  if (workItem.statusCode !== 'PROCESSING') return false;
  if (!workItem.leaseToken || workItem.leaseToken !== lease.leaseToken) {
    return false;
  }
  if (isLeaseExpiredOrInvalid(workItem.leaseExpiresAt, sqlLeaseExpired)) {
    return false;
  }
  if (
    lease.attemptCount !== undefined &&
    workItem.attemptCount !== lease.attemptCount
  ) {
    return false;
  }
  return true;
}

function mapWorkItem(row: Row): IntelligenceWorkItem {
  return {
    workItemId: requiredId(row.workItemId, 'workItemId'),
    workKey: requiredString(row.workKey, 'workKey'),
    sosReportId: requiredId(row.sosReportId, 'sosReportId'),
    statusCode: requiredString(row.statusCode, 'statusCode') as WorkItemStatus,
    attemptCount: requiredInt(row.attemptCount, 'attemptCount'),
    maxAttempts: requiredInt(row.maxAttempts, 'maxAttempts'),
    leaseToken: toSafeString(row.leaseToken),
    leaseOwner: toSafeString(row.leaseOwner),
    leaseExpiresAt: toSafeTimestamp(row.leaseExpiresAt),
    nextRetryAt: toSafeTimestamp(row.nextRetryAt),
    lastError: toSafeString(row.lastError),
    correlationId: toSafeString(row.correlationId),
    completedAt: toSafeTimestamp(row.completedAt),
    createdAt: requiredTimestamp(row.createdAt, 'createdAt'),
    updatedAt: requiredTimestamp(row.updatedAt, 'updatedAt'),
  };
}

async function mapAssessment(row: Row): Promise<IntelligenceAssessmentRecord> {
  const verification = await parseJsonField<DeterministicVerificationResult>(
    row.verificationJson,
  );
  const externalEvidence = await parseJsonField<ExternalEvidenceBundle>(
    row.externalEvidenceJson,
  );
  const spatialContext = await parseJsonField<IntelligenceSpatialContext>(
    row.spatialContextJson,
  );
  const ragCitations =
    (await parseJsonField<RagCitation[]>(row.ragCitationsJson)) ?? [];
  const aiAssessment = await parseJsonField<AiAssessmentResult>(
    row.aiAssessmentJson,
  );
  const limitations =
    (await parseJsonField<string[]>(row.limitationsJson)) ?? [];

  return {
    assessmentId: requiredId(row.assessmentId, 'assessmentId'),
    workItemId: requiredId(row.workItemId, 'workItemId'),
    sosReportId: requiredId(row.sosReportId, 'sosReportId'),
    assessmentStatus: requiredString(
      row.assessmentStatus,
      'assessmentStatus',
    ) as AssessmentStatus,
    ruleVersion: requiredString(row.ruleVersion, 'ruleVersion'),
    verification,
    externalEvidence,
    spatialContext,
    ragCitations,
    aiAssessment,
    limitations,
    modelProvider: toSafeString(row.modelProvider),
    modelName: toSafeString(row.modelName),
    assessedAt: requiredTimestamp(row.assessedAt, 'assessedAt'),
    createdAt: requiredTimestamp(row.createdAt, 'createdAt'),
    updatedAt: requiredTimestamp(row.updatedAt, 'updatedAt'),
  };
}

@Injectable()
export class OracleIntelligenceRepository implements IntelligenceRepository {
  constructor(
    private readonly pool: OraclePoolService,
    private readonly transactions: OracleTransactionService,
    private readonly spatial: SpatialService,
  ) {}

  enqueueWorkItem(
    sosReportId: number,
    correlationId: string | null,
  ): Promise<IntelligenceWorkItem> {
    const workKey = `sos-assess:${sosReportId}`;
    return this.transactions.runInTransaction(
      {
        correlationId: correlationId ?? workKey,
        module: 'INTELLIGENCE',
        operation: 'ENQUEUE_WORK_ITEM',
      },
      async (connection) => {
        const reportCheck = await connection.execute<Row>(
          REPORT_FACT_BY_ID_SQL,
          { sosReportId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        if (!reportCheck.rows?.[0]) {
          throw new NotFoundException('SOS report was not found');
        }

        await connection.execute(ENQUEUE_WORK_ITEM_SQL, {
          workKey,
          sosReportId,
          correlationId,
        });
        const selected = await connection.execute<Row>(
          WORK_ITEM_BY_KEY_SQL,
          { workKey },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const row = selected.rows?.[0];
        if (!row) {
          throw new ServiceUnavailableException(
            'Unable to retrieve enqueued intelligence work item',
          );
        }
        return mapWorkItem(row);
      },
    );
  }

  claimNextWorkItem(
    leaseOwner: string,
    leaseSeconds: number,
  ): Promise<IntelligenceWorkItem | null> {
    return this.transactions.runInTransaction(
      {
        correlationId: leaseOwner,
        module: 'INTELLIGENCE',
        operation: 'CLAIM_NEXT_WORK_ITEM',
      },
      async (connection) => {
        const candidates = await connection.execute<Row>(
          CLAIM_CANDIDATE_IDS_SQL,
          {},
          { outFormat: OUT_FORMAT_OBJECT },
        );

        for (const candidate of candidates.rows ?? []) {
          const candidateId = toSafeNumber(candidate.workItemId);
          if (candidateId === null) continue;

          const locked = await connection.execute<Row>(
            LOCK_CLAIMABLE_WORK_ITEM_SQL,
            { workItemId: candidateId },
            { outFormat: OUT_FORMAT_OBJECT },
          );
          const lockedRow = locked.rows?.[0];
          if (!lockedRow) continue;

          const leaseToken = randomUUID();
          await connection.execute(CLAIM_UPDATE_SQL, {
            workItemId: candidateId,
            leaseOwner,
            leaseToken,
            leaseSeconds,
          });

          const updated = await connection.execute<Row>(
            WORK_ITEM_BY_ID_SQL,
            { workItemId: candidateId },
            { outFormat: OUT_FORMAT_OBJECT },
          );
          return updated.rows?.[0] ? mapWorkItem(updated.rows[0]) : null;
        }

        return null;
      },
    );
  }

  claimSpecificWorkItem(
    workItemId: number,
    leaseOwner: string,
    leaseSeconds: number,
  ): Promise<IntelligenceWorkItem | null> {
    return this.transactions.runInTransaction(
      {
        correlationId: leaseOwner,
        module: 'INTELLIGENCE',
        operation: 'CLAIM_SPECIFIC_WORK_ITEM',
      },
      async (connection) => {
        const locked = await connection.execute<Row>(
          LOCK_SPECIFIC_WORK_ITEM_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const row = locked.rows?.[0];
        if (!row) {
          throw new NotFoundException('Intelligence work item was not found');
        }
        const current = mapWorkItem(row);
        if (!isClaimableSpecificRow(current, row.leaseExpired)) {
          return null;
        }

        const leaseToken = randomUUID();
        const claimRes = await connection.execute(CLAIM_SPECIFIC_UPDATE_SQL, {
          workItemId,
          leaseOwner,
          leaseToken,
          leaseSeconds,
        });
        if (claimRes.rowsAffected === 0) {
          return null;
        }

        const updated = await connection.execute<Row>(
          WORK_ITEM_BY_ID_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        return updated.rows?.[0] ? mapWorkItem(updated.rows[0]) : null;
      },
    );
  }

  renewWorkItemLease(
    workItemId: number,
    leaseToken: string,
    leaseSeconds: number,
  ): Promise<IntelligenceWorkItem> {
    return this.transactions.runInTransaction(
      {
        correlationId: `renew:${workItemId}`,
        module: 'INTELLIGENCE',
        operation: 'RENEW_WORK_ITEM_LEASE',
      },
      async (connection) => {
        const locked = await connection.execute<Row>(
          LOCK_SPECIFIC_WORK_ITEM_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const row = locked.rows?.[0];
        if (!row) {
          throw new NotFoundException('Intelligence work item was not found');
        }
        const current = mapWorkItem(row);
        if (!hasActiveLeaseMatch(current, { leaseToken }, row.leaseExpired)) {
          throw new ConflictException('STALE_OR_EXPIRED_LEASE');
        }

        const updatedRes = await connection.execute(RENEW_WORK_ITEM_LEASE_SQL, {
          workItemId,
          leaseToken,
          leaseSeconds,
        });
        if (updatedRes.rowsAffected === 0) {
          throw new ConflictException('STALE_OR_EXPIRED_LEASE');
        }

        const refreshed = await connection.execute<Row>(
          WORK_ITEM_BY_ID_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const refreshedRow = refreshed.rows?.[0];
        if (!refreshedRow) {
          throw new NotFoundException('Intelligence work item was not found');
        }
        return mapWorkItem(refreshedRow);
      },
    );
  }

  verifyActiveLease(
    workItemId: number,
    leaseToken: string,
    attemptCount?: number,
  ): Promise<IntelligenceWorkItem> {
    return this.withConnection(async (connection) => {
      const result = await connection.execute<Row>(
        VERIFY_ACTIVE_LEASE_SQL,
        { workItemId },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const row = result.rows?.[0];
      if (!row) {
        throw new NotFoundException('Intelligence work item was not found');
      }
      const workItem = mapWorkItem(row);
      if (
        !hasActiveLeaseMatch(
          workItem,
          {
            leaseToken,
            ...(attemptCount !== undefined ? { attemptCount } : {}),
          },
          row.leaseExpired,
        )
      ) {
        throw new ConflictException('STALE_OR_EXPIRED_LEASE');
      }
      return workItem;
    });
  }

  async getWorkItemContext(
    workItemId: number,
  ): Promise<IntelligenceWorkContext> {
    const { workItem, report, linkedIncident } = await this.withConnection(
      async (connection) => {
        const workResult = await connection.execute<Row>(
          WORK_ITEM_BY_ID_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const workRow = workResult.rows?.[0];
        if (!workRow) {
          throw new NotFoundException('Intelligence work item was not found');
        }
        const parsedWorkItem = mapWorkItem(workRow);

        const reportResult = await connection.execute<Row>(
          REPORT_FACT_BY_ID_SQL,
          { sosReportId: parsedWorkItem.sosReportId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const reportRow = reportResult.rows?.[0];
        if (!reportRow) {
          throw new NotFoundException('Associated SOS report was not found');
        }

        const descriptionText = await readTextField(reportRow.description);
        const parsedReport: IntelligenceReportFact = {
          sosReportId: requiredId(reportRow.sosReportId, 'sosReportId'),
          sosReference: requiredString(reportRow.sosReference, 'sosReference'),
          emergencyType: requiredString(
            reportRow.emergencyType,
            'emergencyType',
          ),
          peopleCount: requiredInt(reportRow.peopleCount, 'peopleCount'),
          description: descriptionText ? descriptionText.trim() || null : null,
          statusCode: requiredString(reportRow.statusCode, 'statusCode'),
          reportedAt: toSafeTimestamp(reportRow.reportedAt),
          receivedAt: toSafeTimestamp(reportRow.receivedAt),
          gpsAccuracyMeters: toSafeNumber(reportRow.gpsAccuracyMeters),
          connectivityCode: toSafeString(reportRow.connectivityCode),
          transportCode: toSafeString(reportRow.transportCode),
          latitude: toSafeNumber(reportRow.latitude),
          longitude: toSafeNumber(reportRow.longitude),
          barangayId: toSafeNumber(reportRow.barangayId),
          barangayDisplayName: toSafeString(reportRow.barangayDisplayName),
          districtNo: toSafeNumber(reportRow.districtNo),
        };

        const linkResult = await connection.execute<Row>(
          LINKED_INCIDENT_BY_REPORT_SQL,
          { sosReportId: parsedReport.sosReportId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const linkRow = linkResult.rows?.[0];
        const parsedLinked: IntelligenceLinkedIncident | null = linkRow
          ? {
              incidentId: requiredId(linkRow.incidentId, 'incidentId'),
              incidentReference: requiredString(
                linkRow.incidentReference,
                'incidentReference',
              ),
              incidentTypeCode: requiredString(
                linkRow.incidentTypeCode,
                'incidentTypeCode',
              ),
              statusCode: requiredString(linkRow.statusCode, 'statusCode'),
              priorityCode: requiredString(
                linkRow.priorityCode,
                'priorityCode',
              ),
              title: requiredString(linkRow.title, 'title'),
              linkType: requiredString(linkRow.linkType, 'linkType'),
            }
          : null;

        return {
          workItem: parsedWorkItem,
          report: parsedReport,
          linkedIncident: parsedLinked,
        };
      },
    );

    const spatialContext = await this.buildSpatialContext(report, linkedIncident);
    return {
      workItem,
      report,
      linkedIncident,
      spatialContext,
    };
  }

  getReportCoordinates(sosReportId: number): Promise<{
    sosReportId: number;
    latitude: number | null;
    longitude: number | null;
    emergencyType: string;
  } | null> {
    return this.withConnection(async (connection) => {
      const result = await connection.execute<Row>(
        REPORT_FACT_BY_ID_SQL,
        { sosReportId },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const row = result.rows?.[0];
      if (!row) return null;
      return {
        sosReportId: requiredId(row.sosReportId, 'sosReportId'),
        latitude: toSafeNumber(row.latitude),
        longitude: toSafeNumber(row.longitude),
        emergencyType: requiredString(row.emergencyType, 'emergencyType'),
      };
    });
  }

  async upsertKnowledgeChunks(
    chunks: UpsertKnowledgeChunkInput[],
  ): Promise<UpsertKnowledgeResult> {
    if (chunks.length === 0) {
      return {
        upsertedDocuments: 0,
        upsertedChunks: 0,
        embeddingModels: [],
        embeddingDimensions: [],
      };
    }

    const incomingModels = new Set<string>();
    const incomingDims = new Set<number>();
    const incomingChunkKeys = new Set<string>();
    for (const chunk of chunks) {
      const model = chunk.embeddingModel.trim();
      if (!model) {
        throw new BadRequestException(
          `Knowledge chunk ${chunk.chunkKey} must include embeddingModel`,
        );
      }
      if (
        !Array.isArray(chunk.embedding) ||
        chunk.embedding.length === 0 ||
        chunk.embedding.some((value) => !Number.isFinite(value))
      ) {
        throw new BadRequestException(
          `Knowledge chunk ${chunk.chunkKey} has an invalid embedding vector`,
        );
      }
      incomingModels.add(model);
      incomingDims.add(chunk.embedding.length);
      incomingChunkKeys.add(chunk.chunkKey);
    }

    if (incomingModels.size > 1 || incomingDims.size > 1) {
      throw new ConflictException(
        'Knowledge upsert batch must use a single consistent embeddingModel and vector dimension',
      );
    }

    const [batchModel] = [...incomingModels];
    const [batchDimensions] = [...incomingDims];

    return this.transactions.runInTransaction(
      {
        correlationId: 'knowledge-upsert',
        module: 'INTELLIGENCE',
        operation: 'UPSERT_KNOWLEDGE_CHUNKS',
      },
      async (connection) => {
        const existingModelsRes = await connection.execute<Row>(
          ACTIVE_KNOWLEDGE_CHUNK_MODELS_SQL,
          {},
          { outFormat: OUT_FORMAT_OBJECT },
        );
        for (const existingRow of existingModelsRes.rows ?? []) {
          const existingKey = toSafeString(existingRow.chunkKey);
          if (existingKey && incomingChunkKeys.has(existingKey)) {
            continue;
          }
          const existingModel = toSafeString(existingRow.embeddingModel);
          const existingDims = toSafeNumber(existingRow.embeddingDimensions);
          if (
            (existingModel && existingModel !== batchModel) ||
            (existingDims !== null && existingDims !== batchDimensions)
          ) {
            throw new ConflictException(
              `Incompatible active knowledge embedding model/dimensions (${existingModel ?? 'unknown'}/${existingDims ?? 'unknown'}) cannot be mixed with ${batchModel}/${batchDimensions}`,
            );
          }
        }

        const byDocument = new Map<string, UpsertKnowledgeChunkInput[]>();
        for (const chunk of chunks) {
          const list = byDocument.get(chunk.documentKey) ?? [];
          list.push(chunk);
          byDocument.set(chunk.documentKey, list);
        }

        const models = new Set<string>();
        const dims = new Set<number>();
        let upsertedDocuments = 0;
        let upsertedChunks = 0;

        for (const [documentKey, docChunks] of byDocument.entries()) {
          const lead = docChunks[0];
          const documentHash =
            lead.documentContentHash ??
            sha256Hex(
              `${lead.title}\n${lead.categoryCode}\n${lead.versionTag}\n${docChunks.map((c) => c.contentHash ?? sha256Hex(c.text)).join(':')}`,
            );

          await connection.execute(UPSERT_KNOWLEDGE_DOC_SQL, {
            documentKey,
            title: lead.title,
            categoryCode: lead.categoryCode,
            sourceName: lead.sourceName,
            sourceUrl: lead.sourceUrl,
            versionTag: lead.versionTag,
            contentHash: documentHash,
          });

          const docRowResult = await connection.execute<Row>(
            SELECT_KNOWLEDGE_DOC_ID_SQL,
            { documentKey },
            { outFormat: OUT_FORMAT_OBJECT },
          );
          const docIdRow = docRowResult.rows?.[0];
          if (!docIdRow) {
            throw new ServiceUnavailableException(
              `Oracle failed to return DOCUMENT_ID for ${documentKey}`,
            );
          }
          const documentId = requiredId(docIdRow.documentId, 'documentId');
          upsertedDocuments += 1;

          for (const chunk of docChunks) {
            const contentHash = chunk.contentHash ?? sha256Hex(chunk.text);
            const dimensions = chunk.embedding.length;
            const embeddingJson = JSON.stringify(chunk.embedding);
            const embeddingModel = chunk.embeddingModel.trim();
            models.add(embeddingModel);
            dims.add(dimensions);

            const existingChunk = await connection.execute<Row>(
              LOCK_KNOWLEDGE_CHUNK_SQL,
              { chunkKey: chunk.chunkKey },
              { outFormat: OUT_FORMAT_OBJECT },
            );
            const row = existingChunk.rows?.[0];

            if (row) {
              const sameContent =
                toSafeString(row.contentHash) === contentHash &&
                toSafeNumber(row.embeddingDimensions) === dimensions &&
                toSafeString(row.embeddingModel) === embeddingModel &&
                toSafeNumber(row.hasEmbedding) === 1;
              if (!sameContent) {
                await connection.execute(UPDATE_KNOWLEDGE_CHUNK_SQL, {
                  chunkId: requiredId(row.chunkId, 'chunkId'),
                  documentId,
                  chunkIndex: chunk.chunkIndex,
                  chunkText: clobBind(chunk.text),
                  contentHash,
                  embeddingJson: clobBind(embeddingJson),
                  dimensions,
                  embeddingModel,
                });
              }
            } else {
              await connection.execute(INSERT_KNOWLEDGE_CHUNK_SQL, {
                documentId,
                chunkKey: chunk.chunkKey,
                chunkIndex: chunk.chunkIndex,
                chunkText: clobBind(chunk.text),
                contentHash,
                embeddingJson: clobBind(embeddingJson),
                dimensions,
                embeddingModel,
              });
            }
            upsertedChunks += 1;
          }
        }

        return {
          upsertedDocuments,
          upsertedChunks,
          embeddingModels: [...models],
          embeddingDimensions: [...dims],
        };
      },
    );
  }

  searchKnowledgeVectors(
    queryVector: number[],
    dimensions: number,
    embeddingModel: string | null,
    categoryCode: KnowledgeCategoryCode | null,
    topK: number,
  ): Promise<{
    citations: RagCitation[];
    embeddedChunkCount: number;
    storedDimensions: number | null;
    storedModels: string[];
    droppedWeakCount: number;
  }> {
    return this.withConnection(async (connection) => {
      const normalizedModel = embeddingModel?.trim() || null;
      const statsResult = await connection.execute<Row>(
        KNOWLEDGE_VECTOR_STATS_SQL,
        {},
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const statsRows = statsResult.rows ?? [];
      let embeddedChunkCount = 0;
      const storedModelsSet = new Set<string>();
      const storedDimsSet = new Set<number>();
      for (const row of statsRows) {
        embeddedChunkCount += toSafeNumber(row.embeddedCount) ?? 0;
        const model = toSafeString(row.embeddingModel);
        if (model) storedModelsSet.add(model);
        const dim = toSafeNumber(row.storedDimensions);
        if (dim !== null) storedDimsSet.add(dim);
      }

      const storedModels = [...storedModelsSet];
      const matchingModelRow = normalizedModel
        ? statsRows.find(
            (row) => toSafeString(row.embeddingModel) === normalizedModel,
          )
        : undefined;
      const storedDimensions = matchingModelRow
        ? toSafeNumber(matchingModelRow.storedDimensions)
        : storedDimsSet.has(dimensions)
          ? dimensions
          : ([...storedDimsSet][0] ?? null);

      if (
        embeddedChunkCount === 0 ||
        (storedModels.length > 0 &&
          normalizedModel !== null &&
          !storedModels.includes(normalizedModel)) ||
        (storedDimensions !== null && storedDimensions !== dimensions)
      ) {
        return {
          citations: [],
          embeddedChunkCount,
          storedDimensions,
          storedModels,
          droppedWeakCount: 0,
        };
      }

      const result = await connection.execute<Row>(
        SEARCH_KNOWLEDGE_VECTORS_SQL,
        {
          queryVector: clobBind(JSON.stringify(queryVector)),
          dimensions,
          embeddingModel: normalizedModel,
          categoryCode,
          topK,
        },
        { outFormat: OUT_FORMAT_OBJECT },
      );

      const citations: RagCitation[] = [];
      let droppedWeakCount = 0;
      for (const row of result.rows ?? []) {
        const distance = toSafeNumber(row.distance) ?? 1;
        if (distance > RAG_MAX_COSINE_DISTANCE) {
          droppedWeakCount += 1;
          continue;
        }
        const chunkText = (await readTextField(row.chunkText)) ?? '';
        const sourceName = requiredString(row.sourceName, 'sourceName');
        const rawCategory = requiredString(row.categoryCode, 'categoryCode');
        const category: KnowledgeCategoryCode = isKnowledgeCategoryCode(
          rawCategory,
        )
          ? rawCategory
          : 'GENERAL';

        citations.push({
          chunkId: requiredId(row.chunkId, 'chunkId'),
          chunkKey: requiredString(row.chunkKey, 'chunkKey'),
          chunkIndex: requiredInt(row.chunkIndex, 'chunkIndex'),
          chunkText,
          documentId: requiredId(row.documentId, 'documentId'),
          documentKey: requiredString(row.documentKey, 'documentKey'),
          title: requiredString(row.title, 'title'),
          categoryCode: category,
          sourceName,
          sourceUrl: toSafeString(row.sourceUrl),
          versionTag: requiredString(row.versionTag, 'versionTag'),
          distance,
          similarityScore: Math.max(0, Math.min(1, 1 - distance)),
          embeddingModel: toSafeString(row.embeddingModel),
          embeddingDimensions: requiredId(
            row.embeddingDimensions,
            'embeddingDimensions',
          ),
          matchQuality: classifyRagMatchQuality(distance),
          isAcademicAdaptation: /academic adaptation/i.test(sourceName),
        });
      }

      return {
        citations,
        embeddedChunkCount,
        storedDimensions,
        storedModels,
        droppedWeakCount,
      };
    });
  }

  completeAssessment(
    workItemId: number,
    input: CompleteAssessmentInput,
    lease?: WorkItemLeaseClaim,
  ): Promise<CompleteAssessmentResult> {
    return this.transactions.runInTransaction(
      {
        correlationId: `work:${workItemId}`,
        module: 'INTELLIGENCE',
        operation: 'COMPLETE_ASSESSMENT',
      },
      async (connection) => {
        const workResult = await connection.execute<Row>(
          LOCK_SPECIFIC_WORK_ITEM_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const workRow = workResult.rows?.[0];
        if (!workRow) {
          throw new NotFoundException('Intelligence work item was not found');
        }
        const currentWorkItem = mapWorkItem(workRow);

        if (currentWorkItem.statusCode === 'COMPLETED') {
          const existingResult = await connection.execute<Row>(
            ASSESSMENT_BY_WORK_ITEM_SQL,
            { workItemId },
            { outFormat: OUT_FORMAT_OBJECT },
          );
          const existingRow = existingResult.rows?.[0];
          const canDeduplicate =
            existingRow !== undefined &&
            (!lease ||
              (lease.attemptCount !== undefined &&
                currentWorkItem.attemptCount === lease.attemptCount));
          if (canDeduplicate && existingRow) {
            return {
              assessment: await mapAssessment(existingRow),
              workItem: currentWorkItem,
              deduplicated: true,
            };
          }
          if (lease) {
            throw new ConflictException('STALE_WORKER_COMPLETION');
          }
        } else if (
          lease &&
          !hasActiveLeaseMatch(currentWorkItem, lease, workRow.leaseExpired)
        ) {
          throw new ConflictException('STALE_WORKER_COMPLETION');
        }

        const existingAssessment = await connection.execute<Row>(
          LOCK_ASSESSMENT_BY_WORK_ITEM_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const assessmentRow = existingAssessment.rows?.[0];
        const assessedAtDate = new Date(input.assessedAt);
        const safeAssessedAt = Number.isFinite(assessedAtDate.getTime())
          ? assessedAtDate
          : new Date();

        const commonBinds = {
          assessmentStatus: input.assessmentStatus,
          ruleVersion: input.ruleVersion,
          verificationJson: clobBind(JSON.stringify(input.verification)),
          externalEvidenceJson: clobBind(JSON.stringify(input.externalEvidence)),
          spatialContextJson: clobBind(JSON.stringify(input.spatialContext)),
          ragCitationsJson: clobBind(JSON.stringify(input.ragCitations)),
          aiAssessmentJson: clobBind(JSON.stringify(input.aiAssessment)),
          limitationsJson: clobBind(JSON.stringify(input.limitations)),
          modelProvider: input.modelProvider,
          modelName: input.modelName,
          assessedAt: safeAssessedAt,
        };

        if (assessmentRow) {
          await connection.execute(UPDATE_ASSESSMENT_SQL, {
            assessmentId: requiredId(assessmentRow.assessmentId, 'assessmentId'),
            ...commonBinds,
          });
        } else {
          await connection.execute(INSERT_ASSESSMENT_SQL, {
            workItemId,
            sosReportId: currentWorkItem.sosReportId,
            ...commonBinds,
          });
        }

        if (lease) {
          const completeRes = await connection.execute(
            COMPLETE_WORK_ITEM_WITH_LEASE_SQL,
            {
              workItemId,
              leaseToken: lease.leaseToken,
              attemptCount: lease.attemptCount ?? null,
            },
          );
          if (completeRes.rowsAffected === 0) {
            throw new ConflictException('STALE_WORKER_COMPLETION');
          }
        } else {
          await connection.execute(COMPLETE_WORK_ITEM_SQL, { workItemId });
        }

        const [savedAssessmentRes, savedWorkRes] = await Promise.all([
          connection.execute<Row>(
            ASSESSMENT_BY_WORK_ITEM_SQL,
            { workItemId },
            { outFormat: OUT_FORMAT_OBJECT },
          ),
          connection.execute<Row>(
            WORK_ITEM_BY_ID_SQL,
            { workItemId },
            { outFormat: OUT_FORMAT_OBJECT },
          ),
        ]);

        const savedAssessmentRow = savedAssessmentRes.rows?.[0];
        const savedWorkRow = savedWorkRes.rows?.[0];
        if (!savedAssessmentRow || !savedWorkRow) {
          throw new ServiceUnavailableException(
            'Oracle failed to return completed intelligence assessment',
          );
        }

        return {
          assessment: await mapAssessment(savedAssessmentRow),
          workItem: mapWorkItem(savedWorkRow),
          deduplicated: false,
        };
      },
    );
  }

  failWorkItem(
    workItemId: number,
    errorMessage: string,
    retryable: boolean,
    lease?: WorkItemLeaseClaim,
  ): Promise<IntelligenceWorkItem> {
    const safeError = errorMessage.trim().slice(0, 1000) || 'Unknown intelligence pipeline failure';
    return this.transactions.runInTransaction(
      {
        correlationId: `fail:${workItemId}`,
        module: 'INTELLIGENCE',
        operation: 'FAIL_WORK_ITEM',
      },
      async (connection) => {
        const locked = await connection.execute<Row>(
          LOCK_SPECIFIC_WORK_ITEM_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const row = locked.rows?.[0];
        if (!row) {
          throw new NotFoundException('Intelligence work item was not found');
        }
        const current = mapWorkItem(row);
        if (lease) {
          if (!hasActiveLeaseMatch(current, lease, row.leaseExpired)) {
            throw new ConflictException('STALE_WORKER_FAILURE');
          }
        } else if (current.statusCode === 'COMPLETED') {
          return current;
        }

        const shouldRetry =
          retryable && current.attemptCount < current.maxAttempts;
        if (shouldRetry) {
          const backoffSeconds = Math.min(
            300,
            15 * 2 ** Math.max(0, current.attemptCount - 1),
          );
          if (lease) {
            const failRes = await connection.execute(
              FAIL_WORK_ITEM_RETRYABLE_WITH_LEASE_SQL,
              {
                workItemId,
                backoffSeconds,
                errorMessage: safeError,
                leaseToken: lease.leaseToken,
                attemptCount: lease.attemptCount ?? null,
              },
            );
            if (failRes.rowsAffected === 0) {
              throw new ConflictException('STALE_WORKER_FAILURE');
            }
          } else {
            await connection.execute(FAIL_WORK_ITEM_RETRYABLE_SQL, {
              workItemId,
              backoffSeconds,
              errorMessage: safeError,
            });
          }
        } else if (lease) {
          const failRes = await connection.execute(
            FAIL_WORK_ITEM_TERMINAL_WITH_LEASE_SQL,
            {
              workItemId,
              errorMessage: safeError,
              leaseToken: lease.leaseToken,
              attemptCount: lease.attemptCount ?? null,
            },
          );
          if (failRes.rowsAffected === 0) {
            throw new ConflictException('STALE_WORKER_FAILURE');
          }
        } else {
          await connection.execute(FAIL_WORK_ITEM_TERMINAL_SQL, {
            workItemId,
            errorMessage: safeError,
          });
        }

        const updated = await connection.execute<Row>(
          WORK_ITEM_BY_ID_SQL,
          { workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        return updated.rows?.[0] ? mapWorkItem(updated.rows[0]) : current;
      },
    );
  }

  findAssessmentByReportId(
    sosReportId: number,
  ): Promise<ReportIntelligenceResponse | null> {
    return this.withConnection(async (connection) => {
      const reportRes = await connection.execute<Row>(
        REPORT_FACT_BY_ID_SQL,
        { sosReportId },
        { outFormat: OUT_FORMAT_OBJECT },
      );
      const reportRow = reportRes.rows?.[0];
      if (!reportRow) return null;

      const sosReference = requiredString(reportRow.sosReference, 'sosReference');
      const sosStatus = requiredString(reportRow.statusCode, 'statusCode');

      const [workRes, assessmentRes] = await Promise.all([
        connection.execute<Row>(
          WORK_ITEM_BY_REPORT_ID_SQL,
          { sosReportId },
          { outFormat: OUT_FORMAT_OBJECT },
        ),
        connection.execute<Row>(
          ASSESSMENT_BY_REPORT_ID_SQL,
          { sosReportId },
          { outFormat: OUT_FORMAT_OBJECT },
        ),
      ]);

      const workItem = workRes.rows?.[0] ? mapWorkItem(workRes.rows[0]) : null;
      const assessment = assessmentRes.rows?.[0]
        ? await mapAssessment(assessmentRes.rows[0])
        : null;

      return {
        sosReportId,
        sosReference,
        sosStatus,
        status: assessment
          ? assessment.assessmentStatus
          : workItem
            ? workItem.statusCode
            : 'NOT_QUEUED',
        workItem,
        assessment,
      };
    });
  }

  retryByReportId(
    sosReportId: number,
    correlationId: string | null,
  ): Promise<IntelligenceWorkItem> {
    const workKey = `sos-assess:${sosReportId}`;
    return this.transactions.runInTransaction(
      {
        correlationId: correlationId ?? workKey,
        module: 'INTELLIGENCE',
        operation: 'RETRY_WORK_ITEM',
      },
      async (connection) => {
        const reportRes = await connection.execute<Row>(
          REPORT_FACT_BY_ID_SQL,
          { sosReportId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        if (!reportRes.rows?.[0]) {
          throw new NotFoundException('SOS report was not found');
        }

        await connection.execute(ENQUEUE_WORK_ITEM_SQL, {
          workKey,
          sosReportId,
          correlationId,
        });

        const existingRes = await connection.execute<Row>(
          WORK_ITEM_BY_KEY_SQL,
          { workKey },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const row = existingRes.rows?.[0];
        if (!row) {
          throw new ServiceUnavailableException(
            'Unable to retrieve intelligence work item for retry',
          );
        }
        const workItem = mapWorkItem(row);

        const locked = await connection.execute<Row>(
          LOCK_SPECIFIC_WORK_ITEM_SQL,
          { workItemId: workItem.workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        const lockedItem = locked.rows?.[0] ? mapWorkItem(locked.rows[0]) : workItem;
        const hasActiveLease =
          lockedItem.statusCode === 'PROCESSING' &&
          !isLeaseExpiredOrInvalid(
            lockedItem.leaseExpiresAt,
            locked.rows?.[0]?.leaseExpired,
          );

        if (lockedItem.statusCode !== 'PENDING' && !hasActiveLease) {
          await connection.execute(RESET_WORK_ITEM_PENDING_SQL, {
            workItemId: lockedItem.workItemId,
            correlationId,
          });
        }

        const updated = await connection.execute<Row>(
          WORK_ITEM_BY_ID_SQL,
          { workItemId: lockedItem.workItemId },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        return updated.rows?.[0] ? mapWorkItem(updated.rows[0]) : lockedItem;
      },
    );
  }

  private async buildSpatialContext(
    report: IntelligenceReportFact,
    linkedIncident: IntelligenceLinkedIncident | null,
  ): Promise<IntelligenceSpatialContext> {
    const capabilityFilter =
      EMERGENCY_TO_CAPABILITY[report.emergencyType.toUpperCase()] ?? null;
    const limitations: string[] = [];

    if (
      report.latitude === null ||
      report.longitude === null ||
      !Number.isFinite(report.latitude) ||
      !Number.isFinite(report.longitude)
    ) {
      return {
        queryMode: 'COORDINATES_MISSING',
        barangayResolution: {
          matchStatus: 'NO_MATCH',
          barangayId: report.barangayId,
          barangayDisplayName: report.barangayDisplayName,
          districtNo: report.districtNo,
        },
        nearbyReportCount: 0,
        nearbyReports: [],
        nearbyIncidents: [],
        suitableTeams: [],
        teamCapabilityFilter: capabilityFilter,
        teamFilterFallbackUsed: false,
        nearbyHospitals: [],
        suitableEvacuationCenters: [],
        limitations: ['SOS report is missing coordinates for Spatial queries.'],
      };
    }

    const latitude = report.latitude;
    const longitude = report.longitude;

    const [barangayResolution, rawNearbyReports, nearbyIncidents] =
      await Promise.all([
        this.spatial.resolveBarangay({ latitude, longitude }),
        this.spatial.nearbyReports({
          latitude,
          longitude,
          radiusMeters: 1000,
          minutes: 120,
        }),
        this.spatial.nearbyIncidents({
          latitude,
          longitude,
          radiusMeters: 1500,
        }),
      ]);

    const nearbyReports: NearbyReport[] = rawNearbyReports
      .filter((entry) => entry.sosReportId !== report.sosReportId)
      .slice(0, 10);

    if (barangayResolution.matchStatus === 'NO_BOUNDARY_DATA') {
      limitations.push(
        'BARANGAY_BOUNDARIES table is unseeded (NO_BOUNDARY_DATA).',
      );
    }

    let queryMode: IntelligenceSpatialContext['queryMode'] =
      'REPORT_COORDINATES_SPATIAL';
    let suitableTeams: SuitableTeam[] = [];
    let nearbyHospitals: NearbyHospital[] = [];
    let suitableEvacuationCenters: SuitableEvacuationCenter[] = [];
    let teamFilterFallbackUsed = false;

    if (linkedIncident) {
      try {
        const [teams, hospitals, evacCenters] = await Promise.all([
          this.spatial.suitableTeams({
            incidentId: linkedIncident.incidentId,
            ...(capabilityFilter ? { capabilityCode: capabilityFilter } : {}),
            limit: 5,
          }),
          this.spatial.nearbyHospitals({
            incidentId: linkedIncident.incidentId,
            limit: 5,
          }),
          this.spatial.suitableEvacuationCenters({
            incidentId: linkedIncident.incidentId,
            requiredCapacity: report.peopleCount,
            limit: 5,
          }),
        ]);
        suitableTeams = teams;
        nearbyHospitals = hospitals;
        suitableEvacuationCenters = evacCenters;
        queryMode = 'LINKED_INCIDENT_SPATIAL';

        if (suitableTeams.length === 0 && capabilityFilter) {
          suitableTeams = await this.spatial.suitableTeams({
            incidentId: linkedIncident.incidentId,
            limit: 5,
          });
          if (suitableTeams.length > 0) {
            teamFilterFallbackUsed = true;
            limitations.push(
              `No idle active team held capability ${capabilityFilter}; returned nearest general active eligible teams.`,
            );
          }
        }
      } catch {
        limitations.push(
          'Linked incident lacked Spatial point geometry; queried candidate assets from SOS report coordinates.',
        );
      }
    }

    if (queryMode !== 'LINKED_INCIDENT_SPATIAL') {
      const pointResult = await this.queryCandidatesFromPoint(
        latitude,
        longitude,
        capabilityFilter,
        report.peopleCount,
        5,
      );
      suitableTeams = pointResult.suitableTeams;
      nearbyHospitals = pointResult.nearbyHospitals;
      suitableEvacuationCenters = pointResult.suitableEvacuationCenters;
      teamFilterFallbackUsed = pointResult.teamFilterFallbackUsed;
      if (teamFilterFallbackUsed && capabilityFilter) {
        limitations.push(
          `No idle active team held capability ${capabilityFilter}; returned nearest general active eligible teams.`,
        );
      }
    }

    if (suitableEvacuationCenters.some((c) => c.operationalValuesSynthetic)) {
      limitations.push(
        'One or more evacuation center occupancy figures carry operationalValuesSynthetic=true.',
      );
    }

    return {
      queryMode,
      barangayResolution,
      nearbyReportCount: nearbyReports.length,
      nearbyReports,
      nearbyIncidents: nearbyIncidents.slice(0, 5),
      suitableTeams,
      teamCapabilityFilter: capabilityFilter,
      teamFilterFallbackUsed,
      nearbyHospitals,
      suitableEvacuationCenters,
      limitations,
    };
  }

  private queryCandidatesFromPoint(
    latitude: number,
    longitude: number,
    capabilityCode: string | null,
    requiredCapacity: number,
    limit: number,
  ): Promise<{
    suitableTeams: SuitableTeam[];
    nearbyHospitals: NearbyHospital[];
    suitableEvacuationCenters: SuitableEvacuationCenter[];
    teamFilterFallbackUsed: boolean;
  }> {
    return this.withConnection(async (connection) => {
      const batch = nnParams(limit);
      const [teamResult, hospitalResult, evacResult] = await Promise.all([
        connection.execute<Row>(
          POINT_SUITABLE_TEAMS_SQL,
          {
            latitude,
            longitude,
            capabilityCode,
            nnParams: batch,
            limit,
          },
          { outFormat: OUT_FORMAT_OBJECT },
        ),
        connection.execute<Row>(
          POINT_HOSPITAL_CANDIDATES_SQL,
          {
            latitude,
            longitude,
            nnParams: batch,
            limit,
          },
          { outFormat: OUT_FORMAT_OBJECT },
        ),
        connection.execute<Row>(
          POINT_EVACUATION_SQL,
          {
            latitude,
            longitude,
            requiredCapacity,
            nnParams: batch,
            limit,
          },
          { outFormat: OUT_FORMAT_OBJECT },
        ),
      ]);

      let teamRows = teamResult.rows ?? [];
      let teamFilterFallbackUsed = false;
      if (teamRows.length === 0 && capabilityCode !== null) {
        const fallbackRes = await connection.execute<Row>(
          POINT_SUITABLE_TEAMS_SQL,
          {
            latitude,
            longitude,
            capabilityCode: null,
            nnParams: batch,
            limit,
          },
          { outFormat: OUT_FORMAT_OBJECT },
        );
        if ((fallbackRes.rows ?? []).length > 0) {
          teamRows = fallbackRes.rows ?? [];
          teamFilterFallbackUsed = true;
        }
      }

      const suitableTeams: SuitableTeam[] = teamRows.map((row) => ({
        teamId: requiredId(row.teamId, 'teamId'),
        teamCode: requiredString(row.teamCode, 'teamCode'),
        teamName: requiredString(row.teamName, 'teamName'),
        statusCode: requiredString(row.statusCode, 'statusCode'),
        distanceMeters: toSafeNumber(row.distanceMeters) ?? 0,
        availableResponderCount:
          toSafeNumber(row.availableResponderCount) ?? 0,
        capabilityCode: toSafeString(row.capabilityCode),
      }));

      const nearbyHospitals: NearbyHospital[] = (
        hospitalResult.rows ?? []
      ).map((row) => ({
        hospitalId: requiredId(row.hospitalId, 'hospitalId'),
        hospitalCode: requiredString(row.hospitalCode, 'hospitalCode'),
        hospitalName: requiredString(row.hospitalName, 'hospitalName'),
        ownershipCode: requiredString(row.ownershipCode, 'ownershipCode'),
        addressText: requiredString(row.addressText, 'addressText'),
        barangayDisplayName: toSafeString(row.barangayDisplayName),
        distanceMeters: toSafeNumber(row.distanceMeters) ?? 0,
      }));

      const suitableEvacuationCenters: SuitableEvacuationCenter[] = (
        evacResult.rows ?? []
      ).map((row) => {
        const syntheticRaw = toSafeString(row.operationalValuesSynthetic)
          ?.trim()
          .toUpperCase();
        return {
          evacuationCenterId: requiredId(
            row.evacuationCenterId,
            'evacuationCenterId',
          ),
          centerCode: requiredString(row.centerCode, 'centerCode'),
          centerName: requiredString(row.centerName, 'centerName'),
          statusCode: requiredString(row.statusCode, 'statusCode'),
          capacity: toSafeNumber(row.capacity) ?? 0,
          occupiedCapacity: toSafeNumber(row.occupiedCapacity) ?? 0,
          availableCapacity: toSafeNumber(row.availableCapacity) ?? 0,
          addressText: requiredString(row.addressText, 'addressText'),
          barangayDisplayName: toSafeString(row.barangayDisplayName),
          operationalValuesSynthetic:
            syntheticRaw === 'Y' || syntheticRaw === 'TRUE',
          distanceMeters: toSafeNumber(row.distanceMeters) ?? 0,
        };
      });

      return {
        suitableTeams,
        nearbyHospitals,
        suitableEvacuationCenters,
        teamFilterFallbackUsed,
      };
    });
  }

  private async withConnection<T>(
    operation: (connection: OracleConnection) => Promise<T>,
  ): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      return await operation(connection);
    } finally {
      try {
        await connection.close();
      } catch {
        // Release failure must not override the read outcome.
      }
    }
  }
}
