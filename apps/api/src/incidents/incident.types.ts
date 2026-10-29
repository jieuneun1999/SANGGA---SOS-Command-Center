import type { OracleConnection } from '../oracle-feasibility.service.js';

export const INCIDENT_LINK_TYPES = ['PRIMARY', 'RELATED', 'DUPLICATE'] as const;
export type IncidentLinkType = (typeof INCIDENT_LINK_TYPES)[number];

export const INCIDENT_PRIORITY_CODES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type IncidentPriorityCode = (typeof INCIDENT_PRIORITY_CODES)[number];

export const INCIDENT_STATUS_CODES = [
  'OPEN',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
] as const;
export type IncidentStatusCode = (typeof INCIDENT_STATUS_CODES)[number];

export interface IncidentCoordinates {
  latitude: number | null;
  longitude: number | null;
}

export interface IncidentListItem {
  incidentId: number;
  incidentReference: string;
  incidentTypeCode: string;
  incidentTypeLabel: string | null;
  title: string;
  summary: string | null;
  statusCode: string;
  statusLabel: string | null;
  priorityCode: string;
  priorityLabel: string | null;
  coordinates: IncidentCoordinates;
  barangayId: number | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
  openedAt: string | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  linkedReportCount: number;
  linkedReportIds: number[];
  activeDispatchCount: number;
  latestStatusChangeAt: string | null;
}

export interface IncidentLinkedReport {
  sosReportId: number;
  sosReference: string;
  clientReportId: string | null;
  emergencyType: string;
  statusCode: string;
  peopleCount: number | null;
  description: string | null;
  reportedAt: string | null;
  receivedAt: string | null;
  coordinates: IncidentCoordinates;
  barangayId: number | null;
  barangayDisplayName: string | null;
  linkType: string;
  linkedAt: string | null;
  linkedByUserId: number | null;
}

export interface IncidentTimelineEntry {
  eventId: number;
  eventType: 'STATUS' | 'AUDIT';
  actionType: string;
  statusCode: string | null;
  priorStatusCode: string | null;
  occurredAt: string | null;
  actorUserId: number | null;
  actorUsername: string | null;
  reason: string | null;
  correlationId: string | null;
}

export interface IncidentDetail extends IncidentListItem {
  linkedReports: IncidentLinkedReport[];
  timeline: IncidentTimelineEntry[];
}

export interface IncidentTimelineResponse {
  incidentId: number;
  incidentReference: string;
  timeline: IncidentTimelineEntry[];
}

export interface CreateFromReportInput {
  sosReportId: number;
  title: string;
  summary: string | null;
  priorityCode: IncidentPriorityCode;
}

export interface LinkReportInput {
  sosReportId: number;
  linkType: IncidentLinkType;
}

export interface SetPriorityInput {
  priorityCode: IncidentPriorityCode;
}

export interface TransitionStatusInput {
  statusCode: IncidentStatusCode;
  changeReason: string | null;
}

export interface IncidentRepository {
  list(): Promise<IncidentListItem[]>;
  findById(incidentId: number): Promise<IncidentDetail | null>;
  getTimeline(incidentId: number): Promise<IncidentTimelineResponse | null>;
  createFromReport(
    connection: OracleConnection,
    input: CreateFromReportInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<IncidentDetail>;
  linkReport(
    connection: OracleConnection,
    incidentId: number,
    input: LinkReportInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<IncidentDetail>;
  setPriority(
    connection: OracleConnection,
    incidentId: number,
    input: SetPriorityInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<IncidentDetail>;
  transitionStatus(
    connection: OracleConnection,
    incidentId: number,
    input: TransitionStatusInput,
    actorUserId: number,
    correlationId: string,
  ): Promise<IncidentDetail>;
}

export const INCIDENT_REPOSITORY = Symbol('INCIDENT_REPOSITORY');
