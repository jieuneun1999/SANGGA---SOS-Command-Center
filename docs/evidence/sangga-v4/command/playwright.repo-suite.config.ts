// Runs the repository's own e2e suite unchanged against an already running build
// (SANGGA_BASE_URL), replacing only the pnpm dev-server launch, which is unavailable here.
import base from "../../../../apps/command-center/playwright.config";

export default {
  ...base,
  testDir: "../../../../apps/command-center/e2e",
  outputDir: "../../../../tmp/v4-evidence/repo-suite-output",
  reporter: [["list"]],
  webServer: undefined,
  use: { ...base.use, baseURL: process.env.SANGGA_BASE_URL ?? "http://127.0.0.1:4402" },
};
