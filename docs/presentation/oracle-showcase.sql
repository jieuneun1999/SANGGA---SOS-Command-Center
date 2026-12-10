-- =====================================================================
-- SANGGA / ResQCity: Oracle showcase worksheet (read-only)
-- Connection: ResQCity_Local_Existing (localhost:1521 / FREEPDB1, RESQCITY_APP)
--
-- How to use in SQL Developer:
--   * Put the cursor inside ONE query and press Ctrl+Enter (Run Statement).
--   * Results appear in the "Query Result" tab below.
-- Every query here only READS data. Nothing is changed.
-- =====================================================================


-- 1. THE SCHEMA AT A GLANCE: every table and how many rows it holds
SELECT table_name, num_rows
FROM   user_tables
WHERE  table_name NOT LIKE 'MDRT%' AND table_name NOT LIKE 'RESQCITY_M0%'
ORDER  BY table_name;


-- 2. INCIDENTS BY STATUS AND PRIORITY (what the Overview tab summarizes)
SELECT status_code, priority_code, COUNT(*) AS incidents
FROM   incidents
GROUP  BY status_code, priority_code
ORDER  BY status_code, priority_code;


-- 3. FROM CITIZEN SOS TO INCIDENT: each incident and the SOS report(s) behind it
SELECT i.incident_reference, i.incident_type_code, i.status_code AS incident_status,
       s.sos_reference, s.emergency_type, s.people_count, s.status_code AS sos_status,
       l.link_type, l.linked_at
FROM   incidents i
JOIN   incident_report_links l ON l.incident_id = i.incident_id
JOIN   sos_reports s           ON s.sos_report_id = l.sos_report_id
ORDER  BY l.linked_at DESC
FETCH FIRST 20 ROWS ONLY;


-- 4. AUDIT TRAIL: every incident status change, who made it, and why
--    (reverts show up as "Reverted: <reason>")
SELECT i.incident_reference, h.prior_status_code, h.status_code,
       u.display_name AS changed_by, u.role_code, h.change_reason, h.changed_at
FROM   incident_status_history h
JOIN   incidents i ON i.incident_id = h.incident_id
LEFT JOIN users u ON u.user_id = h.changed_by_user_id
ORDER  BY h.changed_at DESC
FETCH FIRST 25 ROWS ONLY;


-- 5. DISPATCH LIFECYCLE: team, status and the time of each step
SELECT d.dispatch_reference, i.incident_reference, t.team_name, d.status_code,
       d.requested_at, d.approved_at, d.departed_at, d.arrived_at, d.completed_at
FROM   dispatches d
JOIN   incidents i            ON i.incident_id = d.incident_id
LEFT JOIN responder_teams t   ON t.team_id = d.team_id
ORDER  BY d.requested_at DESC
FETCH FIRST 20 ROWS ONLY;


-- 6. ORACLE SPATIAL: the 5 nearest hospitals to the most recent incident (km)
SELECT h.hospital_name, h.address_text,
       ROUND(SDO_GEOM.SDO_DISTANCE(h.location, i.location, 0.005, 'unit=KM'), 2) AS distance_km
FROM   hospitals h,
       (SELECT location FROM incidents ORDER BY created_at DESC FETCH FIRST 1 ROW ONLY) i
WHERE  h.is_active = 'Y'
ORDER  BY distance_km
FETCH FIRST 5 ROWS ONLY;


-- 7. ORACLE SPATIAL: response teams ranked by distance to the most recent incident
SELECT t.team_code, t.team_name, t.status_code,
       ROUND(SDO_GEOM.SDO_DISTANCE(t.location, i.location, 0.005, 'unit=KM'), 2) AS distance_km
FROM   responder_teams t,
       (SELECT location FROM incidents ORDER BY created_at DESC FETCH FIRST 1 ROW ONLY) i
WHERE  t.location IS NOT NULL
ORDER  BY distance_km
FETCH FIRST 10 ROWS ONLY;


