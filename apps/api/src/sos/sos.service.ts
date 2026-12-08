import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import type { CitizenReportStatusResponse } from './citizen-status.projection.js';
import { SOS_PUBLISHER, SOS_REPOSITORY } from './sos.tokens.js';
import type { SosPayload } from './sos.contract.js';
import type {
  RealtimePublisher,
  SosReport,
  SosRepository,
} from './sos.types.js';

function sanitizeReportForRealtime(report: SosReport): SosReport {
  const { trackingToken: _trackingToken, ...safeReport } = report;
  return safeReport;
}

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
      await this.publisher.publish(
        'sos.created',
        sanitizeReportForRealtime(result.report),
      );
    }

    return result.report;
  }

  async acknowledge(sosReportId: number, actorUserId: number): Promise<SosReport> {
    if (!Number.isSafeInteger(actorUserId) || actorUserId <= 0) {
      throw new UnauthorizedException('Authentication is required');
    }
    const report = await this.repository.markVerified(sosReportId, actorUserId);
    const safeReport = sanitizeReportForRealtime(report);
    await this.publisher.publish('sos.updated', safeReport);
    return safeReport;
  }

  async getCitizenStatus(
    sosReportId: number,
    trackingToken: string,
  ): Promise<CitizenReportStatusResponse> {
    if (!this.repository.getCitizenStatus) {
      throw new ServiceUnavailableException(
        'Citizen report status lookup is unavailable',
      );
    }
    return this.repository.getCitizenStatus(sosReportId, trackingToken);
  }
}
