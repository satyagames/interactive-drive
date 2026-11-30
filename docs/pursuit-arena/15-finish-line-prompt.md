# 15 — Finish-line prompt pack (all pending work, in the right order)

Replaces the unfinished parts of docs 10, 11 and 13 with one ordered plan. Docs 10 (look-dev) and 11 (reference features)
stay as the detailed reference for LD and R4–R6 bodies; this file gives the order, the corrections, and self-contained
prompts for everything else. Doc 14 (share package) is done through S5; its S6 is phase F0 here.
Written 2026-11-28 from the repo at `3ad0f0f` (clean tree) and `docs/memory/*`.

> **Status, 2026-11-30** (`arena/phase-11`; index: [README.md](README.md)):
> - **F0, F1 done** (2026-11-28); **F2 done** (2026-11-30). Next: **F3**.
> - Doc 16 (V0–V8) ran between F1 and F2 and closed much of what follows:
>   - draw calls: worst 114 of 101 positions, none ≥ 150; F4's item 1 is met;
>   - the in-world start label (F5) and the TSL-free look of F7's R5;
>   - mobile start-screen JS: Lighthouse mobile 97; part of F4's item 2.
> - Still open:
>   - F3's single verify gate (the doc 16 harness in `lookdev/V8/scripts` is its raw material);
>   - F4's KTX2 / meshopt and unload disposal;
>   - F5's paving tiles;
>   - F6 (TypeScript, WebGPU/TSL);
>   - F7's onboarding, gamepad pan and menu focus;
>   - F8, F9.

## Where we are (evidence, 2026-11-28)
| Area | State |
|---|---|
| Mechanics, arena, gamification, VFX, SFX, UI, QA (Phases 0–11) | Done |
| 2D-site content (Layer 1) and content-driven 3D (LD-C 1–9) | Done; content from the Pursuits team still placeholder in 23 of 43 panels |
| Reference features R0, R1, R2 | Done and logged |
| R3 (fence, floor labels, reset pads, board reveal) | **In the build (`3282788`, "g2") but never logged** as R3 in CHANGELOG, progress or doc 08 |
| R4, R5, R6, R7 | Not started |
| Share package S0–S5 (doc 14) | Done: full zip 17.4 MB, lite 7.2 MB; S6 rehearsal pending |
| Quality hardening Q0–Q7 (doc 13) | **Not started**; the doc lives only in the claude.ai project |
| Look-dev LD0–LD11 (doc 10) | Not started (no WebGPU, TSL, Svelte, Tailwind) |
| TypeScript | 0 TS files, no `tsconfig.json`; `GEMINI.md`, `docs/memory/assets.md`, `design-system.md` missing |
| Budgets (CLAUDE.md rule 5: < 10 MB first load, < 150 draw calls, < 250k tris) | First load 8.74 MB **pass**, triangles 116k **pass**, draw calls **fail** (worst 175; 27 of 101 positions ≥ 150) |
| Other misses vs project instructions | JS 1.43 MB gzip (target ≤ 300 KB excl. three), no KTX2/meshopt |
| Privacy | Open: rosters, photos, PDFs, Percy, name-plate hunt need Pursuits-team consent; branch `arena/phase-11` is on a personal GitHub |

## Decisions to make before F1 (I will answer these; do not guess)
1. **Budget text.** I chose CLAUDE.md's 10 MB / 150 / 250k on 2026-11-28. The claude.ai project instructions still say 5 MB /
   300 KB JS / < 100 draw calls. Plan assumes **CLAUDE.md wins**; update the project text to match, or tell me to tighten
   CLAUDE.md. Either way, one source of truth.
2. **GitHub.** Is the `origin` repo private? Does history need cleaning? (Nothing here pushes anything.)
3. **Who is the audience** after the internal review: stay internal, or hosted for the wider Deloitte USI audience? This
   decides how strict F4 is on PDFs, names and photos.

