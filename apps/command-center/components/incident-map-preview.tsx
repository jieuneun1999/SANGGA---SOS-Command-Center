"use client";

import { memo } from "react";

import type { OperationsAlert } from "../lib/operations-types";
import type { OperationalIncident } from "../lib/operational-types";

import { MapLoader } from "./map-loader";
import type { AlertMarkerSemantics } from "./map-view";
import styles from "./incidents-workspace.module.css";

const INCIDENT_MARKER_SEMANTICS: AlertMarkerSemantics = {
  noun: "incident",
  interactive: false,
};

function hasCoordinates(
  incident: OperationalIncident,
): incident is OperationalIncident & {
  coordinates: { latitude: number; longitude: number };
} {
  return (
    incident.coordinates.latitude !== null &&
    incident.coordinates.longitude !== null &&
    Number.isFinite(incident.coordinates.latitude) &&
    Number.isFinite(incident.coordinates.longitude)
  );
}

function mapAlertForIncident(
  incident: OperationalIncident & {
    coordinates: { latitude: number; longitude: number };
  },
): OperationsAlert {
  // MapView's marker contract is report-shaped, but this adapter only carries
  // the incident's authoritative identity, type, and coordinates. MapView does
  // not consume peopleCount; NaN keeps the internal field explicitly unknown.
  return {
    id: `incident-${incident.incidentId}`,
    reference: incident.incidentReference,
    status: "VERIFIED",
    emergencyType: incident.incidentTypeCode,
    peopleCount: Number.NaN,
    latitude: incident.coordinates.latitude,
    longitude: incident.coordinates.longitude,
    description: incident.summary,
    reportedAt: incident.latestStatusChangeAt,
    receivedAt: incident.latestStatusChangeAt,
    coordinates: incident.coordinates,
  };
}

export const IncidentMapPreview = memo(function IncidentMapPreview({
  incident,
}: {
  incident: OperationalIncident;
}) {
  if (!hasCoordinates(incident)) {
    return (
      <div className={styles.incidentLocationUnavailable} role="status">
        Location unavailable for this incident.
      </div>
    );
  }

  const alert = mapAlertForIncident(incident);

  return (
    <figure className={styles.incidentMapPreview} aria-label="Incident map preview">
      <MapLoader
        alerts={[alert]}
        responders={[]}
        evacuationCenters={[]}
        hospitals={[]}
        selectedAlertId={alert.id}
        newAlertIds={[]}
        layers={{ responders: false, evacuationCenters: false, hospitals: false }}
        markerSemantics={INCIDENT_MARKER_SEMANTICS}
        presentation="preview"
      />
      <figcaption className={styles.incidentMapCaption}>
        Selected incident location
      </figcaption>
    </figure>
  );
});
