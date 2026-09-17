import { Global, Module } from '@nestjs/common';

import { CorrelationContext } from './correlation-context.js';

@Global()
@Module({
  providers: [CorrelationContext],
  exports: [CorrelationContext],
})
export class CommonModule {}