## Model and effort
| Phase | Model | Effort |
|---|---|---|
| F0 close-out | Sonnet 5.5 | Medium |
| F1 audit, F2 docs, F3 gate | Sonnet 5.5 (F1: Opus 5.5) | Medium–High |
| F4 budget recovery, F6 migration | Opus 5.5 or Fable 5.2 | High |
| F5 R4, F7 R5–R7 | Fable 5.2 or Opus 5.5 | High (R7: Medium) |
| F8 TypeScript | Sonnet 5.5 | Medium |
| F9 Layer 2 leftovers, F10 look-dev | Fable 5.2 or Opus 5.5 | High |
Raise to Max only if a phase skips files/tests or reports done without running them. Plan mode first; one phase per session; `/clear` between.

---

## MASTER PROMPT (paste first, every session)
```
You are the lead engineer, QA lead and technical artist on Pursuit Arena (this repo): the 10th-anniversary drive-around world
of the Deloitte USI Pursuits COE, modelled on the mechanics of brunosimon/folio-2019 (learn techniques and tuning; never copy
code, shaders, models, textures, sounds or fonts).

Read in order: CLAUDE.md, AGENTS.md, docs/memory/{progress,decisions,learnings,privacy-status}.md, the newest CHANGELOG
entry, docs/pursuit-arena/07-feel-targets.md, 08-reference-deep-dive.md, QA-checklist.md and this file. Treat every doc claim
as unverified until you have run the command or read the code.

Rules:
1. Evidence first: quote the command output that proves a thing works. Say so plainly when something fails or was not run.
2. Driving feel is frozen: `npm run probe:feel` passes after every phase (V13 sits at -6.5%, inside tolerance; do not retune doc 07).
3. `npm run content:check` and `npm run build` stay green; no console errors/warnings; Lighthouse a11y stays 100.
4. Budgets are CLAUDE.md rule 5 unless I change them. Report budget impact of every asset, dependency and effect.
5. Privacy: no colleague data added or removed without listing it for my approval; `npm run privacy:scan` stays green.
6. Never push to a remote, upload or email a package. Commit per phase, locally, with the Co-Authored-By trailer I configured.
7. Tunables in src/config.js (live in lil-gui under #debug). Game rules in content JSON. All new in-world text has an HTML/aria mirror.
8. No new dependency unless the phase says so; justify size and purpose when it does.
9. Update CHANGELOG and docs/memory/{progress,decisions,learnings}.md at the end of every phase. One phase per session.
10. End with: what changed, measurements before/after, what I must check by hand.
Wait for "go F0".
```

---

## F0 — Close out what is already built (small)
```
1. Confirm what commit 3282788 ("g2") contains against doc 11 R3 (fence, ENTER/TAP floor labels, reset pads, board reveal).
   Run the nav test and probe:feel on HEAD. If it is R3, log it as R3: CHANGELOG entry, progress.md, doc 08 parity rows
   (rows 34, 36, 38, 39 → status with file references).
2. Run doc 14 S6: extract the full and lite zips into a path with spaces; launch via .bat with (a) Python only, (b) Node only,
   (c) neither (message must be clear), (d) the Microsoft Store python stub. Record time from double-click to first frame.
   Write the hand-over message (3 short paragraphs, plain language, "internal review, please don't forward"). Do not send it.
3. Add the owed human-check list to QA-checklist (Mac .command + Safari, Firefox, real mouse/trackpad/phone map drag, a listening
   pass for the R2 audio, hand playtest of R1).
4. Delete nothing; list stale items (_to_delete/ 69 MB) and ask.
Acceptance: R3 documented with evidence; S6 rows in QA §8 have results; hand-over message drafted.
```

