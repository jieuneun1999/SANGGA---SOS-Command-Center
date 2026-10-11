"""Verify source, evidence, deliverables and the exact staged checkpoint."""
from pathlib import Path
from datetime import datetime, timezone
import argparse
import ast
import hashlib
import json
import re
import subprocess
import xml.etree.ElementTree as ET
import zipfile
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent


def git(*args, input=None):
    return subprocess.check_output(["git", *args], cwd=ROOT, input=input)


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def verify_preservation():
    baseline = json.loads((HERE / "baseline.json").read_text(encoding="utf-8"))
    for name, expected in baseline["preservedLocalExperiments"].items():
        assert digest(ROOT / name) == expected, name
    assert digest(ROOT / "apps/mobile/src/theme/assets/sos-home-fidelity-candidate.png") == baseline["unusedArtworkSha256"]
    assert digest(ROOT / "implementation/ResQCity_Project_Concept_Frozen_Implementation.md") == "889441469b917cd557e7f3fd5e4aedffa123d6061881c67778a45b397f08f476"
    return True


def scan(paths):
    patterns = {
        "private-key": r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
        "github-token": r"\b(?:ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})",
        "bearer-token": r"Bearer\s+[A-Za-z0-9_\-]{20,}\.[A-Za-z0-9_\-]+",
        "signed-url": r"https?://[^\s\"<>]+[?&](?:X-Amz-Signature=|X-Amz-Credential=|X-Goog-Signature=|token=[A-Za-z0-9_-]{20,})",
        "literal-password": r"(?i)(?:password|jwt_secret|api_key)\s*[:=]\s*[\"'][^\"']{8,}[\"']",
    }
    findings = []
    for rel in paths:
        p = ROOT / rel
        assert p.is_file(), rel
        assert p.stat().st_size < 100 * 1024 * 1024, rel
        assert not any(part in {"node_modules", ".hyperframes", ".cache", "credentials", "secrets"} for part in p.parts), rel
        assert p.suffix.lower() not in {".ttf", ".log", ".env"}, rel
        if p.suffix.lower() not in {".md", ".json", ".html", ".cjs", ".mjs", ".py", ".patch", ".xml", ".tsv", ".gitattributes"}:
            continue
        text = p.read_text(encoding="utf-8-sig")
        for kind, pattern in patterns.items():
            if re.search(pattern, text):
                findings.append({"path": rel, "kind": kind})
        if p.suffix == ".json":
            json.loads(text)
        elif p.suffix == ".py":
            ast.parse(text, filename=rel)
        elif p.suffix == ".xml":
            ET.fromstring(text)
    assert not findings, findings
    return {"pathsReviewed": len(paths), "findings": findings, "scope": "Exact candidate text and path scan, not a full-history secret audit."}


