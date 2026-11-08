import type { WelcomeFlagStorage } from './welcome';

/** Web: browser localStorage, matching the web SOS queue store. */
export function welcomeStorage(): WelcomeFlagStorage | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    return {
      getItemSync: (key) => storage.getItem(key),
      setItemSync: (key, value) => storage.setItem(key, value),
    };
  } catch {
    return null;
  }
}
