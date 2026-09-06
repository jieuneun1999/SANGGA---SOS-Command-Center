import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Param,
  Post,
} from '@nestjs/common';

import { validateSosPayload } from './sos.contract.js';
import { SosService } from './sos.service.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePositiveId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

@Controller('api/sos')
export class SosController {
  constructor(private readonly service: SosService) {}

  @Post()
  async create(@Body() body: unknown) {
    const validation = validateSosPayload(body);
    if (!validation.success) {
      throw new BadRequestException({
        message: 'Invalid SOS payload',
        errors: validation.errors,
      });
    }

    try {
      return await this.service.createReport(validation.data);
    } catch {
      throw new InternalServerErrorException('Unable to persist SOS report');
    }
  }

  @Post(':sosReportId/acknowledge')
  @HttpCode(HttpStatus.OK)
  async acknowledge(
    @Param('sosReportId') sosReportId: string,
    @Body() body: unknown,
  ) {
    const id = parsePositiveId(sosReportId);
    if (id === null) {
      throw new BadRequestException({
        message: 'sosReportId must be a positive integer',
      });
    }

    let actorUserId = 0;
    if (isRecord(body) && body.actorUserId !== undefined) {
      if (
        typeof body.actorUserId !== 'number' ||
        !Number.isSafeInteger(body.actorUserId) ||
        body.actorUserId <= 0
      ) {
        throw new BadRequestException({
          message: 'actorUserId must be a positive integer',
        });
      }
      actorUserId = body.actorUserId;
    }

    try {
      return await this.service.acknowledge(id, actorUserId);
    } catch {
      throw new InternalServerErrorException(
        'Unable to acknowledge SOS report',
      );
    }
  }
}
