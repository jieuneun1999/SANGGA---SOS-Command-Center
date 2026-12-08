import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { CommonModule } from '../common/common.module.js';
import { OracleModule } from '../oracle/oracle.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { SpatialModule } from '../spatial/spatial.module.js';
import { AiAssessmentService } from './ai-assessment.service.js';
import { DeterministicVerificationService } from './deterministic-verification.service.js';
import { EmbeddingService } from './embedding.service.js';
import { ExternalEvidenceService } from './external-evidence.service.js';
import { IntelligenceIntegrationController } from './intelligence-integration.controller.js';
import {
  IntelligenceAdminController,
  IntelligenceController,
} from './intelligence.controller.js';
import { IntelligenceService } from './intelligence.service.js';
import {
  INTELLIGENCE_FETCH,
  INTELLIGENCE_REPOSITORY,
} from './intelligence.types.js';
import { OracleIntelligenceRepository } from './oracle-intelligence.repository.js';
import { ServiceTokenGuard } from './service-token.guard.js';

@Module({
  imports: [
    CommonModule,
    OracleModule,
    AuthModule,
    SpatialModule,
    RealtimeModule,
  ],
  controllers: [
    IntelligenceController,
    IntelligenceAdminController,
    IntelligenceIntegrationController,
  ],
  providers: [
    {
      provide: INTELLIGENCE_FETCH,
      useValue: globalThis.fetch,
    },
    ServiceTokenGuard,
    DeterministicVerificationService,
    ExternalEvidenceService,
    EmbeddingService,
    AiAssessmentService,
    OracleIntelligenceRepository,
    {
      provide: INTELLIGENCE_REPOSITORY,
      useExisting: OracleIntelligenceRepository,
    },
    IntelligenceService,
  ],
  exports: [
    IntelligenceService,
    INTELLIGENCE_REPOSITORY,
    DeterministicVerificationService,
    ExternalEvidenceService,
    EmbeddingService,
    AiAssessmentService,
  ],
})
export class IntelligenceModule {}
