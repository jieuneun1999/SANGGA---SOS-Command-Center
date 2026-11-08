import type { WelcomeFlagStorage } from './welcome';

/** Native: expo-sqlite's synchronous key-value store, separate from the SOS queue database. */
export function welcomeStorage(): WelcomeFlagStorage | null {
  try {
    // Loaded on demand so test runners that import App never load the native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Storage } = require('expo-sqlite/kv-store') as { Storage: WelcomeFlagStorage };
    return Storage;
  } catch {
    return null;
  }
}
