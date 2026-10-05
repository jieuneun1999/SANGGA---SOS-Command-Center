import { describe, expect, it } from 'vitest';

import { screenAfterBack, screenAfterDetailsContinue } from './screen-transitions';
import type { AppScreen } from './screen-transitions';

const backDestinations: [AppScreen, AppScreen][] = [
  ['category', 'home'],
  ['details', 'category'],
  ['review', 'details'],
  ['result', 'home'],
  ['progress', 'home'],
  ['reports', 'home'],
  ['status', 'home'],
  ['home', 'home'],
];

describe('Android Back destinations', () => {
  it.each(backDestinations)('maps %s to %s', (screen, expectedDestination) => {
    expect(screenAfterBack(screen)).toBe(expectedDestination);
  });
});

describe('SOS flow screen transitions', () => {
  it('keeps details Continue in the review step before transmission', () => {
    expect(screenAfterDetailsContinue()).toBe('review');
  });
});
