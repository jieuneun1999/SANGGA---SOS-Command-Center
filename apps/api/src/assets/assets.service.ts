import { Inject, Injectable } from '@nestjs/common';

import { ASSETS_REPOSITORY } from './assets.types.js';
import type {
  AssetQuery,
  AssetsRepository,
  EvacuationCenterAsset,
  HospitalAsset,
  ResponderAsset,
  TeamAsset,
  VehicleAsset,
} from './assets.types.js';

@Injectable()
export class AssetsService {
  constructor(
    @Inject(ASSETS_REPOSITORY) private readonly repository: AssetsRepository,
  ) {}

  listTeams(query?: AssetQuery): Promise<TeamAsset[]> {
    return this.repository.listTeams(query);
  }

  listResponders(query?: AssetQuery): Promise<ResponderAsset[]> {
    return this.repository.listResponders(query);
  }

  listVehicles(query?: AssetQuery): Promise<VehicleAsset[]> {
    return this.repository.listVehicles(query);
  }

  listEvacuationCenters(query?: AssetQuery): Promise<EvacuationCenterAsset[]> {
    return this.repository.listEvacuationCenters(query);
  }

  listHospitals(query?: AssetQuery): Promise<HospitalAsset[]> {
    return this.repository.listHospitals(query);
  }
}
