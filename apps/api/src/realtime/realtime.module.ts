import { Module } from '@nestjs/common';

import { SOS_PUBLISHER } from '../sos/sos.tokens.js';
import { SosGateway } from '../sos/sos.gateway.js';
import { CommittedEventPublisher } from './realtime-publisher.js';
import { OPERATIONAL_EVENT_TRANSPORT } from './realtime.tokens.js';

export { OPERATIONAL_EVENT_TRANSPORT } from './realtime.tokens.js';

@Module({
  providers: [
    SosGateway,
    {
      provide: SOS_PUBLISHER,
      useExisting: SosGateway,
    },
    {
      provide: OPERATIONAL_EVENT_TRANSPORT,
      useExisting: SosGateway,
    },
    CommittedEventPublisher,
  ],
  exports: [
    SosGateway,
    SOS_PUBLISHER,
    OPERATIONAL_EVENT_TRANSPORT,
    CommittedEventPublisher,
  ],
})
export class RealtimeModule {}
