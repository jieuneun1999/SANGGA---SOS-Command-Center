import type { OracleConnection } from '../oracle-feasibility.service.js';

export interface AssetCoordinates {
  latitude: number | null;
  longitude: number | null;
}

export interface AssetQuery {
  availableOnly?: boolean;
  capabilityCode?: string;
  statusCode?: string;
  teamId?: number;
}

export interface TeamAsset {
  teamId: number;
  teamCode: string;
  teamName: string;
  statusCode: string;
  statusLabel: string | null;
  baseLocation: AssetCoordinates;
  activeDispatchCount: number;
  activeDispatchId: number | null;
  activeDispatchReference: string | null;
  responderCount: number;
  availableResponderCount: number;
  capabilityCount: number;
  assignedVehicleId: number | null;
  assignedVehicleCode: string | null;
}

export interface ResponderCapability {
  capabilityCode: string;
  capabilityLabel: string | null;
  proficiencyLevel: number | null;
  certifiedAt: string | null;
  expiresAt: string | null;
}

export interface ResponderAsset {
  responderId: number;
  responderCode: string;
  displayName: string;
  userId: number | null;
  teamId: number | null;
  teamCode: string | null;
  teamName: string | null;
  statusCode: string;
  statusLabel: string | null;
  contactNumber: string | null;
  activeDispatchId: number | null;
  activeDispatchReference: string | null;
  capabilities: ResponderCapability[];
}

export interface VehicleAsset {
  vehicleId: number;
  vehicleCode: string;
  vehicleType: string;
  plateNumber: string;
  teamId: number | null;
  teamCode: string | null;
  teamName: string | null;
  statusCode: string;
  statusLabel: string | null;
  capacity: number;
  currentLocation: AssetCoordinates;
  activeDispatchId: number | null;
  activeDispatchReference: string | null;
}

export interface EvacuationCenterAsset {
  evacuationCenterId: number;
  centerCode: string;
  centerName: string;
  statusCode: string;
  statusLabel: string | null;
  capacity: number;
  occupiedCapacity: number;
  availableCapacity: number;
  location: AssetCoordinates;
  addressText: string;
  contactNumber: string | null;
  barangayId: number | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
  publicSiteId: number | null;
  operationalValuesSynthetic: boolean;
}

export interface HospitalAsset {
  hospitalId: number;
  hospitalCode: string;
  hospitalName: string;
  ownershipCode: string;
  addressText: string;
  barangayId: number | null;
  barangayDisplayName: string | null;
  districtNo: number | null;
  location: AssetCoordinates;
  contactText: string | null;
  isActive: boolean;
}

export interface AssetsRepository {
  listTeams(query?: AssetQuery): Promise<TeamAsset[]>;
  listResponders(query?: AssetQuery): Promise<ResponderAsset[]>;
  listVehicles(query?: AssetQuery): Promise<VehicleAsset[]>;
  listEvacuationCenters(query?: AssetQuery): Promise<EvacuationCenterAsset[]>;
  listHospitals(query?: AssetQuery): Promise<HospitalAsset[]>;
}

export const ASSETS_REPOSITORY = Symbol('ASSETS_REPOSITORY');

export type AssetReadConnection = OracleConnection;
