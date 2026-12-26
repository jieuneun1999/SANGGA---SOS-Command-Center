import { defineConfig } from "../../../../apps/command-center/node_modules/@playwright/test";

export default defineConfig({
  testDir: "../../../../apps/command-center/e2e",
  outputDir: "../../../../tmp/uxp22/final-results",
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{testFilePath}/{arg}{ext}",
  reporter: "list",
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 25_000 },
  use: {
    baseURL: process.env.RESQCITY_REVIEW_URL ?? "http://127.0.0.1:3100",
    colorScheme: "dark",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: process.env.RESQCITY_BROWSER_EXECUTABLE,
      channel: process.env.RESQCITY_BROWSER_EXECUTABLE ? undefined : "chrome",
      args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
  },
  projects: [{ name: "live-operations-1920", use: { viewport: { width: 1920, height: 1080 } } }],
});
