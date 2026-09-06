import { Controller, Get, InternalServerErrorException } from '@nestjs/common';

import { OperationsService } from './operations.service.js';

@Controller('api/operations')
export class OperationsController {
  constructor(private readonly service: OperationsService) {}

  @Get('snapshot')
  async snapshot() {
    try {
      return await this.service.getSnapshot();
    } catch {
      throw new InternalServerErrorException(
        'Unable to load the operational snapshot',
      );
    }
  }
}
