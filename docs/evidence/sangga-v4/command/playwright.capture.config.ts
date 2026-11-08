// Runs capture.spec.ts against an already running Command Center (SANGGA_BASE_URL).
import { defineConfig, devices } from "@playwright/test";

const base = { ...devices["Desktop Chrome"], channel: "chrome", colorScheme: "dark" as const, reducedMotion: "reduce" as const, serviceWorkers: "block" as const };

export default defineConfig({
  testDir: ".",
  testMatch: "capture.spec.ts",
  outputDir: "../../../../tmp/v4-evidence/playwright-output",
  reporter: [["list"]],
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 25_000 },
  use: { baseURL: process.env.SANGGA_BASE_URL ?? "http://localhost:3100", actionTimeout: 8_000, navigationTimeout: 60_000 },
  projects: [[1920, 1080], [1680, 945], [1440, 900], [1024, 768]].map(([width, height]) => ({
    name: `${width}x${height}`,
    use: { ...base, viewport: { width, height } },
  })),
});
