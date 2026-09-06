import { describe, expect, it } from 'vitest';

import { screenAfterDetailsContinue } from './screen-transitions';

describe('SOS flow screen transitions', () => {
  it('keeps details Continue in the review step before transmission', () => {
    expect(screenAfterDetailsContinue()).toBe('review');
  });
});
