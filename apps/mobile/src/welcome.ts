/**
 * First-launch Welcome policy. Bump the key version to show Welcome again after a
 * major update. Any storage failure skips Welcome: it must never stand between a
 * citizen and SOS.
 */
export const WELCOME_SEEN_KEY = 'sangga.citizen.welcome.v1';

export type WelcomeFlagStorage = {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
};

export function shouldShowWelcome(storage: WelcomeFlagStorage | null): boolean {
  if (!storage) return false;
  try {
    return storage.getItemSync(WELCOME_SEEN_KEY) === null;
  } catch {
    return false;
  }
}

export function markWelcomeSeen(storage: WelcomeFlagStorage | null, seenAt: string): void {
  try {
    storage?.setItemSync(WELCOME_SEEN_KEY, seenAt);
  } catch {
    // The flag is a convenience; a write failure only means Welcome may appear once more.
  }
}
