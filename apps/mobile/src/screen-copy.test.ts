import { describe, expect, it } from 'vitest';

import { milestoneZeroScreenCopy } from './screen-copy';

describe('Milestone 0 screen copy contract', () => {
  it('exports truthful readiness copy for the mobile feasibility shell', () => {
    expect(milestoneZeroScreenCopy).toEqual({
      appName: 'ResQCity',
      title: 'Mobile shell readiness',
      statusLabel: 'Milestone 0',
      status: 'Ready for environment feasibility checks',
      scope: 'Environment feasibility check only.',
      disclaimer:
        'No live SOS submission, dispatch, Oracle data, or emergency workflow is connected.',
    });
  });
});
