import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{testFilePath}/{arg}{ext}",
  outputDir: "test-results",
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 25_000,
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
    },
  },
  use: {
    baseURL: "http://localhost:3100",
    actionTimeout: 5_000,
    navigationTimeout: 15_000,
    colorScheme: "dark",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "live-operations-1680",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1680, height: 945 } },
    },
    {
      name: "live-operations-1920",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1920, height: 1080 } },
    },
    {
      name: "live-operations-1366",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1366, height: 768 } },
    },
    {
      name: "live-operations-1024",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1024, height: 768 } },
    },
    {
      name: "live-operations-390",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: "pnpm exec next dev --port 3100",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