-- 8. EVACUATION CENTERS: capacity and current occupancy
SELECT center_name, status_code, capacity, occupied_capacity,
       ROUND(100 * occupied_capacity / NULLIF(capacity, 0), 1) AS percent_full
FROM   evacuation_centers
ORDER  BY percent_full DESC NULLS LAST
FETCH FIRST 15 ROWS ONLY;


-- 9. ORACLE AI VECTOR SEARCH: the RAG knowledge base (embedded chunks)
SELECT d.title, d.source_name, c.chunk_index, c.embedding_model,
       c.embedding_dimensions, DBMS_LOB.SUBSTR(c.chunk_text, 120, 1) AS preview
FROM   knowledge_chunks c
JOIN   knowledge_documents d ON d.document_id = c.document_id
ORDER  BY d.title, c.chunk_index;


-- 10. ORACLE AI VECTOR SEARCH: chunks most similar to chunk #1 (cosine distance)
SELECT c.chunk_key, ROUND(VECTOR_DISTANCE(c.embedding, q.embedding, COSINE), 4) AS distance,
       DBMS_LOB.SUBSTR(c.chunk_text, 100, 1) AS preview
FROM   knowledge_chunks c,
       (SELECT embedding FROM knowledge_chunks ORDER BY chunk_id FETCH FIRST 1 ROW ONLY) q
ORDER  BY distance
FETCH FIRST 5 ROWS ONLY;


-- 11. AI ASSESSMENTS: what the AI suggested for each SOS (advisory only)
SELECT s.sos_reference, a.assessment_status, a.model_provider, a.model_name, a.assessed_at
FROM   intelligence_assessments a
JOIN   sos_reports s ON s.sos_report_id = a.sos_report_id
ORDER  BY a.assessed_at DESC NULLS LAST
FETCH FIRST 15 ROWS ONLY;


-- 12. RESOURCE STOCK: on hand, reserved for dispatches, and low-stock flag
SELECT r.resource_name, r.unit_of_measure,
       SUM(inv.quantity_on_hand) AS on_hand, SUM(inv.quantity_reserved) AS reserved,
       r.minimum_stock,
       CASE WHEN SUM(inv.quantity_on_hand) < r.minimum_stock THEN 'LOW' ELSE 'OK' END AS stock_flag
FROM   resources r
JOIN   resource_inventory inv ON inv.resource_id = r.resource_id
GROUP  BY r.resource_name, r.unit_of_measure, r.minimum_stock
ORDER  BY r.resource_name;


-- 13. RBAC: staff accounts and their roles (password hashes are never selected)
SELECT u.username, u.display_name, u.role_code, ar.label AS role_label,
       u.status_code, u.last_login_at
FROM   users u
LEFT JOIN app_roles ar ON ar.code = u.role_code
WHERE  u.role_code IN ('ADMIN', 'OPERATOR')
ORDER  BY u.role_code, u.username;


-- 14. ADMINISTRATIVE AUDIT LOG: latest actions with who did them
SELECT a.occurred_at, a.action_type, a.entity_type, a.entity_id, u.username AS actor
FROM   audit_log a
LEFT JOIN users u ON u.user_id = a.actor_user_id
ORDER  BY a.occurred_at DESC
FETCH FIRST 25 ROWS ONLY;


-- 15. BUSINESS RULES LIVE IN ORACLE: the stored PL/SQL packages
SELECT object_name, object_type, status, last_ddl_time
FROM   user_objects
WHERE  object_type IN ('PACKAGE', 'PACKAGE BODY')
ORDER  BY object_name, object_type;


-- 16. THE ADMIN-ONLY REVERT RULE inside PKG_INCIDENT (source lines)
SELECT line, text
FROM   user_source
WHERE  name = 'PKG_INCIDENT' AND type = 'PACKAGE BODY'
AND    (UPPER(text) LIKE '%REVERT%' OR text LIKE '%-2032%' OR UPPER(text) LIKE '%ADMIN%')
ORDER  BY line;
