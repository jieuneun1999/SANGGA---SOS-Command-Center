import { Inject, Injectable } from '@nestjs/common';

import { SPATIAL_REPOSITORY } from './spatial.types.js';
import type {
  GeoPointQuery,
  IncidentCandidateQuery,
  NearbyIncidentsQuery,
  NearbyReportsQuery,
  SpatialRepository,
} from './spatial.types.js';

@Injectable()
export class SpatialService {
  constructor(
    @Inject(SPATIAL_REPOSITORY) private readonly repository: SpatialRepository,
  ) {}

  resolveBarangay(query: GeoPointQuery) {
    return this.repository.resolveBarangay(query);
  }

  nearbyReports(query: NearbyReportsQuery) {
    return this.repository.nearbyReports(query);
  }

  nearbyIncidents(query: NearbyIncidentsQuery) {
    return this.repository.nearbyIncidents(query);
  }

  suitableTeams(query: IncidentCandidateQuery) {
    return this.repository.suitableTeams(query);
  }

  nearbyHospitals(query: IncidentCandidateQuery) {
    return this.repository.nearbyHospitals(query);
  }

  suitableEvacuationCenters(query: IncidentCandidateQuery) {
    return this.repository.suitableEvacuationCenters(query);
  }
}