## F1 — Ground-truth refresh (replaces doc 13 Q0; measure only)
```
Many numbers already exist (share S0 baseline, LD-C table). Re-measure only what is stale or missing, on HEAD, and write
"Baseline F1 2026-11-28+" to progress.md:
1. Build: JS/CSS gzip sizes and chunk list (the JS is one 3.9 MB / 1.4 MB gzip file today: find what dominates, e.g. Rapier
   inline WASM, three, our code; use a bundle analyser in a throwaway run, no new dependency committed).
2. Runtime at the 13 district views and 3 bookmarks (RFP Gate, HQ plaza, R&R Arena), high and low tier: draw calls,
   triangles, textures, geometries, GPU ms; list every one of the 101 positions with ≥ 150 draw calls and what draws them.
3. First-load bytes from a cold cache on throttled fast 4G; time to interactive.
4. Console on load and after 2 minutes of driving; renderer.info growth after a 10-minute district loop (leaks).
5. Lighthouse (perf, a11y, best practices, SEO), mobile and desktop.
6. Code: JS vs TS count, modules over 400 lines, every onBeforeCompile / ShaderMaterial / EffectComposer use (migration
   surface), TODO/FIXME. Which of docs/memory/{assets,design-system}.md, GEMINI.md, tsconfig.json exist.
Output: ranked defect list (blocker / major / minor) with file references. No fixes.
```

## F2 — Documentation and memory hygiene (replaces Q1)
```
- Fix numbering: the repo has 11-reference-features-prompt.md, the project calls it 12; copy doc 13 and this file into
  docs/pursuit-arena/ with matching H1s; add scripts/checkDocs.mjs (fails on a broken link or an H1/filename mismatch).
- Update doc 08's parity table to the verified state with file references.
- Create docs/memory/assets.md (asset manifest: name, tris, texture sizes, file size, LODs) and design-system.md (tokens, type
  scale, components, motion); create GEMINI.md and keep AGENTS.md < 150 lines and identical in CLAUDE.md/GEMINI.md.
- Record the three decisions above in decisions.md.
Acceptance: checkDocs passes; a new agent can resume from AGENTS.md alone.
```

## F3 — One verification gate (replaces Q2)
```
Add `npm run verify`: content:check, privacy:scan, checkDocs, build, probe:feel, navTest + audioTest headless, flicker sweep,
and a budget check with thresholds in config (CLAUDE.md rule 5): first load > 10 MB, draw calls ≥ 150 at any of the 13 district
views on high tier, triangles > 250k, JS gzip tracked (report, warn above 300 KB excl. three until F4 closes it), geometry/texture
growth after a scripted 10-minute loop. Print one pass/fail table; wire a pre-push hook (CI file only after I name the platform).
Today it FAILS on draw calls: record the failing rows as budget debt, do not loosen a threshold.
Acceptance: one command reproduces the table; thresholds live in one config file.
```

## F4 — Budget recovery (replaces Q3; renderer-independent only)
```
Bring the F3 debt to green using work that survives the WebGPU migration. Order of value:
1. Draw calls (175 → < 150 everywhere, target < 100 in typical views): find the ≥ 150 views from F1, then merge static meshes per
   material, instance repeats, share materials/geometries, batch label quads, check prop batches are not drawn when off-screen.
2. JS: split Rapier and rarely used modules into lazy chunks; goal ≤ 300 KB gzip excluding three and physics at first paint.
3. Assets: gltf-transform optimize (meshopt), KTX2 for textures (install toktx or use basis via gltf-transform; justify size),
   Khronos validator, fill docs/memory/assets.md. Hero chunk first; districts stream by distance.
4. Dispose on district unload; prove with renderer.info.
5. Rebuild the share packages afterwards and report the new full and lite sizes (target lite ≤ 8 MB).
No new effects, shaders or content here. Acceptance: verify green on budget rows (desktop and mobile profile); feel probe unchanged.
```

## F5 — R4: world dressing and the in-world start (doc 11 R4, unchanged scope)
```
Do doc 11 R4 as written: paving tiles from path markers (one InstancedMesh per variant, ≤ 60 tris, jitter from config) and the
in-world start label ("Loading…" → "Press Enter / Tap to start"; HTML start stays as the accessible mirror). Both are geometry
work and survive the migration. Acceptance: paths read as hand-laid from the default camera; first load grows by < 50 KB;
draw calls: one batch per variant, none added elsewhere.
```

