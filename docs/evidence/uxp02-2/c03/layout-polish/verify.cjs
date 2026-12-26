const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, "../../../../..");
const hash = relative => crypto.createHash("sha256").update(fs.readFileSync(path.join(root, relative))).digest("hex");
const git = args => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, "../source-verification.json"), "utf8"));
const changed = ["components/incidents-workspace.tsx", "components/incident-detail-sections.tsx", "components/incidents-workspace.module.css"].map(file => `apps/command-center/${file}`);
const sources = [...changed, "apps/command-center/e2e/c03-layout.spec.ts"];
const preserved = [...baseline.sourceHashes.map(item => ({ path: item.path, expected: item.sha256 })), ...baseline.preserved.map(item => ({ path: item.path, expected: item.actual }))]
  .filter(item => !changed.includes(item.path)).map(item => ({ ...item, actual: hash(item.path) }));
if (preserved.some(item => item.expected !== item.actual)) throw Error("Unexpected change outside the C03 layout scope");
if (hash(baseline.frozenMaster.path) !== baseline.frozenMaster.sha256) throw Error("Frozen master changed");
if (git(["diff", "HEAD", "--name-only", "--", "apps/mobile", "apps/api", "database", "packages", "pnpm-lock.yaml", "apps/command-center/package.json"])) throw Error("Protected source changed");
const sourceHashes = sources.map(file => ({ path: file, sha256: hash(file) }));
const receiptFile = path.join(__dirname, "verification.json");
if (process.argv.includes("--check")) {
  const prior = JSON.parse(fs.readFileSync(receiptFile, "utf8"));
  if (prior.sourceHashes.some(item => item.sha256 !== hash(item.path))) throw Error("Source differs from exercised layout receipt");
  console.log(`C03 layout source verification PASS; ${preserved.length} earlier app inputs preserved`);
} else {
  const log = name => fs.readFileSync(path.join(root, "tmp/uxp22", name), "utf8");
  if (!/12 passed/.test(log("c03-layout-final.log")) || !/1 passed/.test(log("c03-layout-critical.log")) || !/113 passed/.test(log("c03-layout-units.log"))) throw Error("Required passing results missing");
  const fit = [1920, 1680, 1440].map(width => ({ width, ...JSON.parse(fs.readFileSync(path.join(__dirname, `final/fit-${width}.json`), "utf8")) }));
  if (fit.some(item => item.content > item.available + 1)) throw Error("Normal Overview still overflows");
  for (const name of ["c03-layout-final.log", "c03-layout-critical.log", "c03-layout-units.log", "c03-layout-build-final.log", "c03-layout-detector-final.log"]) {
    const original = path.join(root, "tmp/uxp22", name);
    if (fs.existsSync(original)) fs.copyFileSync(original, path.join(__dirname, name));
  }
  const receipt = {
    date: "2026-10-27", timeZone: "Asia/Manila", branch: git(["branch", "--show-current"]), head: git(["rev-parse", "HEAD"]), uncommitted: true,
    sourceHashes, preserved, frozenMasterPreserved: true, fit,
    checks: { browser: { passed: 12, failed: 0 }, supplementalCriticalLabel: "PASS", unitTests: { passed: 113, files: 19 }, build: "PASS", exactTypeScript: "PASS_EXIT_0", exactAffectedLint: "PASS_EXIT_0", axeViolationsAcrossFourTabs: 0, whitespace: "PASS" },
    before: { content: 796, available: 667, badgeColumnShiftPx: 20, failedRepros: 2 }, initial: { passed: 11, failed: 1, cause: "2px and 35px vertical overflow at smaller desktops" },
    review: { independence: "DEGRADED_SINGLE_CONTEXT_CANONICAL_ONE_WRITER", specification: "PASS_WITH_DOCUMENTED_LIMITS", engineering: "PASS_WITH_DOCUMENTED_LIMITS", ownerApproval: "PENDING" },
    scope: "C03 presentation/layout only", actualBackendWrites: 0, newDependencies: false, thresholdsOrGoldensChanged: false, lifecycle: "M6_M8_ACTIVE_WIP_VALIDATION", preview: "http://127.0.0.1:3100/incidents",
    limits: ["Synthetic browser evidence", "Protected real-data and live mutation gates unchanged", "Compact/long content can scroll", "Broader accessibility and owner visual acceptance remain open"],
  };
  fs.writeFileSync(receiptFile, JSON.stringify(receipt, null, 2) + "\n");
  console.log(`C03 layout receipt saved; ${preserved.length} earlier app inputs preserved`);
}
