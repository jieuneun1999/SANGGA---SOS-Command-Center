SELECT d.dispatch_reference, i.incident_reference, d.status_code
FROM dispatches d
JOIN incidents i ON i.incident_id = d.incident_id
WHERE d.dispatch_reference LIKE 'SIM-%'
ORDER BY d.dispatch_id
FETCH FIRST 15 ROWS ONLY;