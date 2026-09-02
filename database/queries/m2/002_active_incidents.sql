-- Incidents that remain operationally active, ordered by priority and age.
SELECT INCIDENT_ID,
       INCIDENT_REFERENCE,
       INCIDENT_TYPE_CODE,
       STATUS_CODE,
       PRIORITY_CODE,
       TITLE,
       SUMMARY,
       BARANGAY_ID,
       DISTRICT_NO,
       LOCATION,
       OPENED_AT,
       ACKNOWLEDGED_AT,
       RESOLVED_AT,
       LINKED_REPORT_COUNT,
       ACTIVE_DISPATCH_COUNT,
       LATEST_STATUS_CHANGE_AT
  FROM RESQCITY_APP.V_INCIDENT_OVERVIEW
 WHERE STATUS_CODE IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS')
 ORDER BY CASE PRIORITY_CODE
            WHEN 'CRITICAL' THEN 1
            WHEN 'HIGH' THEN 2
            WHEN 'MEDIUM' THEN 3
            WHEN 'LOW' THEN 4
            ELSE 5
          END,
          OPENED_AT,
          INCIDENT_ID;