def preflight():
    manifest = json.loads((HERE / "archive-manifest.json").read_text(encoding="utf-8"))
    source = json.loads((HERE / "source-checks.json").read_text(encoding="utf-8-sig"))
    assert len(source) == 5 and all(c["exitCode"] == 0 for c in source)
    serial = (HERE / "workspace-tests-serial.log").read_text(encoding="utf-8-sig")
    totals = [int(n) for n in re.findall(r"Tests\s+(\d+)\s+passed", serial)]
    assert totals == [159, 106, 61], totals
    isolated = (HERE / "api-isolated-tests.log").read_text(encoding="utf-8-sig")
    assert re.search(r"Tests\s+3\s+passed", isolated)
    movie = ROOT / "presentation/final/ResQCity_Advanced_Motion_Final_Polish.mp4"
    movie_hash = digest(movie)
    assert movie_hash == "dfdce7033226c3c80281e7b66928ccd6a79b16d1c76fd1997bf0952e8d533f90"
    ffprobe = Path("C:/Users/Papa/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin/ffprobe.exe")
    metadata = json.loads(subprocess.check_output([str(ffprobe), "-v", "error", "-show_entries", "format=duration:stream=codec_name,codec_type,width,height,r_frame_rate,nb_frames", "-of", "json", str(movie)]))
    video = next(x for x in metadata["streams"] if x["codec_type"] == "video")
    assert float(metadata["format"]["duration"]) == 98
    assert (video["width"], video["height"], video["r_frame_rate"], video["nb_frames"]) == (1920, 1080, "30/1", "2940")
    pdfs = []
    for rel, count in [("presentation/final/ResQCity_Canva_Final.pdf", 21), ("presentation/wireframes/ResQCity_Mobile_Wireframe.pdf", 1), ("presentation/wireframes/ResQCity_CommandCenter_Wireframe.pdf", 1)]:
        reader = PdfReader(ROOT / rel)
        assert not reader.is_encrypted and len(reader.pages) == count
        pdfs.append({"path": rel, "pages": count, "sha256": digest(ROOT / rel)})
    ppt = ROOT / "presentation/final/ResQCity_Canva_Final_Source.pptx"
    with zipfile.ZipFile(ppt) as package:
        assert package.testzip() is None
        slides = [p for p in package.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", p)]
        notes = [p for p in package.namelist() if re.fullmatch(r"ppt/notesSlides/notesSlide\d+\.xml", p)]
        assert len(slides) == len(notes) == 21
        for p in slides + notes:
            ET.fromstring(package.read(p))
    syntax = []
    for rel in manifest["paths"]:
        if Path(rel).suffix not in {".cjs", ".mjs"}:
            continue
        checked = subprocess.run(["node", "--check", str(ROOT / rel)], text=True, capture_output=True)
        assert checked.returncode == 0, checked.stderr
        syntax.append({"path": rel, "exitCode": 0})
    composition = ROOT / "presentation/video/brag-fluidity-2026-10-07-232101/composition"
    html = (composition / "index.html").read_text(encoding="utf-8")
    refs = sorted(set(re.findall(r"assets/[A-Za-z0-9_.-]+", html)))
    assert all((composition / name).is_file() for name in refs)
    assert len([r for r in refs if r.endswith(".ttf")]) == 2
    for body in re.findall(r"<script\b[^>]*>(.*?)</script>", html, re.S):
        if body.strip():
            checked = subprocess.run(["node", "--check", "--input-type=commonjs"], input=body, text=True, capture_output=True)
            assert checked.returncode == 0, checked.stderr
    asset_map = json.loads((HERE / "canva-asset-map.json").read_text(encoding="utf-8"))
    assert len(asset_map) == 17
    for asset in asset_map:
        assert digest(ROOT / asset["archivedPath"]) == asset["sha256"], asset["name"]
    for patch in ["q4-keyboard-experiment.patch", "visual-tolerance-experiment.patch"]:
        checked = subprocess.run(["git", "apply", "--check", "--reverse", str(HERE / patch)], cwd=ROOT, capture_output=True)
        assert checked.returncode == 0, patch
    result = {
        "packet": "RQC-CHECKPOINT-20261011", "verifiedAtUtc": datetime.now(timezone.utc).isoformat(),
        "resultState": "DEMO_READY", "scope": "Assessment archive readiness only; application remains M6_M8_ACTIVE_WIP_VALIDATION with visual acceptance open.",
        "initialWorkspaceTests": {"command": "pnpm test", "exitCode": 1, "observed": "Two API timeouts, mobile 61 passed, Command Center run interrupted. No timeout or source change was made."},
        "isolatedApiRerun": {"command": "pnpm --filter @resqcity/api exec vitest run src/app.controller.spec.ts src/realtime/realtime.module.spec.ts --maxWorkers=1", "exitCode": 0, "testsPassed": 3},
        "serialWorkspaceTests": {"command": "pnpm --recursive --workspace-concurrency=1 --if-present run test --maxWorkers=1", "exitCode": 0, "api": 159, "commandCenter": 106, "mobile": 61, "total": 326, "files": 60},
        "sourceChecks": source, "syntaxChecks": syntax, "movieSha256": movie_hash, "movieMetadata": metadata,
        "pdfs": pdfs, "pptx": {"slides": 21, "presenterNotesPages": 21, "xmlValid": True, "sha256": digest(ppt)},
        "mappedCanvaAssetsVerified": 17, "filmLocalReferencesPresent": len(refs),
        "excludedLicensedFonts": ["segoeui.ttf", "segoeuib.ttf"], "preservedLocalWorkAndFrozenMaster": verify_preservation(),
        "candidateScan": scan(manifest["paths"]), "ordinaryRepairAttemptsUsed": 3,
        "verificationRepairs": ["Reran timed-out API tests in isolation and the complete suite serially without source or timeout changes", "Required an actual URL in the signed-URL scanner to avoid matching its own regex definition", "Explicitly emitted UTF-8/LF for new JSON receipts on Windows before staging"],
        "unverified": ["No new browser/emulator/Oracle/API E2E or visual acceptance run", "No new per-frame/per-page review of unchanged final media", "No app release or M9 implementation"],
        "sourceBoundary": "Workspace checks include the preserved local Q4 expression. The Git checkpoint keeps the committed app unchanged and archives Q4 and visual tolerance as unapplied patches."
    }
    (HERE / "verification.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(json.dumps({"result": "preflight-pass", "tests": 326, "sourceChecks": len(source), "syntaxChecks": len(syntax), "pdfPages": [x["pages"] for x in pdfs], "mappedAssets": 17}))


def staged():
    manifest = json.loads((HERE / "archive-manifest.json").read_text(encoding="utf-8"))
    paths = manifest["paths"]
    names = git("diff", "--cached", "--name-only", "-z").decode().strip("\0").split("\0")
    assert set(names) == set(paths), {"unexpected": sorted(set(names) - set(paths)), "missing": sorted(set(paths) - set(names))}
    changes = git("diff", "--cached", "--name-status").decode().splitlines()
    assert all(row.startswith(("A\t", "M\t")) for row in changes)
    assert not any(p.startswith(("apps/", "database/", "n8n/")) for p in names)
    expected_files = {x["path"]: x for x in manifest["files"]}
    assert all(digest(ROOT / p) == info["sha256"] for p, info in expected_files.items())
    attrs = git("check-attr", "-z", "--stdin", "text", "eol", input="\0".join(paths).encode() + b"\0").decode().split("\0")
    attr_map = {}
    for i in range(0, len(attrs) - 1, 3):
        attr_map.setdefault(attrs[i], {})[attrs[i + 1]] = attrs[i + 2]
    entries = {}
    for record in git("ls-files", "--stage", "-z").split(b"\0"):
        if not record:
            continue
        meta, name = record.split(b"\t", 1)
        mode, oid, stage = meta.decode().split()
        if name.decode() in paths:
            assert mode == "100644" and stage == "0"
            entries[name.decode()] = oid
    for p in paths:
        blob = (ROOT / p).read_bytes()
        attr = attr_map.get(p, {})
        if attr.get("text") != "unset" and (attr.get("text") == "set" or attr.get("eol") == "lf"):
            blob = blob.replace(b"\r\n", b"\n")
        oid = hashlib.sha1(b"blob " + str(len(blob)).encode() + b"\0" + blob).hexdigest()
        assert oid == entries[p], f"Staged blob differs: {p}"
    assert verify_preservation()
    checked = subprocess.run(["git", "diff", "--cached", "--check"], cwd=ROOT, capture_output=True, text=True)
    assert checked.returncode == 0, checked.stdout[:2000]
    scan(paths)
    print(json.dumps({"result": "staged-pass", "paths": len(paths), "blobHashesVerified": len(entries), "bytes": sum((ROOT / p).stat().st_size for p in paths), "deletions": 0, "applicationChangesStaged": 0, "preservedLocalExperiments": True, "whitespaceCheck": "pass", "secretScan": "no findings"}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["preflight", "staged"])
    args = parser.parse_args()
    preflight() if args.mode == "preflight" else staged()
