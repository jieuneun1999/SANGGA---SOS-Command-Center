-- ResQCity Week 9. Run SELECT statements only, separately, in SQL Developer.
-- Existing RESQCITY_APP / 127.0.0.1:1521 / FREEPDB1.
-- Do not save connection passwords in this file or presentation artifacts.

-- 1. Schema / migration evidence. Expand Tables, Views, and Packages.
SELECT version, migration_name, applied_at
FROM resqcity_schema_migrations
ORDER BY version;

-- 2. Synthetic academic SOS records. No personal/device columns.
SELECT sos_reference, emergency_type, people_count, status_code, reported_at
FROM sos_reports
WHERE sos_reference LIKE 'SIM-%'
ORDER BY sos_report_id
FETCH FIRST 8 ROWS ONLY;

-- 3. Explicit report-to-incident relationship.
SELECT i.incident_reference, s.sos_reference, s.emergency_type,
       s.status_code AS report_status, i.status_code AS incident_status,
       l.link_type
FROM incident_report_links l
JOIN incidents i ON i.incident_id = l.incident_id
JOIN sos_reports s ON s.sos_report_id = l.sos_report_id
WHERE s.sos_reference LIKE 'SIM-%'
ORDER BY i.incident_id, l.sos_report_id
FETCH FIRST 10 ROWS ONLY;

-- 4. Inspect stored APPROVE_DISPATCH body. Never execute it.
SELECT line, text FROM user_source
WHERE name = 'PKG_DISPATCH' AND type = 'PACKAGE BODY'
AND line BETWEEN
 (SELECT MIN(line) FROM user_source WHERE name='PKG_DISPATCH' AND type='PACKAGE BODY' AND UPPER(text) LIKE '%PROCEDURE APPROVE_DISPATCH(%')
 AND (SELECT MIN(line) FROM user_source WHERE name='PKG_DISPATCH' AND type='PACKAGE BODY' AND UPPER(text) LIKE '%END APPROVE_DISPATCH;%')
ORDER BY line;

-- Optional fifth proof. Proximity infrastructure does not mean road routing.
SELECT i.table_name, i.index_name, i.status, i.domidx_status, m.srid
FROM user_indexes i
JOIN user_sdo_geom_metadata m ON m.table_name = i.table_name
WHERE i.index_type = 'DOMAIN'
ORDER BY i.table_name;
