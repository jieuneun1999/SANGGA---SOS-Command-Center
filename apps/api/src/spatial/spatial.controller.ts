import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';

import { Role } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  validateEvacuationCandidatesQuery,
  validateHospitalCandidatesQuery,
  validateNearbyIncidentsQuery,
  validateNearbyReportsQuery,
  validateResolveBarangayQuery,
  validateTeamCandidatesQuery,
  type SpatialValidationResult,
} from './spatial.contract.js';
import { SpatialService } from './spatial.service.js';

function requireValid<T>(result: SpatialValidationResult<T>): T {
  if (!result.success) {
    throw new BadRequestException({
      message: 'Invalid Spatial query',
      errors: result.errors,
    });
  }
  return result.data;
}

@Controller('api/spatial')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OPERATOR, Role.ADMIN)
export class SpatialController {
  constructor(private readonly service: SpatialService) {}

  @Get('resolve-barangay')
  resolveBarangay(@Query() query: Record<string, unknown>) {
    return this.service.resolveBarangay(
      requireValid(validateResolveBarangayQuery(query)),
    );
  }

  @Get('nearby-reports')
  nearbyReports(@Query() query: Record<string, unknown>) {
    return this.service.nearbyReports(
      requireValid(validateNearbyReportsQuery(query)),
    );
  }

  @Get('nearby-incidents')
  nearbyIncidents(@Query() query: Record<string, unknown>) {
    return this.service.nearbyIncidents(
      requireValid(validateNearbyIncidentsQuery(query)),
    );
  }

  @Get('teams')
  suitableTeams(@Query() query: Record<string, unknown>) {
    return this.service.suitableTeams(
      requireValid(validateTeamCandidatesQuery(query)),
    );
  }

  @Get('hospitals')
  nearbyHospitals(@Query() query: Record<string, unknown>) {
    return this.service.nearbyHospitals(
      requireValid(validateHospitalCandidatesQuery(query)),
    );
  }

  @Get('evacuation-centers')
  suitableEvacuationCenters(@Query() query: Record<string, unknown>) {
    return this.service.suitableEvacuationCenters(
      requireValid(validateEvacuationCandidatesQuery(query)),
    );
  }
}
