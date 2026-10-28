"""Verify reviewed checkpoint paths and source hashes without printing file contents."""

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
EVIDENCE = Path(__file__).resolve().parent


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def verify():
    manifest = json.loads((EVIDENCE / "publication-files.json").read_text(encoding="utf-8"))
    paths = manifest["paths"]
    assert len(paths) == len(set(paths)), "Duplicate publication path"
    staged = git("diff", "--cached", "--name-only", "-z").decode().strip("\0").split("\0")
    staged = [path for path in staged if path]
    issues = []
    for path in paths:
        if path.startswith("/") or ".." in Path(path).parts:
            issues.append({"path": path, "kind": "unsafe-path"})
            continue
        if any(part in {"node_modules", ".next", "tmp", ".expo", "test-results"} for part in Path(path).parts):
            issues.append({"path": path, "kind": "generated-path"})
        if Path(path).name.startswith(".env"):
            issues.append({"path": path, "kind": "environment-file"})
        data = git("show", f":{path}") if path in staged else (ROOT / path).read_bytes()
        if len(data) > 10 * 1024 * 1024:
            issues.append({"path": path, "kind": "oversized-file"})
        if Path(path).suffix.lower() in {".png", ".jpg", ".webp"}:
            continue
        text = data.decode("utf-8-sig")
        patterns = {
            "private-key": r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY",
            "github-token": r"gh[pousr]_[A-Za-z0-9_]{20,}",
            "jwt": r"eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
        }
        for kind, pattern in patterns.items():
            if re.search(pattern, text):
                issues.append({"path": path, "kind": kind})
    expected = paths
    if "--source-stage" in sys.argv:
        expected = [path for path in paths if path.startswith("apps/command-center/")]
    elif "--docs-stage" in sys.argv:
        expected = [path for path in paths if not path.startswith("apps/command-center/")]
    if staged and set(staged) != set(expected):
        issues.append({"kind": "staging-manifest-mismatch", "extra": sorted(set(staged) - set(expected)), "missing": sorted(set(expected) - set(staged))})
    source = json.loads((EVIDENCE / "source-inventory.json").read_text(encoding="utf-8"))
    for entry in source["files"]:
        data = git("show", f':{entry["path"]}') if staged else (ROOT / entry["path"]).read_bytes()
        if hashlib.sha256(data).hexdigest() != entry["sha256"]:
            issues.append({"path": entry["path"], "kind": "source-drift"})
    print(json.dumps({"status": "FAIL" if issues else "PASS", "reviewedPaths": len(paths), "expectedStagePaths": len(expected), "stagedPaths": len(staged), "sourceFiles": len(source["files"]), "issues": issues}, indent=2))
    if issues:
        raise SystemExit(1)


if __name__ == "__main__":
    verify()
