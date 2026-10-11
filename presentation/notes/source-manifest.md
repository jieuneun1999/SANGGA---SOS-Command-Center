# Source manifest

2026-10-07. Canonical repository: C:/Users/Papa/Desktop/Knowledgebase/Projects/ResQCity. HEAD c3805dfe7c5ffce9030465df2172f9effe7e2652, branch codex/uxp02-visual-unification.

## Authority and separation

Owner brief: C:/Users/Papa/.codex/attachments/da06327b-6bc2-4e0f-b40f-c90cbbc0016b/pasted-text-1.txt. Owner clarifications require digital low-fidelity diagrams, exclude UI/UX Pro Max, and require the real Oracle GUI. Professor's requirements: C:/Users/Papa/AppData/Local/Temp/codex-clipboard-e43b2524-d2f8-4858-938d-69e5208ceb54.png.

Frozen plan: implementation/ResQCity_Project_Concept_Frozen_Implementation.md, SHA256 889441469B917CD557E7F3FD5E4AEDFFA123D6061881C67778A45B397F08F476. All §§1–43 reviewed; final §§39–43 govern earlier alternatives. Current state comes from state.md and docs/presentation/current-review-handoff.md; source code determines current controls. Full plan mapping: frozen-plan-coverage.md.

## Latest finalized design references

Recovered from the earlier Codex chat Polish ResQCity UI UX (01a0c45d-99e4-7f12-8aca-98aeb2578fc5). No reference was redrawn or substituted.

- C:/Users/Papa/Downloads/ChatGPT Image Sep 21, 2026, 09_20_24 PM.png → assets/target-ui/mobile-final-reference.png; both SHA256 91c2d26f23032a56427455c06dad80cde9e079698333a9ba77ec77d21bed12f0
- C:/Users/Papa/Downloads/ChatGPT Image Sep 21, 2026, 10_23_00 PM (2).png → assets/target-ui/command-center-final-reference.png; both SHA256 d95e7b5d34c0fe62b977aaad303951ce9f1e30a726bc48e66703e13feede437f

Command Center's complete latest set is the Sep 21 10:22:59 PM (1) Overview and 10:23:00 PM (2)–(7) Live Operations, Incidents, Dispatches, Resources, Facilities, History. Target references are visibly labelled TARGET VISUAL DIRECTION. They do not establish implemented functionality or accepted parity.

## Runtime evidence

Native mobile captures: docs/evidence/uxp02/2026-10-05-current-review, copied to assets/runtime/mobile-home.png, mobile-progress.png, mobile-reports.png. These are curated existing captures, not new submissions or current full E2E evidence.

Fresh Command Center: assets/runtime/command-center-fresh.png; receipt command-center-readback.json. Localhost:3001, REST operations snapshot HTTP 200 from localhost:3000, 23 inbox reports (7 received, 16 verified), realtime connected, pageErrors empty. Actual map tiles and stored coordinates; no map mask or injected fixtures. Full database totals and filtered inbox totals are different queries.

## Native Oracle evidence

Official Oracle SQL Developer 26.2 portable with JDK17, official archive SHA1 6a1bca6cd756b821c11e92b821db73a6aeb67d02. Connected to existing RESQCITY_APP / FREEPDB1, resqcity-oracle-26ai, localhost:1521. App PID 28916 was confirmed open after production. Save Password was unchecked. The native desktop helper failed; the owner-authorized direct native window capture fallback succeeded.

assets/oracle/01-migrations.png: real RESQCITY_SCHEMA_MIGRATIONS ledger. 02-sos.png: eight SIM-% SOS rows. 03-join.png: ten INCIDENT_REPORT_LINKS join rows. 04-package.png: real stored PKG_DISPATCH body, APPROVE_DISPATCH actor validation and locks. 05-dispatches.png: all 15 SIM dispatch rows. 02-sos-grid.png and 03-join-grid.png are direct native region captures from the same app; no data or pixels reconstructed.

Read-only SQL: oracle/read-only-evidence.sql and oracle/05-dispatches.sql, included in the final evidence folder. Existing totals verified: 84 SOS, 66 SIM SOS, 25 incidents, 15 SIM dispatches. No extra seed was necessary. Only SELECT and stored-source inspection were performed. Credentials and personal/device columns excluded. The rejected custom web viewer on 8095 is stopped and excluded from evidence.

## Authoring and installed methods

Wireframer: official agilek/wireframer-skill, C:/Users/Papa/.codex/skills/wireframer/SKILL.md. Digital grayscale/Segoe UI style follows the owner override. Editable source: wireframes/source/ResQCity_Wireframes.html; deterministic browser exporter render.cjs.

Presentations: installed OpenAI artifact-tool skill; native editable PPTX authoring source slides/build/create-deck.mjs. Native PowerPoint finishing script apply-native-morph.ps1, finalizer finalize-native.mjs. Segoe UI from local Windows. Native Fade applied; Morph unsupported, documented in slides/MORPH_NOTES.md.

Brag: official latent-spaces/brag plugin 0.4.0, enabled in Codex configuration, C:/Users/Papa/.codex/plugins/cache/brag/brag/0.4.0/skills/brag/SKILL.md. Polished tone, technical showcase, justified 38-second duration, no narration. Plan/storyboard: video/brag-output/brag-plan.md; exact implementation in composition/index.html and index.motion.json.

Hyperframes CLI 0.8.139. Six full official skills installed through supported skills CLI in C:/Users/Papa/.agents/skills: hyperframes-core, creative, animation, cli, keyframes, registry. Official browser-device-stage registry recipe informed the stage entrance; GSAP 3.14.2 handles deterministic motion. Local fonts and all screenshot assets are bundled. Instrumental music is a bundled Brag asset, attenuated to 0.16 gain and faded; no narration. Video stays local, with no feedback, upload, or publication.

UI/UX Pro Max is excluded from this final workflow, per owner correction. Playwright/Edge provided isolated real runtime capture, artifact rendering and whole-video playback verification. FFmpeg 8.1.1 decoded and finalized media. Native Oracle screenshots used owned-window validated Win32/Python helpers.

## Final output checksums

- final/ResQCity_Week9_Presentation.pptx: f369e5eef7c313741f57ec3c3ce84a7921754a6ae7d58238ecfbf81903322391
- final/ResQCity_Demo.mp4: 051ddf177b8a7ebae5a59a4165af0b81aefbcd27f989ba387aee26c4929a13a3
- final/ResQCity_Demo.jpg: db44535b56d061d4c59d2b33818fec003a9057dd85131f5d2c7f23f90c48fd2c
- final/ResQCity_Wireframes/ResQCity_Mobile_Wireframe.png: 969a904ae2252f9f9a4bb61dddf065dfe739d1e7b1301bed639c4ccd9471e2a3
- final/ResQCity_Wireframes/ResQCity_CommandCenter_Wireframe.png: 0fa2e14645d70024d2a352b58b5c1b8288c3e4eb93518d6707306bed754b7c97
