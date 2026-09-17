import { afterEach, describe, expect, it } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';

import { SOS_PUBLISHER } from '../sos/sos.tokens.js';
import { SosGateway } from '../sos/sos.gateway.js';
import { CommittedEventPublisher } from './realtime-publisher.js';
import {
  OPERATIONAL_EVENT_TRANSPORT,
  RealtimeModule,
} from './realtime.module.js';

describe('RealtimeModule provider wiring', () => {
  let moduleRef: TestingModule | undefined;

  afterEach(async () => {
    await moduleRef?.close();
    moduleRef = undefined;
  });

  it('exports one existing Socket.IO gateway for SOS and committed operational events', async () => {
    moduleRef = await Test.createTestingModule({
      imports: [RealtimeModule],
    }).compile();

    const gateway = moduleRef.get(SosGateway);
    expect(moduleRef.get(SOS_PUBLISHER)).toBe(gateway);
    expect(moduleRef.get(OPERATIONAL_EVENT_TRANSPORT)).toBe(gateway);
    expect(moduleRef.get(CommittedEventPublisher)).toBeInstanceOf(
      CommittedEventPublisher,
    );
  });
});
