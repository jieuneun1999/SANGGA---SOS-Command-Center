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

import {
  isPlainObject,
  parsePositiveIntId,
  validateClaimWorkItemPayload,
  validateFailWorkItemPayload,
  validateRagQueryPayload,
  validateRenewLeasePayload,
  validateUpsertKnowledgePayload,
  type IntelligenceValidationResult,
} from './intelligence.contract.js';
import { IntelligenceService } from './intelligence.service.js';
import { ServiceTokenGuard } from './service-token.guard.js';

function requireWorkItemId(raw: string): number {
  const id = parsePositiveIntId(raw);
  if (id === null) {
    throw new BadRequestException({
      message: 'workItemId must be a positive safe integer',
    });
  }
  return id;
}

function requireValid<T>(
  result: IntelligenceValidationResult<T>,
  label: string,
): T {
  if (!result.success) {
    throw new BadRequestException({
      message: label,
      errors: result.errors,
    });
  }
  return result.data;
}

function assertOptionalObjectBody(body: unknown): void {
  if (body !== undefined && !isPlainObject(body)) {
    throw new BadRequestException({
      message: 'Request body must be a JSON object',
    });
  }
}

@Controller('api/integration/intelligence')
@UseGuards(ServiceTokenGuard)
export class IntelligenceIntegrationController {
  constructor(private readonly service: IntelligenceService) {}

  @Post('claim')
  @HttpCode(HttpStatus.OK)
  claim(@Body() body: unknown) {
    const input = requireValid(
      validateClaimWorkItemPayload(body),
      'Invalid claim payload',
    );
    return this.service.claimWorkItem(input);
  }

  @Post('work/:workItemId/renew-lease')
  @HttpCode(HttpStatus.OK)
  renewLease(@Param('workItemId') workItemId: string, @Body() body: unknown) {
    const input = requireValid(
      validateRenewLeasePayload(body),
      'Invalid renew-lease payload',
    );
    return this.service.renewWorkItemLease(
      requireWorkItemId(workItemId),
      input,
    );
  }

  @Get('work/:workItemId/context')
  getContext(@Param('workItemId') workItemId: string) {
    return this.service.getWorkItemContext(requireWorkItemId(workItemId));
  }

  @Post('work/:workItemId/verify')
  @HttpCode(HttpStatus.OK)
  verify(@Param('workItemId') workItemId: string, @Body() body: unknown) {
    assertOptionalObjectBody(body);
    return this.service.verifyWorkItem(requireWorkItemId(workItemId), body);
  }

  @Post('work/:workItemId/external-evidence')
  @HttpCode(HttpStatus.OK)
  externalEvidence(
    @Param('workItemId') workItemId: string,
    @Body() body: unknown,
  ) {
    assertOptionalObjectBody(body);
    return this.service.fetchExternalEvidenceForWorkItem(
      requireWorkItemId(workItemId),
      body,
    );
  }

  @Post('work/:workItemId/rag')
  @HttpCode(HttpStatus.OK)
  rag(@Param('workItemId') workItemId: string, @Body() body: unknown) {
    const input = requireValid(
      validateRagQueryPayload(body),
      'Invalid RAG query payload',
    );
    return this.service.searchRagForWorkItem(
      requireWorkItemId(workItemId),
      input,
    );
  }

  @Post('work/:workItemId/ai-assess')
  @HttpCode(HttpStatus.OK)
  aiAssess(@Param('workItemId') workItemId: string, @Body() body: unknown) {
    assertOptionalObjectBody(body);
    return this.service.runAiAssessmentForWorkItem(
      requireWorkItemId(workItemId),
      body,
    );
  }

  @Post('work/:workItemId/result')
  @HttpCode(HttpStatus.OK)
  completeResult(
    @Param('workItemId') workItemId: string,
    @Body() body: unknown,
  ) {
    assertOptionalObjectBody(body);
    return this.service.completeWorkItemResult(
      requireWorkItemId(workItemId),
      body,
    );
  }

  @Post('work/:workItemId/fail')
  @HttpCode(HttpStatus.OK)
  fail(@Param('workItemId') workItemId: string, @Body() body: unknown) {
    const input = requireValid(
      validateFailWorkItemPayload(body),
      'Invalid fail payload',
    );
    return this.service.failWorkItem(requireWorkItemId(workItemId), input);
  }

  @Get('knowledge/corpus')
  getCorpus() {
    return this.service.getCorpusPayload();
  }

  @Post('knowledge/upsert')
  @HttpCode(HttpStatus.OK)
  upsertKnowledge(@Body() body: unknown) {
    const chunks = requireValid(
      validateUpsertKnowledgePayload(body),
      'Invalid knowledge upsert payload',
    );
    return this.service.upsertKnowledgeChunks(chunks);
  }
}
