export const SOS_EMERGENCY_TYPES = [
  'FIRE',
  'FLOOD',
  'MEDICAL',
  'TRAPPED',
  'SUPPLIES',
  'OTHER',
] as const;

export type SosEmergencyType = (typeof SOS_EMERGENCY_TYPES)[number];

export const CITIZEN_LIFECYCLE_STAGES = [
  'RECEIVED',
  'VERIFIED',
  'DISPATCHED',
  'EN_ROUTE',
  'ON_SCENE',
  'RESOLVED',
] as const;

export type CitizenLifecycleStage = (typeof CITIZEN_LIFECYCLE_STAGES)[number];

export interface CitizenLifecycleStageEntry {
  stage: CitizenLifecycleStage;
  reached: boolean;
  reachedAt: string | null;
}

export interface CitizenReportStatusResponse {
  sosReportId: number;
  sosReference: string;
  emergencyType: string | null;
  peopleCount: number;
  reportedAt: string | null;
  receivedAt: string | null;
  currentStage: CitizenLifecycleStage;
  stages: CitizenLifecycleStageEntry[];
  updatedAt: string | null;
}

export interface SosPayload {
  clientReportId: string;
  emergencyType: string;
  peopleCount: number;
  reportedAt: string;
  latitude: number;
  longitude: number;
  gpsAccuracyMeters?: number;
  description?: string;
  trackingProof?: string;
}

export type QueueStatus = 'PENDING' | 'SENT' | 'ERROR';

export interface QueueRecord {
  clientReportId: string;
  payload: SosPayload;
  status: QueueStatus;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
  serverId?: number;
  serverReference?: string;
  errorCode?: string;
  trackingProof?: string;
  trackingToken?: string;
}

export interface QueueStore {
  savePending(record: QueueRecord): Promise<QueueRecord>;
  update(
    clientReportId: string,
    patch: Partial<QueueRecord>,
  ): Promise<QueueRecord>;
  listPending(): Promise<QueueRecord[]>;
  listAll?: () => Promise<QueueRecord[]>;
}

export interface TransportResponse {
  id: number;
  reference: string;
  trackingToken?: string;
}

export interface QueueTransportError extends Error {
  retriable?: boolean;
  code?: string;
}
