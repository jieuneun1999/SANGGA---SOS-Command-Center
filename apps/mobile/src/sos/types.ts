export const SOS_EMERGENCY_TYPES = [
  'FIRE',
  'FLOOD',
  'MEDICAL',
  'TRAPPED',
  'SUPPLIES',
  'OTHER',
] as const;

export type SosEmergencyType = (typeof SOS_EMERGENCY_TYPES)[number];

export interface SosPayload {
  clientReportId: string;
  emergencyType: string;
  peopleCount: number;
  reportedAt: string;
  latitude: number;
  longitude: number;
  gpsAccuracyMeters?: number;
  description?: string;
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
}

export interface QueueTransportError extends Error {
  retriable?: boolean;
  code?: string;
}