## F6 — TypeScript start and the WebGPU/TSL migration gate (replaces Q4 + Q5 + LD1)
```
Only if F4 is green.
A. tsconfig (strict, allowJs, checkJs off). Convert core/, game/events, config, then the over-400-line modules (config.js 1,289,
   navTest.js 1,141, main.js 608, isoFollowCamera.js 553): one module per commit, no behaviour change. Stop at 40% converted
   this session and list the rest.
B. Migration (read doc 10 LD1 first): inventory every patch/pass with its visual purpose; capture baseline shots and a colour
   histogram at 3 bookmarks; port in order: renderer + loop → post chain (RenderPipeline) → materials → floor/sky/shadows/
   particles; port tilt-shift and glow into the new chain; keep ?forceWebGL=1 and test both backends; document any colour shift
   and re-grade. Run verify after every step.
Acceptance: shots match within tolerance (or shift documented and graded), feel probe passes, both backends run, budgets not worse.
```

## F7 — R5, R6, R7 (after F6, so shaders are written once, in TSL)
```
R5 (doc 11): warm indirect bounce, warm shadow tint, reveal shader. Write in TSL. GPU cost ≤ +0.3 ms on high, simplified on low.
R6 (doc 11): 3-step skippable onboarding (drive → drag the map → Enter at a ring); gamepad right-stick pan and stick-click
   recentre; gamepad menu focus navigation (open QA item); controls table, README and content guide updated.
R7 (doc 11): full gate plus GPU ms per effect, touch at 360 px, keyboard-only, gamepad, reduced motion; update doc 08, QA, CHANGELOG.
Acceptance: before/after shots at 3 bookmarks; a new user finds any district in < 20 s; all rows in QA either green or owned.
```

## F8 — Layer 2 leftovers (the content-driven world)
```
From progress.md "Next": Studio follow-the-sun clock (IST shifts), Research Insight Library, applauD wall + applause SFX,
Chronicles kiosk ticker, Insiders' Scoop cart, design-library shelf, Toolkit PDF binders, issue covers rendered from the PDFs
at import time, split-flap SFX. Leadership balcony photos stay blocked until consent. Each item reads content JSON; ≤ 25 added
draw calls total (instance everything); each has an aria/HTML mirror. Re-run the 101-position draw-call sweep after.
```

## F9 — Look-dev LD0, LD2–LD11 (doc 10, in its own order, after F6/F7)
```
Run doc 10 phases in order: LD0 harness (can start earlier, it is independent), LD2 lighting and the stylised shading model,
LD3 ground, LD4 living nature, LD5 hero assets (Blender), LD6 camera language, LD7 post and lens, LD8 VFX finish, LD9 real audio,
LD10 UI finish (Svelte 5 + Tailwind v4: first re-check the current versions and that every HUD/panel keeps its a11y at 100),
LD11 performance and ship. Each phase ends with before/after shots at 3 bookmarks, budget table and the feel probe.
LD1 is already done by F6B; skip it.
```

---

## Blocked on people, not code (run in parallel)
| Item | Owner | Unblocks |
|---|---|---|
| Confirm rosters (`CONFIRMED_TEAMS`), 9 low-confidence placements, Israel Catalyst roster and description | Pursuits team | Removes "team to confirm" tags; People of Pursuits walls |
| Consent: names, photos, internal PDFs, Percy as a 3D character, Chronicles name-plate hunt | Pursuits team / release owner | privacy-status rows; wider audience |
| Birthdays and service-anniversary feeds, Decade Drive Years 1–10, Vineet's welcome note and photo | Pursuits team | 23 placeholder panels; Decade Drive arches |
| Approved logo, fonts, palette (#86BC25 and matcap colours) | Brand | LD10 |
| Real audio files (or commissioning) | COE / Dev | LD9 |
| Repo privacy and history decision | Release owner | any sharing beyond this machine |
| Mac, Safari, iOS, Android, 2020-laptop, NVDA/VoiceOver passes | QA volunteers | QA-checklist open rows |

## Suggested sequence
F0 → decisions → F1 → F2 → F3 → F4 → F5 → F6 → F7 → F8 → F9, with the Pursuits-team items chased from today.
F0–F3 are cheap and safe to run in the next sessions; **F4 is the one that changes the product's health** (draw calls, JS, assets).
