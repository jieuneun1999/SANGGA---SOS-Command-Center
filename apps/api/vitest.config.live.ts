import { defineConfig } from 'vitest/config';

/**
 * The live M8 gate is deliberately opt-in.  Keeping a separate include list
 * prevents a normal unit/e2e invocation from opening Oracle or mutating the
 * synthetic test fixture boundary.
 */
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    root: './',
    include: ['test/live/*.live.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    fileParallelism: false,
    maxWorkers: 1,
    hookTimeout: 120_000,
    testTimeout: 120_000,
  },
});
