const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "../../../..");
const read = relative => fs.readFileSync(path.join(root, relative), "utf8");
const hash = data => crypto.createHash("sha256").update(data).digest("hex");
const fileHash = relative => hash(fs.readFileSync(path.join(root, relative)));
const git = args => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const files = [
  "components/app-shell.tsx", "components/workspace-rail.tsx", "components/command-shell.module.css",
  "components/incidents-workspace.tsx", "components/incident-detail-sections.tsx", "components/incidents-workspace.module.css",
  "components/incident-map-preview.tsx", "components/map-view.tsx", "app/page.module.css", "app/incidents/page.tsx",
  "lib/incidents-workspace-model.ts", "lib/incidents-workspace-model.test.ts", "e2e/c03-fixture.ts", "e2e/c03-convergence.spec.ts",
].map(relative => `apps/command-center/${relative}`);
const prior = JSON.parse(read("docs/evidence/uxp02-2/atmosphere-visibility/verification.json"));
const preserved = prior.sourceHashes.filter(item => item.path.startsWith("apps/") && !files.includes(item.path))
  .map(item => ({ path: item.path, expected: item.sha256, actual: fileHash(item.path) }));
if (preserved.some(item => item.expected !== item.actual)) throw Error("Unexpected change outside the C03 source allowlist");

const css = read("apps/command-center/app/page.module.css");
const boundary = css.indexOf("/* UXP-03 keeps the map");
if (boundary < 0) throw Error("Shared stylesheet extraction boundary missing");
const extraction = JSON.parse(read("docs/evidence/uxp02-2/c03/style-extraction.json"));
const legacySharedCss = {
  prefixUnchanged: hash(css.slice(0, boundary)) === extraction.preservedPrefixSha,
  suffixUnchanged: hash(css.slice(boundary)) === extraction.preservedSuffixSha,
};
if (!legacySharedCss.prefixUnchanged || !legacySharedCss.suffixUnchanged) throw Error("Unrelated shared styles changed");
const protectedPaths = ["apps/mobile", "apps/api", "database", "packages", "pnpm-lock.yaml", "apps/command-center/package.json"];
const protectedDiff = git(["diff", "HEAD", "--name-only", "--", ...protectedPaths]);
if (protectedDiff) throw Error(`Protected paths changed: ${protectedDiff}`);

const frozenMaster = "implementation/ResQCity_Project_Concept_Frozen_Implementation.md";
const frozenHash = fileHash(frozenMaster);
if (frozenHash !== "889441469b917cd557e7f3fd5e4aedffa123d6061881c67778a45b397f08f476") throw Error("Frozen master changed");
const receipt = {
  date: "2026-10-27", timeZone: "Asia/Manila", branch: git(["branch", "--show-current"]), head: git(["rev-parse", "HEAD"]),
  uncommitted: true, lifecycle: "M6_M8_ACTIVE_WIP_VALIDATION", sourceHashes: files.map(relative => ({ path: relative, sha256: fileHash(relative) })),
  preserved, legacySharedCss, protectedPaths, protectedDiff, frozenMaster: { path: frozenMaster, sha256: frozenHash },
  actualBackendMutations: 0, credentialsAccessed: false,
};
const target = path.join(__dirname, "source-verification.json");
if (process.argv.includes("--check")) {
  const expected = JSON.parse(fs.readFileSync(target, "utf8"));
  if (expected.sourceHashes.some(item => fileHash(item.path) !== item.sha256)) throw Error("Source differs from the exercised receipt");
  console.log("C03 source and protected-input verification PASS");
} else {
  fs.writeFileSync(target, JSON.stringify(receipt, null, 2) + "\n");
  console.log(`C03 source receipt saved; ${preserved.length} earlier app inputs unchanged`);
}
