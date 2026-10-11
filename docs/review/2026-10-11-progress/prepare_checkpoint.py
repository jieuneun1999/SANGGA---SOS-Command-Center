"""Prepare the exact, non-destructive latest-progress archive. Does not stage or push."""
from pathlib import Path
import csv
import hashlib
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
BASE = "2a828330ec39b2b885a3743e115443832eed9ce2"
FILM = "presentation/video/brag-fluidity-2026-10-07-232101"
CANVA = "presentation/canva/rebuild-2026-10-08-004155"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def write_json(name, data):
    (HERE / name).write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8", newline="\n")


def main():
    assert git("rev-parse", "HEAD").decode().strip() == BASE
    assert not git("diff", "--cached", "--name-only").strip(), "Existing index must be preserved."
    frozen = ROOT / "implementation/ResQCity_Project_Concept_Frozen_Implementation.md"
    assert digest(frozen) == "889441469b917cd557e7f3fd5e4aedffa123d6061881c67778a45b397f08f476"
    allowed = set()
    dirty = ["apps/mobile/App.tsx", "apps/command-center/e2e/visual.spec.ts"]
    baseline = {"startingCommit": BASE, "preservedLocalExperiments": {}}
    for src, target in zip(dirty, ["q4-keyboard-experiment.patch", "visual-tolerance-experiment.patch"]):
        p = ROOT / src
        patch = git("diff", "--no-ext-diff", "--", src).decode("utf-8")
        assert patch.startswith("diff --git "), src
        (HERE / target).write_text(patch, encoding="utf-8", newline="\n")
        baseline["preservedLocalExperiments"][src] = digest(p)
    candidate = ROOT / "apps/mobile/src/theme/assets/sos-home-fidelity-candidate.png"
    baseline["unusedArtworkSha256"] = digest(candidate)
    write_json("baseline.json", baseline)

    evidence = []
    for folder in sorted((ROOT / "docs/evidence/uxp02").glob("2026-*/")):
        if not (folder / "README.md").exists() or folder.name.endswith("current-review"):
            continue
        selected = sorted(p for p in folder.iterdir() if p.is_file() and p.suffix in {".md", ".tsv", ".png", ".xml", ".mp4"})
        rows_verified = 0
        for table in folder.glob("*.tsv"):
            for row in csv.DictReader(table.read_text(encoding="utf-8-sig").splitlines(), delimiter="\t"):
                row = {k.lower(): v for k, v in row.items()}
                name = next((row[k] for k in ["file", "filename", "capture"] if k in row), None)
                expected = next((row[k] for k in ["destination_sha256", "copied_sha256", "copy_sha256", "destinationsha256", "sha256"] if k in row), None)
                if name and expected and re.fullmatch(r"[a-fA-F0-9]{64}", expected):
                    assert (folder / name).is_file(), f"Missing capture: {folder / name}"
                    assert digest(folder / name) == expected.lower(), f"Capture hash mismatch: {folder / name}"
                    rows_verified += 1
        readme_hashes = [h.lower() for line in (folder / "README.md").read_text(encoding="utf-8").splitlines() if line.startswith("|") for h in re.findall(r"\b[A-Fa-f0-9]{64}\b", line)]
        actual_capture_hashes = {digest(p) for p in selected if p.suffix in {".png", ".xml", ".mp4"}}
        assert set(readme_hashes) <= actual_capture_hashes, f"README capture hash mismatch: {folder}"
        allowed.update(p.relative_to(ROOT).as_posix() for p in selected)
        evidence.append({"folder": folder.relative_to(ROOT).as_posix(), "files": len(selected), "verifiedManifestRows": rows_verified, "verifiedReadmeHashEntries": len(readme_hashes), "bytes": sum(p.stat().st_size for p in selected)})

    composition = ROOT / FILM / "composition"
    html = (composition / "index.html").read_text(encoding="utf-8")
    references = sorted(set(re.findall(r"assets/[A-Za-z0-9_.-]+", html)))
    for name in ["index.html", "hyperframes.json", "index.motion.json"]:
        allowed.add(f"{FILM}/composition/{name}")
    for ref in references:
        if ref.endswith(".ttf"):
            continue
        assert (composition / ref).is_file(), ref
        allowed.add(f"{FILM}/composition/{ref}")
    for name in ["run-packet.md", "motion-notes.md", "final-delivery-receipt.json", "manual-review.json", "encoded-frame-audit.json", "playback-final.json", "visual-regression.json", "continuity-readback.json", "synthetic-map-readback.json"]:
        allowed.add(f"{FILM}/{name}")

    # Archive the actual editable builders, rather than their ignored build products.
    for name in ["build-deck.mjs", "finalize-deck.mjs", "render-final.mjs", "verify-delivery.mjs", "authoring-manifest.json"]:
        allowed.add(f"{CANVA}/build/{name}")
    for name in ["outline.json", "README.md", "run-packet.md", "delivery-receipt.json", "validation/delivery-checks.json", "validation/finalizer-polished-receipt.json"]:
        allowed.add(f"{CANVA}/{name}")

    outline = json.loads((ROOT / CANVA / "outline.json").read_text(encoding="utf-8"))
    six = {"approved-mobile": "mobile.jpeg", "approved-incidents": "incidents.jpeg", "approved-detail": "incident-detail.png", "approved-detail-focus": "incident-detail-crop.jpeg", "approved-recommendation": "recommendation.jpeg", "approved-dispatch": "dispatch.jpeg"}
    authoring = json.loads((ROOT / CANVA / "build/authoring-manifest.json").read_text(encoding="utf-8"))
    source_hashes = {a["path"]: a["sha256"] for a in authoring["assets"]}
    asset_map = []
    for asset in outline["assetManifest"]:
        original = asset["path"]
        p = composition / "assets" / six[asset["name"]] if asset["name"] in six else Path(original)
        assert p.is_file(), p
        if original in source_hashes:
            assert digest(p) == source_hashes[original], f"Authoring asset differs: {asset['name']}"
        relative = p.relative_to(ROOT).as_posix()
        asset_map.append({"name": asset["name"], "archivedPath": relative, "originalPath": original, "sha256": digest(p)})
    write_json("canva-asset-map.json", asset_map)

    allowed.update(p.relative_to(ROOT).as_posix() for p in (ROOT / "presentation/notes").glob("*.md"))
    allowed.add("presentation/wireframes/source/render.cjs")
    allowed.add("presentation/wireframes/render-observations.json")
    allowed.update(["state.md", "docs/presentation/current-review-handoff.md", "presentation/DELIVERY.md", "presentation/SOURCE.md", "presentation/.gitattributes", "implementation/ResQCity_2026-10-11_Progress_Checkpoint_ExecPlan.md"])
    allowed.update(p.relative_to(ROOT).as_posix() for p in HERE.iterdir() if p.is_file() and p.suffix not in {".log", ".tmp"} and not p.name.endswith(".local.json"))
    allowed.add(HERE.relative_to(ROOT).as_posix() + "/archive-manifest.json")
    records = [{"path": rel, "bytes": (ROOT / rel).stat().st_size, "sha256": digest(ROOT / rel)} for rel in sorted(allowed) if rel != HERE.relative_to(ROOT).as_posix() + "/archive-manifest.json"]
    write_json("archive-manifest.json", {"packet": "RQC-CHECKPOINT-20261011", "baseline": BASE, "paths": sorted(allowed), "files": records, "evidencePackets": evidence, "excludedCategories": ["Unapplied application experiments are preserved as patches; application files remain local and unchanged", "Early unindexed captures and unused candidate artwork", "Superseded films/decks and duplicate final copies", "Raw frame QA dumps, runtime logs and generated builds", "Dependencies, caches, local environment/credential files and signed connector URLs", "Windows proprietary Segoe UI font binaries"], "fontInputsRequiredLocally": ["segoeui.ttf", "segoeuib.ttf"]})
    print(json.dumps({"paths": len(allowed), "bytes": sum(x["bytes"] for x in records), "evidencePackets": evidence, "canvaAssetMappings": len(asset_map)}, indent=2))


if __name__ == "__main__":
    main()
