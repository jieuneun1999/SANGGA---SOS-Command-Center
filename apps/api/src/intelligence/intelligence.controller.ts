import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import { Role } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import {
  parsePositiveIntId,
  validateRunOncePayload,
} from './intelligence.contract.js';
import { IntelligenceService } from './intelligence.service.js';

function requireReportId(raw: string): number {
  const id = parsePositiveIntId(raw);
  if (id === null) {
    throw new BadRequestException({
      message: 'sosReportId must be a positive safe integer',
    });
  }
  return id;
}

@Controller('api/intelligence')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OPERATOR, Role.ADMIN)
export class IntelligenceController {
  constructor(private readonly service: IntelligenceService) {}

  @Get('reports/:sosReportId')
  getByReportId(@Param('sosReportId') sosReportId: string) {
    return this.service.getReportIntelligence(requireReportId(sosReportId));
  }

  @Post('reports/:sosReportId/retry')
  @HttpCode(HttpStatus.OK)
  retryByReportId(@Param('sosReportId') sosReportId: string) {
    return this.service.retryReportIntelligence(requireReportId(sosReportId));
  }

  @Post('reports/:sosReportId/run-once')
  @HttpCode(HttpStatus.OK)
  runOnce(
    @Param('sosReportId') sosReportId: string,
    @Body() body: unknown,
  ) {
    const validation = validateRunOncePayload(body);
    if (!validation.success) {
      throw new BadRequestException({
        message: 'Invalid run-once payload',
        errors: validation.errors,
      });
    }
    return this.service.runOnceDirectFallback(
      requireReportId(sosReportId),
      validation.data.force,
    );
  }
}

@Controller('api/admin/intelligence')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class IntelligenceAdminController {
  constructor(private readonly service: IntelligenceService) {}

  @Post('ingest-knowledge')
  @HttpCode(HttpStatus.OK)
  ingestKnowledge() {
    return this.service.ingestKnowledgeDirect();
  }
}
