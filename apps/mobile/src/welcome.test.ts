import { describe, expect, it } from 'vitest';

import { WELCOME_SEEN_KEY, markWelcomeSeen, shouldShowWelcome, type WelcomeFlagStorage } from './welcome';

function memoryStorage(initial: Record<string, string> = {}): WelcomeFlagStorage & { values: Record<string, string> } {
  const values = { ...initial };
  return { values, getItemSync: (key) => values[key] ?? null, setItemSync: (key, value) => { values[key] = value; } };
}
const broken: WelcomeFlagStorage = {
  getItemSync: () => { throw new Error('storage unavailable'); },
  setItemSync: () => { throw new Error('storage unavailable'); },
};

describe('first-launch Welcome policy', () => {
  it('shows Welcome on the first launch and never again once seen', () => {
    const storage = memoryStorage();
    expect(shouldShowWelcome(storage)).toBe(true);
    markWelcomeSeen(storage, '2026-11-08T12:00:00.000Z');
    expect(storage.values[WELCOME_SEEN_KEY]).toBe('2026-11-08T12:00:00.000Z');
    expect(shouldShowWelcome(storage)).toBe(false);
  });

  it('never blocks SOS when storage is missing or failing', () => {
    expect(shouldShowWelcome(null)).toBe(false);
    expect(shouldShowWelcome(broken)).toBe(false);
    expect(() => markWelcomeSeen(broken, 'x')).not.toThrow();
    expect(() => markWelcomeSeen(null, 'x')).not.toThrow();
  });
});
