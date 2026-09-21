import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';

import { SOS_PUBLISHER, SOS_REPOSITORY } from './sos.tokens.js';
import type { SosPayload } from './sos.contract.js';
import type {
  RealtimePublisher,
  SosReport,
  SosRepository,
} from './sos.types.js';

@Injectable()
export class SosService {
  constructor(
    @Inject(SOS_REPOSITORY) private readonly repository: SosRepository,
    @Inject(SOS_PUBLISHER) private readonly publisher: RealtimePublisher,
  ) {}

  async createReport(input: SosPayload): Promise<SosReport> {
    const result = await this.repository.createReport(input);

    // The repository resolves only after the Oracle transaction has committed.
    // An idempotent retry is already known to the server, so it must not create
    // a second realtime alert.
    if (result.created) {
      await this.publisher.publish('sos.created', result.report);
    }

    return result.report;
  }

  async acknowledge(sosReportId: number, actorUserId: number): Promise<SosReport> {
    if (!Number.isSafeInteger(actorUserId) || actorUserId <= 0) {
      throw new UnauthorizedException('Authentication is required');
    }
    const report = await this.repository.markVerified(sosReportId, actorUserId);
    await this.publisher.publish('sos.updated', report);
    return report;
  }
}
