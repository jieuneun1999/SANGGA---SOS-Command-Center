import { describe, expect, it } from 'vitest';

import { shouldPulseTransmission } from './transmission-motion';

describe('transmission motion policy', () => {
  it.each([
    {
      name: 'allows a pulse while the app is active without reduced motion',
      reduceMotion: false,
      appIsActive: true,
      expected: true,
    },
    {
      name: 'does not pulse while reduced motion preference is unknown',
      reduceMotion: null,
      appIsActive: true,
      expected: false,
    },
    {
      name: 'does not pulse when reduced motion is requested',
      reduceMotion: true,
      appIsActive: true,
      expected: false,
    },
    {
      name: 'does not pulse while inactive without reduced motion',
      reduceMotion: false,
      appIsActive: false,
      expected: false,
    },
    {
      name: 'does not pulse while inactive when reduced motion is requested',
      reduceMotion: true,
      appIsActive: false,
      expected: false,
    },
    {
      name: 'does not pulse while inactive when reduced motion is unknown',
      reduceMotion: null,
      appIsActive: false,
      expected: false,
    },
  ])('$name', ({ reduceMotion, appIsActive, expected }) => {
    expect(shouldPulseTransmission(reduceMotion, appIsActive)).toBe(expected);
  });
});
