-- SANGGA CC105 demonstration queries. Read-only; run as RESQCITY_APP.
-- Statements are separated by "/" lines so they can be run one by one in SQL Developer or SQLcl.

-- Q1. Open SOS workload by emergency type and status (GROUP BY + conditional aggregation)
SELECT emergency_type,
       COUNT(*) AS reports,
       SUM(CASE WHEN status_code = 'RECEIVED' THEN 1 ELSE 0 END) AS awaiting_verification,
       SUM(people_count) AS people_affected
FROM sos_reports
GROUP BY emergency_type
ORDER BY reports DESC
/
-- Q2. Incidents with their linked reports and current priority (JOIN through the link table)
SELECT i.incident_reference, i.status_code, i.priority_code,
       COUNT(l.sos_report_id) AS linked_reports,
       SUM(s.people_count) AS people_affected
FROM incidents i
LEFT JOIN incident_report_links l ON l.incident_id = i.incident_id
LEFT JOIN sos_reports s ON s.sos_report_id = l.sos_report_id
GROUP BY i.incident_reference, i.status_code, i.priority_code
ORDER BY i.incident_reference
/
-- Q3. Response-time evidence: minutes from incident open to acknowledgement (date arithmetic)
SELECT incident_reference, priority_code,
       ROUND((CAST(acknowledged_at AS DATE) - CAST(opened_at AS DATE)) * 24 * 60, 1) AS minutes_to_ack
FROM incidents
WHERE acknowledged_at IS NOT NULL
ORDER BY minutes_to_ack DESC NULLS LAST
FETCH FIRST 10 ROWS ONLY
/
-- Q4. Team readiness: available responders and their capabilities (multi-table JOIN + LISTAGG)
SELECT t.team_code, t.team_name, t.status_code,
       COUNT(DISTINCT CASE WHEN r.status_code = 'AVAILABLE' THEN r.responder_id END) AS available_responders,
       LISTAGG(DISTINCT rc.capability_type_code, ', ') WITHIN GROUP (ORDER BY rc.capability_type_code) AS capabilities
FROM responder_teams t
LEFT JOIN responders r ON r.team_id = t.team_id
LEFT JOIN responder_capabilities rc ON rc.responder_id = r.responder_id
   AND (rc.expires_at IS NULL OR rc.expires_at > SYSTIMESTAMP)
GROUP BY t.team_code, t.team_name, t.status_code
ORDER BY t.team_code
/
-- Q5. Flood readiness: teams holding a current WATER_RESCUE capability (EXISTS subquery)
SELECT t.team_code, t.team_name, t.status_code
FROM responder_teams t
WHERE EXISTS (
  SELECT 1 FROM responders r
  JOIN responder_capabilities rc ON rc.responder_id = r.responder_id
  WHERE r.team_id = t.team_id
    AND rc.capability_type_code = 'WATER_RESCUE'
    AND (rc.expires_at IS NULL OR rc.expires_at > SYSTIMESTAMP))
ORDER BY t.team_code
/
-- Q6. Stock below minimum, per resource across all holders (HAVING)
SELECT r.resource_code, r.resource_name, r.unit_of_measure, r.minimum_stock,
       SUM(i.quantity_on_hand - i.quantity_reserved) AS available_total
FROM resources r
JOIN resource_inventory i ON i.resource_id = r.resource_id
WHERE r.is_active = 'Y'
GROUP BY r.resource_code, r.resource_name, r.unit_of_measure, r.minimum_stock
HAVING SUM(i.quantity_on_hand - i.quantity_reserved) < r.minimum_stock * 3
ORDER BY available_total
/
-- Q7. Stock ledger: running balance per holding from the movement history (analytic window)
SELECT m.inventory_id, m.movement_reference, m.movement_type_code, m.quantity, m.moved_at,
       SUM(CASE WHEN m.movement_type_code IN ('ISSUE', 'TRANSFER_OUT') THEN -m.quantity
                ELSE m.quantity END)
         OVER (PARTITION BY m.inventory_id ORDER BY m.moved_at, m.resource_movement_id) AS running_delta
FROM resource_movements m
ORDER BY m.inventory_id, m.moved_at
FETCH FIRST 20 ROWS ONLY
/
-- Q8. Dispatch pipeline with team, responder and vehicle (outer joins on optional assignments)
SELECT d.dispatch_reference, d.status_code, i.incident_reference, t.team_code,
       r.display_name AS responder, v.vehicle_code
FROM dispatches d
JOIN incidents i ON i.incident_id = d.incident_id
JOIN responder_teams t ON t.team_id = d.team_id
LEFT JOIN responders r ON r.responder_id = d.responder_id
LEFT JOIN vehicles v ON v.vehicle_id = d.vehicle_id
ORDER BY d.requested_at DESC
/
-- Q9. Oracle Spatial: five nearest hospitals to the most recent SOS report (SDO_NN)
SELECT h.hospital_name,
       ROUND(SDO_NN_DISTANCE(1)) AS distance_m
FROM hospitals h,
     (SELECT location FROM sos_reports ORDER BY received_at DESC FETCH FIRST 1 ROW ONLY) s
WHERE SDO_NN(h.location, s.location, 'sdo_num_res=5 unit=meter', 1) = 'TRUE'
ORDER BY distance_m
/
-- Q10. Evacuation capacity headroom with a ranking (RANK window)
SELECT center_code, center_name, capacity, occupied_capacity,
       capacity - occupied_capacity AS headroom,
       RANK() OVER (ORDER BY capacity - occupied_capacity DESC) AS headroom_rank
FROM evacuation_centers
WHERE status_code <> 'CLOSED'
ORDER BY headroom_rank
FETCH FIRST 10 ROWS ONLY
/
-- Q11. Accountability: administrative actions per actor and type (audit trail)
SELECT entity_type, action_type, COUNT(*) AS actions, MAX(occurred_at) AS last_at
FROM audit_log
GROUP BY entity_type, action_type
ORDER BY actions DESC
FETCH FIRST 15 ROWS ONLY
/
-- Q12. Incident lifecycle trail for one incident (status history in order)
SELECT h.status_code, h.prior_status_code, h.changed_at, h.change_reason
FROM incident_status_history h
WHERE h.incident_id = (SELECT MAX(incident_id) FROM incident_status_history)
ORDER BY h.changed_at
/
