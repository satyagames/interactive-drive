# Progress

## Done
- Phases 0–11 (mechanics parity, arena, gamification, VFX, SFX, UI, art pass, QA): see CHANGELOG.md.
- Look-dev prompt pack written (docs/pursuit-arena/08–10); LD phases not started.
- 2026-11-12: 2D PursuitArena content imported (backup in docs/content-backup/, runtime in content/arena.seed.json,
  public/content/site, public/content/docs). content:check OK (43 nodes, 23 placeholder); build OK.

- 2026-11-29: **V1 done** (doc 16, render stack, folio-2019 source values): `src/render/shading/` with warm bounce, a
  screen-space floor shared with the sky dome, one warm shadow multiplier and one sun, a world reveal from the RFP Gate,
  re-tuned matcaps, and reference post (tilt-shift 1 on touch too, glow (0, 0.25) a 0.55, bloom 0.25, no vignette, FXAA
  warnings fixed, DPR 2/1.5/1). Draw calls −1 to −3 in every view, GPU equal at equal DPR. lookdev/V1.

- 2026-11-29: **V4 done** (doc 16, layout):
  - layout rules in `docs/blender-conventions.md`, enforced by `art:validate` (`layout_check.py`): ~520 findings → 0;
  - pods re-spaced with 3.2 m areas, grid and contact fixes, ≤ 4 colour families, RFP strips removed, lamps 12 per ring;
  - camera far 240 m; probe:colliders, nav 68/68, audio 22/22; draw calls unchanged, triangles −8.7k. lookdev/V4.
- 2026-11-29: **V5 done** (doc 16, readable text):
  - Inter (OFL, from Blender's bundle) for HTML, canvases and extruded 3D titles; readability rule in `settings.signs`;
  - V4 453/453 text instances failing → V5 73 read, 0 fail; small text moved to the HTML panels;
  - floor titles, gate names, HQ title, floor arrows and the intro letters as geometry; `collision_*_hulls` letters;
  - first load 9.63 MB; probe:colliders, nav 68/68, audio 22/22; no 14-view rise (vfx:glow excluded). lookdev/V5.
- 2026-11-30: **V6 done** (doc 16, grand entry): floor loading label, the opening timeline (`world/opening.js`),
  skip/cancel, full/short/reduced versions; control at 3.08 s; Lighthouse a11y 100; no draw rise after the intro. lookdev/V6.
- 2026-11-30: **V7 done** (doc 16, mouse interactions):
  - hover (cursor, shared-uniform brighten, tick, tooltip) and click on pads, exhibits, floor arrows and mascots;
  - touch tap / long press; Tab → "Things in view"; nav 86/86 (section G), audio 23/23; 0.042 ms/frame at 1080p;
    no draw-call change; first load 9.66 MB; Lighthouse a11y 100. lookdev/V7.
- 2026-11-30: **V8 done** (doc 16, QA and records): full set green (nav 86/86, audio 23/23, badges 22/22, probes,
  gates); draw calls worst 114 (V0 175); Lighthouse a11y 100 everywhere, perf 82 desktop / 35 mobile; share packages
  17.1 / 7.4 MB from `afc4f45`; QA-checklist, doc 08 and the V0 → V8 board updated. Doc 16 complete. lookdev/V8.
- 2026-11-30: V8 follow-up: reset-pad plate gives way to ENTER; floor titles placed by a raycast (PACE 75 → 7 % hidden).
  The share zips at `afc4f45` predate both: rebuild them before handing over.
- 2026-11-30: mobile start screen (session "Faster mobile start screen", `897258b`): the start copy is written into
  `index.html` at build time and Rapier is its own chunk. Lighthouse mobile 35 → 97; merged into `arena/phase-11`.
- 2026-11-30: **Doc 15 F2 done** (docs hygiene):
  - `npm run docs:check` (links, numbered-doc H1s, the docs index, CLAUDE.md = GEMINI.md, AGENTS.md < 150 lines);
  - the docs index `docs/pursuit-arena/README.md`; AGENTS.md "where things stand"; GEMINI.md;
  - `docs/memory/design-system.md`; `npm run assets:manifest`; doc 08 re-verified (40 / 3 / 2 / 1).
- 2026-11-30: **Doc 15 F3 done** (one gate): `npm run verify` runs 21 rows: the Node checks, build, privacy of
  `dist/`, the JS aim, the nav / audio / badge tests, 14 views, hover cost, a 36,000-frame soak (no growth), first
  load and the collider probe. Full PASS in 3 min 54 s, quick in 54 s; a pre-push hook runs the quick gate.
  Thresholds only in `verify.config.json`. Each deliberate break failed as it should (doc link, a strict draw-call
  budget, a planted leak, the hook). lookdev/F3.

- 2026-11-29: **V3 done** (doc 16, colliders):
  - `npm run probe:colliders` (V2: 130 fails, V3: passes), a fit gate in `art:validate`, `#debug` → Physics → Show colliders;
  - colliders refitted in the generators (hulls, rings, rotated cylinders); stuck spots fixed (portal sunk, "0" wider on
    feet, invisible gap ramp, crowns lifted, auto-flip lever); props full-height; Red Tape Wall re-laid;
  - hotspot reach = drawn fence; nav **68/68** (F7 fixed), audio 22/22, probe:feel identical;
  - worst draw calls unchanged; one +1 in the R&R view (Audit trees, open); first load 9.58 MB. lookdev/V3.

- 2026-11-29: **V2 done** (doc 16, smooth and bevelled models):
  - bevel by size per loose part, weighted normals, 8–28-sided rounds, seamless swept rings;
  - blob trees, one family per district; gateposts with plinth and cap; stepped pod roofs; AO re-baked;
  - tints as vertex colours, and prop batches that cull.
  - **Draw calls: worst view 207 → 138, all 14 views under 150 on every tier.** Triangles worst 124.6k; GLBs +7.1 %; GPU high −0.32 ms.
  - Nav 67/68 (F7:toolkit), audio 22/22, console clean. lookdev/V2.

- 2026-11-13: **LD-C (Layer 2) done**, commits LD-C 1–9: Percy + 5 buddies, HQ wins board, People of Pursuits
  walls, R&R trophies + BrightStar, Memory Lane, newsstand, L&D garden, Toolkit signposts, champion plates, 5 exhibit
  badges. Badge test 22/22 from a clean store; probe:feel, content:check, build green.

### LD-C measurements (2026-11-13, dev server, 800×600 canvas, this dev machine's GPU, not the 2020 iGPU)
Camera on the default iso rig, car 4 m inside each gateway (HQ: by the wins board), all districts streamed.
Scene render only (no post); GPU = EXT_disjoint_timer_query, mean of 20 renders. "Base" = same view, exhibits hidden.

| View | Draw calls | Base | Added | Triangles | Added tris | GPU ms | GPU ms base |
|---|---:|---:|---:|---:|---:|---:|---:|
| rfp_gate | 84 | 72 | 12 | 65.9k | 5.5k | 1.24 | 0.75 |
| hq | 105 | 83 | 22 | 96.9k | 28.8k | 0.60 | 0.31 |
| audit | 102 | 81 | 21 | 92.7k | 29.1k | 0.68 | 0.87 |
| tax | 107 | 86 | 21 | 91.5k | 29.0k | 0.64 | 0.62 |
| consulting | 134 | 105 | 29 | 99.5k | 29.5k | 0.74 | 0.72 |
| pace | 136 | 107 | 29 | 104.2k | 29.1k | 0.76 | 0.74 |
| studio | 111 | 90 | 21 | 95.9k | 29.0k | 0.68 | 0.66 |
| catalyst | 108 | 88 | 20 | 93.8k | 28.7k | 0.65 | 0.64 |
| innovation | 114 | 92 | 22 | 98.6k | 29.1k | 0.79 | 0.64 |
| rnr | 122 | 87 | 35 | 98.3k | 34.0k | 0.83 | 0.53 |
| culture | 113 | 93 | 20 | 98.4k | 29.7k | 0.57 | 0.55 |
| lnd | 142 | 116 | 26 | 102.8k | 29.3k | 0.74 | 0.72 |
| toolkit | 115 | 95 | 20 | 95.9k | 29.1k | 0.50 | 0.49 |

~15 of the added calls and ~25k of the triangles are everywhere: the mascot batches (10), champion plates (2) and
the trophy batches (3; prop batches are never culled; 117 × ~150 tris). The plan's "≤ 25 added" holds except R&R
(35: trays, stars, labels on top of the constant 15). GPU differences are within noise at this resolution.
The rfp_gate row was taken before R&R was revealed (trophies not yet visible).

- 2026-11-13 (later): rosters v2 (all 103 shown), label z-fighting fixed, render interpolation, exact camera
  follow, tilt-shift + glow passes, speed-cap taper, drag-to-pan, zone camera angles, wider zoom. probe:feel 19/19,
  content:check, build green. Verified headless: flicker heatmaps, interpolation (CV 1.225 → 0), pan return.

- 2026-11-13: **R0 (doc 11) done**: baseline, 45-feature audit (doc 08 §A: 22 done, 17 partial, 5 missing, 1 n/a),
  `src/debug/navTest.js`. No feature changes.

- 2026-11-13: **R1 (doc 11) done**, commit `abdc09c`: R0 gaps 1 to 8 fixed, map-look UX, zone blur, minimap
  pan, Alt + arrows, Overview. Nav test 55/55 on repeat runs; probe:feel 19/19; content:check and build green.
  Owed: lookdev/R1 screenshots, GPU ms per tier, Lighthouse, base ground re-polish, hand playtest. Next: R2.

- 2026-11-13: **R2 (doc 11) done**: engine progress model, tyre screech, per-class impact table, hidden-tab
  mute, `src/debug/audioTest.js` (22 checks). Audio test 22/22, nav test 55/55, probe:feel 19/19, build green.
  Owed: a listening pass (nothing has been heard by a person). Next: R3.

### R0 baseline (2026-11-13, commit `56875d8`)
- `probe:feel` 19/19 (V1 −1.9%, V4 −0.3%, V12 −5.0%, **V13 −6.5%**: inside ±10% but it was +0.2% in doc 07 §5,
  so the boost slide tightened after the speed-cap taper), `content:check` OK (43 nodes, 23 placeholder),
  `build` OK (JS 3,921.95 kB, gzip 1,419.50 kB; after R0 3,921.98 kB: navTest is dev-only).
- **Debug → Run nav test** (dev builds only; also `await __proto.navTest()`): 34 checks, about 4 s; a repeat run gave the same pass/fail
  on every row. 31 pass, 3 fail:

| Check | Result | Limit | |
|---|---|---|---|
| A1 car speed variation, uneven 144 Hz (CV) | 0.000 | < 0.01 | pass |
| A2 camera frame-to-frame jitter | 0.0003 | < 0.01 | pass |
| A3 control, interpolation off (CV) | 1.235 | > 0.1 | pass |
| B1 drag moves the view | 9.3 m | > 1 | pass |
| B2 grabbed point under the pointer | 0.001 m | < 0.2 | pass |
| B3 idle 3 s keeps the pan | 0.008 m | < 0.05 | pass |
| B4 driving returns a 9 m pan | 1.17 s | < 1.5 | pass |
| B5 driving returns an 82 m pan | 1.79 s | < 1.5 | **fail** |
| B6 `F` re-centres | 9.5 m left | < 0.25 | **fail** |
| B7 / B8 Explore focus lands, then returns with no pan | 0.00 / 0.00 m | < 0.3 | pass |
| B9 arena limit (150 m) | 150.0 m | ≤ 150.2 | pass |
| C pitch in/out: Decade Drive, HQ, Memory Lane | worst 22.3 / 9.6 / 15.9 °/s | ≤ 23.6 / 10.1 / 16.8 | pass (6) |
| D flicker at 11 gateways, 3 zone views, start (default zoom / zoomed out) | 0 / 0 blocks | 0 | pass (14) |
| D Decade Drive zone view, zoomed out | 13–18 blocks | 0 | **fail** |
| D control: label depth offsets removed | 2 of 15 views flicker | ≥ 1 | pass |

### R0 gap list (for R1 unless marked)
1. **`F` does not re-centre.** `recenter` is in `KEY_MAP` but not in `EDGE_ACTIONS` (`input/keyboard.js:36`), so
   `input.consume('recenter')` is never true. The README and controls table promise it.
2. **Long pans return slowly**: the return is a plain exponential (`pan.returnRate` 3.5), so 82 m takes 1.79 s.
3. **Coplanar art in PACE flickers when zoomed out**: an ivory and a dark static surface both sit at y = 0.040 near
   world (28, 57) (the PACE oval, `gen_district.py --id pace`); seen from the Decade Drive zone at max zoom. Not a
   label, so the atlas depth offset does not help. Fix in the generator.
4. **Depth range**: camera near 0.1 / far 1000 (`core/renderer.js:25`) against the reference's 1 / 80. At the 65 m
   overview a depth step is about 2.5 mm; this is the root of 3 and of the earlier label flicker.
5. **Zone `zoom` is dead config**: `isoCamera.zones[].zoom` is declared and documented but never read.
6. **Tilt-shift does not fade inside zones** (doc 08 #28; R1 item).
7. **Teleports that bypass `vehicle.respawn`** (`debug/gameTest.js place`, any `body.setTranslation`) still blend
   from the old pose for one frame: `hasPrev` is only cleared in `respawn`. Props guard by distance (5 m) instead.
8. Pan has no "back to car" control, no cursor change beyond the CSS class, no keyboard or gamepad path, and
   pointer capture is not wrapped in try/catch (`touch.js` does this for a reason).
9. Not audited in R0 (need hands or devices): pan starting on HUD, minimap or joystick; pinch against pan on a
   real touch screen; chase-camera mode with interpolation; Dash countdown hold; tab hidden / visible.
10. Still missing from the reference (R2–R5): tyre screech, engine progress model, per-class impact table, area
    fence and floor key label, reset pads, board approach fade, paving tiles, in-world start, warm bounce, shader
    reveal. See doc 08 §A.

- 2026-11-28: **S1 (doc 14) done**: stale `pursuit-arena-share/`, `pursuit-arena-share.zip` and `dist.zip` deleted
  (owner's call); `*.zip` and `pursuit-arena-share*/` ignored; versioned zip name; `npm run package:clean`. README,
  AGENTS.md and the editing guide use the new name. QA §8 still quotes the old name: S5.

- 2026-11-28: **S2 (doc 14) done**: both servers rewritten to one spec, `--selftest` (56 cases), `npm run
  test:serve` parity test. Every S0 table row now correct on both; headless smoke green on both. Next: S3 waits for
  doc 13 Q3 (lite size target); S4 before anything leaves this machine.

- 2026-11-28: **S4 (doc 14) tooling done, data decisions open**: `docs/memory/privacy-status.md` (inventory,
  owners, proposals A–D), `tools/privacy-scan.mjs` + `tools/privacy/allowlist.json` (all entries `proposed`),
  `npm run privacy:scan` / `test:privacy` (12/12). Release owner approved A–D the same day: the two personal
  addresses removed (seed + importer), everything else approved for internal reviewers; the scan now passes on
  dist/ and share/ (70 approved, 0 other) and fails on a planted address. "INTERNAL" stamp and the `--lite`
  exclusion of the 13 Intelligence Updates are S3's (BUILD-INFO / READ ME FIRST don't exist yet; the allow-list
  carries `"audience": "internal"` for them).

- 2026-11-28: **S3 (doc 14) done**: `scripts/package-share.mjs` v2 (gates → assemble → stamp → privacy scan → zip →
  Python read-back → unzipped-copy smoke test → report), `scripts/share-smoke.mjs`, `npm run package:share:lite`,
  `build-info.json` (Vite plugin; Credits stamp; lite "not included in this copy" links), `READ ME FIRST.txt`,
  `BUILD-INFO.txt` (INTERNAL), `MANIFEST.sha256`, zip root `PursuitArena/`, `public/favicon.ico` (PDF tab 404 gone).
  Full 16.6 MB; lite first 9.7 MB with the six guides, then (owner, same day) every PDF left out: 6.9 MB (aim met). Each gate shown failing on purpose: dirty tree, bad seed, planted email in a PDF, wrong webp type.
  Next: S5 (QA §8, budget conflict) and S6 (hand-over rehearsal).

- 2026-11-28: **S5 (doc 14) done**: QA checklist re-dated to commit `08dbea9`; §8 rewritten from the S3 package
  reports (both zips, SHA-256, gates, 30/30 smoke); §7 re-measured against both budget sets. Re-run the same day:
  content:check (23 placeholder), probe:feel, test:serve, test:privacy, build, badge test 22/22, audio test 22/22,
  nav test **67/68** (F7:toolkit: a reset-pad prop ends 2.217 m from home), draw-call sweep over 101 positions
  (**worst 175**, median 138; 27 positions at 150 or more; Phase 11 worst 117), first load **8.74 MB** raw / 4.74 MB
  gzipped (outer ring included, it finishes before Start). Commit `3282788` ("g2", the R3 candidate) is an ancestor of
  `08dbea9`, so its work and its nav-test rows are in today's packages; whether it is "R3" is still unconfirmed
  (no CHANGELOG entry names it). Next: S6; the draw calls and F7:toolkit are Dev items. Owner, same day: CLAUDE.md's 10 MB / 150 is the
  budget (QA §7 now shows only those; draw calls fail it, first load passes).

- 2026-11-28: **F0 (doc 15) done**: commit `3282788` ("g2") **is R3** of doc 11 and is now logged as such (CHANGELOG
  "R3", doc 08 rows 34, 36–39). On HEAD `3ad0f0f`: probe:feel 19/19 + 2 axis checks (V13 -6.5%), content:check OK
  (23 placeholder), nav test **67/68**: F1–F6, F8 ×3, F9 and F7:rnr pass; **F7:toolkit still fails** (a Red Tape Wall
  brick lands 2.217 m from home after a reset, limit 0.05 m), same as S5. S6 Windows rehearsal from both `08dbea9`
  zips extracted into `S6 Test Folder ü`: Python only, Node only, neither, Store stub (alone and with Node) all
  behave as READ ME FIRST says; launcher → URL 238–703 ms, page → Start 319–798 ms first load. Hand-over message
  drafted (`docs/pursuit-arena/handover-message.md`, not sent). QA §8 has the S6 rows and a human-checks table.
  Stale items listed for the owner, nothing deleted.

- 2026-11-28: **V0 (doc 16) done, measure only**: look audit and target board in `docs/pursuit-arena/lookdev/V0/`
  (reference values from the folio-2019 source, 861 text instances all < 14 px, collider gaps and 24 stuck spots,
  alignment and clutter counts, ranked defects per V-phase). No app code changed.
- 2026-11-28: **F1 (doc 15) done, measure only**: see "Baseline F1 2026-11-28" below. Headline: draw calls are worse
  than S5 said once the camera is really at each position (worst **182**, **33** of 101 at ≥ 150, 5 of 13 district
  views fail); Rapier's inline WASM is **73 %** of the JS gzip; Lighthouse mobile perf 47, a11y 100; FXAA prints a
  shader warning on medium/low. No code changed.

## Baseline F1 2026-11-28
Doc 15 F1, HEAD `e41bae2`, clean tree. Measured only, no fixes. Machine: this dev PC (RTX 4080 SUPER, Chrome 155
headless with the real GPU through ANGLE D3D11, `EXT_disjoint_timer_query_webgl2` available), **not** the 2020 iGPU
laptop. Throwaway scripts lived in the session scratchpad (a CDP harness, a sourcemap analyser, Lighthouse 13.6.0
installed there); nothing was added to `package.json`.

**Method warning (new).** The QA "Re-running" sweep snippet waits 250 ms per position and assumes frames run. In the
desktop app's hidden Browser pane requestAnimationFrame ran at **2.3 fps**, so the camera was still at the *previous*
position when `render()` was called (checked: car at (44, 44), camera at (-26, 18, 133), the previous point's view).
The S5 numbers (worst 175, 27 ≥ 150) came from the same snippet and may carry the same lag. This run waited until the
camera had stopped moving (5 still frames) in headless Chrome at ~85 fps, with the car's rotation reset each time.

### 1. Build (`npm run build`, Vite 8.3.0, 129 modules, 644 ms)
| File | Raw | Gzip |
|---|---:|---:|
| `assets/index-B1iWd5g9.js` (the only JS chunk) | 3,943.00 kB | 1,426.62 kB |
| `assets/index-lgKw6QDm.css` | 22.18 kB | 5.10 kB |
| `index.html` | 8.56 kB | 2.86 kB |
| `build-info.json` | 0.10 kB | 0.10 kB |

What is in the one JS file (sourcemap build into the scratchpad, bytes attributed per source; "gzip alone" is each
group compressed on its own, so the column doesn't add up to the bundle):
| Group | Raw | Share | Gzip alone |
|---|---:|---:|---:|
| `@dimforge/rapier3d-compat` `rapier.mjs` | 2,785.6 kB | 72.3 % | 1,051.3 kB |
| of which: one base64 string (the inline WASM, 2,021 kB decoded) | 2,694.9 kB | 68.4 % | 1,047.0 kB |
| three core (`three.core.js` 245 kB + `three.module.js` 197 kB) | 441.8 kB | 11.5 % | 119.3 kB |
| three/examples (SMAAPass 46 kB, GLTFLoader 43 kB, DRACOLoader 7 kB, UnrealBloom 6 kB, …) | 115.4 kB | 3.0 % | 53.8 kB |
| our `src/` (showcase 41, vfx 24, world 23, debug 21, content 21, audio 20, ui 19, game 16, vehicle 13, …) | 233 kB | 5.9 % | ~95 kB |
| lil-gui (debug panel, shipped in production) | 18.7 kB | 0.5 % | 4.6 kB |
| unmapped (inlined `arena.seed.json` 72 kB + `ui.json` 15 kB, bundler glue) | 250.8 kB | 6.4 % | — |
Everything except the base64 WASM: 1,247.8 kB raw, **358 kB gzip**. Excluding three as well, our code + content +
lil-gui is roughly 140–150 kB gzip, so the "≤ 300 KB excluding three and physics" aim is already met; the 1.43 MB is
Rapier's WASM shipped as base64 text inside JS (≈ 33 % larger than the binary, parsed as a JS string on the main thread).
`src/debug/*` and lil-gui are imported statically by `src/main.js:15–24`, so production carries ~40 kB of debug tools.

### 2. Runtime: 13 district views and 3 bookmarks (dev server, 1024 × 768, scene render only for calls/tris)
Car at the district centre (doc 02 coordinates; LD-C used "4 m inside the gateway", so its numbers are not
comparable), rotation reset, default iso camera, every district revealed. Bookmarks (★): RFP Gate = `spawn_rfp_gate`
(0, 112), HQ plaza = (0, 14), R&R Arena = district centre (90.9, -52.5). GPU = timer query, mean of 20 renders:
"scene" is `renderer.render`, "frame" is the full post chain (`post.render`). Tiers applied as `applyQualityTier` does.
Draw calls split: world · car · area triggers · showcase · rest (markers, sky, floor, shadows, glow).

| View | Calls high / low | Tris high / low | Tex | Geo | GPU scene ms h / l | GPU frame ms h / l | Split (high) | fps h / l |
|---|---:|---:|---:|---:|---:|---:|---|---:|
| hq | 148 / 148 | 114.2k / 109.4k | 45 | 188 | 0.36 / 0.36 | 0.75 / 0.38 | 107 · 20 · 3 · 12 · 7 | |
| rfp_gate | **160** / 160 | 110.1k / 105.8k | 45 | 192 | 0.41 / 0.41 | 0.59 / 0.44 | 108 · 20 · 13 · 12 · 8 | |
| audit | 130 / 130 | 104.4k / 102.5k | 45 | 195 | 0.33 / 0.41 | 0.61 / 0.26 | 88 · 20 · 3 · 12 · 8 | |
| tax | 141 / 141 | 107.6k / 106.8k | 46 | 217 | 0.39 / 0.31 | 0.61 / 0.32 | 96 · 20 · 6 · 12 · 8 | |
| consulting | **160** / 160 | 109.8k / 106.0k | 47 | 229 | 0.39 / 0.38 | 0.74 / 0.42 | 118 · 20 · 3 · 12 · 8 | |
| pace | **181** / 181 | 115.0k / 107.9k | 48 | 245 | 0.41 / 0.40 | 0.66 / 0.45 | 132 · 20 · 10 · 12 · 8 | |
| studio | **165** / 165 | 108.3k / 107.8k | 49 | 259 | 0.38 / 0.37 | 0.58 / 0.48 | 122 · 20 · 4 · 12 · 8 | |
| catalyst | 139 / 139 | 103.4k / 103.2k | 49 | 271 | 0.40 / 0.39 | 0.56 / 0.30 | 95 · 20 · 5 · 12 · 8 | |
| innovation | 123 / 123 | 102.8k / 102.6k | 50 | 278 | 0.36 / 0.36 | 0.57 / 0.27 | 80 · 20 · 4 · 12 · 8 | |
| rnr | 135 / 135 | 106.3k / 104.3k | 52 | 296 | 0.41 / 0.41 | 0.59 / 0.31 | 93 · 20 · 3 · 12 · 8 | |
| lnd | **165** / 165 | 109.0k / 105.1k | 54 | 314 | 0.40 / 0.40 | 0.60 / 0.32 | 122 · 20 · 4 · 12 · 8 | |
| toolkit | 133 / 133 | 101.6k / 100.6k | 54 | 324 | 0.36 / 0.37 | 0.61 / 0.31 | 90 · 20 · 4 · 12 · 8 | |
| culture | 119 / 119 | 100.5k / 100.4k | 54 | 326 | 0.37 / 0.42 | 0.73 / 0.34 | 76 · 20 · 4 · 12 · 8 | |
| ★ RFP Gate | **152** / 152 | 108.6k / 101.2k | 54 | 330 | 0.30 / 0.40 | 0.77 / 0.38 | 101 · 20 · 12 · 12 · 8 | 85 / 85 |
| ★ HQ plaza | **153** / 152 | 112.0k / 107.8k | 54 | 330 | 0.48 / 0.41 | 0.87 / 0.44 | 108 · 20 · 5 · 12 · 8 | 84 / 85 |
| ★ R&R Arena | 135 / 134 | 106.2k / 104.3k | 54 | 335 | 0.38 / 0.33 | 0.99 / 0.52 | 93 · 20 · 3 · 12 · 8 | 85 / 85 |

- Tier changes triangles (LOD distance) and post cost, **not draw calls**: low saves 0–7k triangles and ~0.3 ms of GPU
  frame on this GPU, zero calls. Draw calls are the budget that fails, and no tier helps it.
- 5 of 13 district views and 2 of 3 bookmarks are ≥ 150 on high tier (F3's gate will fail on these).
- GPU is far inside budget here (< 1 ms a frame); fps 84–85 is headless Chrome's cap, not the GPU. The 2020 iGPU is
  still unmeasured.
- Textures 45 → 54 and geometries 188 → 335 over the 16 views: first visits create them (labels, LOD twins); see §4
  for whether they keep growing.

**101-position sweep, high tier** (22 m grid within 125 m, camera settled): worst **182**, median 139, p90 164, min
101; **33** positions ≥ 150 (S5: worst 175, 27); triangles worst 116.8k (budget 250k, pass). Every position ≥ 150,
with the world calls and the three districts adding most besides the always-on ones:

(22, 44) 182 [world 135, triggers 9: pace 18, hq 16, tax 12]; (0, 44) 179 [131, 10: hq 17, studio 15, catalyst 13];
(22, 22) 178 [135, 5: hq 17, tax 15, pace 15]; (44, 22) 176 [132, 6: tax 17, hq 16, consulting 15];
(44, 44) 176 [131, 7: pace 17, tax 13, consulting 13]; (-22, 22) 172 [129, 5: catalyst 19, audit 17, hq 15];
(22, 88) 170 [119, 13: studio 20, rfp_gate 18, pace 18]; (66, 44) 169 [125, 6: consulting 18, pace 16, lnd 12];
(44, 66) 165 [117, 10: pace 19, studio 13, tax 10]; (66, 66) 164 [120, 6: pace 18, consulting 15, lnd 11];
(88, 44) 164 [121, 4: consulting 19, lnd 18, rnr 13]; (88, 66) 164 [120, 6: lnd 18, pace 17, consulting 14];
(-44, 66) 163 [119, 6: studio 23, toolkit 18, catalyst 14]; (66, 0) 163 [122, 3: consulting 20, tax 18, audit 13];
(-44, 44) 162 [122, 2: studio 21, catalyst 19, culture 13]; (44, 0) 162 [120, 4: tax 18, consulting 17, audit 17];
(-22, 88) 161 [120, 3: studio 23, rfp_gate 19, toolkit 13]; (-22, 44) 160 [120, 2: audit 17, studio 16, catalyst 16];
(22, -22) 160 [117, 5: tax 17, audit 17, culture 14]; (22, 110) 160 [111, 11: rfp_gate 22, pace 18, studio 14];
(88, 0) 159 [117, 4: rnr 21, consulting 17, tax 15]; (88, 22) 158 [115, 5: consulting 20, rnr 14, tax 11];
(44, -22) 157 [114, 5: tax 19, audit 17, consulting 13]; (44, 88) 157 [109, 10: pace 18, studio 15, rfp_gate 14];
(66, 88) 157 [111, 8: pace 18, studio 12, consulting 11]; (0, -44) 155 [110, 7: innovation 18, audit 18, tax 11];
(66, -22) 155 [115, 2: tax 19, audit 16, rnr 14]; (44, 110) 154 [107, 9: rfp_gate 20, pace 18, studio 11];
(88, -22) 154 [111, 5: rnr 24, tax 18, audit 9]; (88, 88) 154 [111, 5: lnd 17, pace 17, consulting 10];
(0, 110) 153 [102, 13: rfp_gate 22, studio 16, toolkit 9]; (22, -44) 152 [105, 9: tax 17, audit 17, innovation 14];
(66, 22) 152 [111, 3: consulting 19, tax 14, hq 9].

**What draws them** (per-object trace of `renderBufferDirect` at (88, -22), plus the split above):
- **~66 calls are drawn at every position**, whatever is in view: the cart **20** (`cart_body`, `_rollbar`, `_lamps`,
  `_seats`, `_trim`, 4 × `wheel_*` + 4 × `wheel_*_hub`, 3 antenna parts, 4 `light_*`, 1 unnamed MeshBasicMaterial);
  base **14** (one merged static mesh per material, the ground, and instanced trees/lamps/collectables whose instance
  bounds span the arena); the RFP Gate's **12** dynamic letter/cone batches (`rfp_gate:dyn:letter-*`, `cone`:
  `frustumCulled = false`, `src/world/dynamicProps.js:72`) seen even from (88, -22), 120 m away; showcase **12**
  (mascots 10, `src/showcase/mascots.js:68`; champion plates/posts 2, `src/showcase/champions.js:70,74`, all
  `frustumCulled = false`); sky, floor-outer, blob and car shadows, glow, fence, floor labels **~8**.
- **The iso camera sees 5–8 districts at once** from most points (each district is 15–24 calls: one merged mesh per
  material plus its own batches), e.g. (22, 44) draws pace, hq, tax, rfp_gate, base and more.
- **Area triggers are one draw call each** (`src/world/areas.js`, one ShaderMaterial mesh per area): up to 13 at the
  RFP Gate (Decade Drive `year_1…8`, gate pads).

### 3. First load (production build via `vite preview`, cold cache, cache disabled, headless Chrome)
| Network | Start enabled | DOMContentLoaded | load | Before Start | Within 15 s |
|---|---:|---:|---:|---|---|
| Fast 4G (9 Mbps down, 1.5 up, 60 ms RTT) | **6.46 s** | 1.60 s | 2.35 s | 46 files, 7.99 MB raw / 5.37 MB on the wire | 54 files, **9.17 MB raw** / 6.58 MB wire |
| unthrottled (localhost) | 0.97 s | 0.33 s | 0.36 s | same 46 files | same 54 |
`vite preview` gzips JS/CSS/JSON (1.41 MB for the bundle on the wire); the offline share servers don't, so a
recipient reads raw bytes. Budget: 9.17 MB raw < 10 MB **pass** (S5 8.74 MB; the 0.43 MB gap is the outer ring
counted here, as on fast 4G 8 files (outer-ring GLBs/bakes) arrive after Start). Largest: JS 3.94 MB, HQ bake 0.44 MB,
Draco decoder 0.29 MB, `district_base.glb` 0.22 MB. 0 HTTP errors, 0 console messages. "Time to interactive" here =
Start enabled; Lighthouse's TTI is below.

### 4. Console and leaks (dev server, headless, GPU)
- **On load** (high tier, default): no errors, no warnings (only Vite's debug lines).
- **Medium and low tier on load** (`?quality=medium|low`, production build): one warning, `THREE.WebGLProgram:
  Program Info Log: (198,12-86): warning X3595: gradient instruction used in a loop with varying iteration` (FXAA,
  the medium/low AA mode, compiled by ANGLE D3D11). High tier (SMAA) prints none.
- **After 2 minutes of driving** (W held, A/D alternating every 2.5 s, Shift bursts, a respawn every 20 s): 0 errors,
  0 warnings, 0 messages.
- **10-minute district loop** (11 laps over the 14 spawns, 2.5 s of W at each; GC forced before every sample): only
  22 `[trigger] entered …` dev logs, 0 warnings/errors. No leak:

  | Sample | t (s) | Geometries | Textures | Programs | Scene objects | JS heap MB |
  |---|---:|---:|---:|---:|---:|---:|
  | after Start | 0 | 94 | 33 | 31 | 538 | 39.5 |
  | after 2 min drive | 121 | 134 | 36 | 33 | 538 | 40.6 |
  | lap 1 | 174 | 313 | 53 | 37 | 538 | 41.4 |
  | lap 2 | 229 | 322 | 53 | 37 | 538 | 38.6 |
  | laps 3–11 | 284–722 | 322 | 53 | 37 | 538 | 38.7–38.8 |

  The growth up to lap 2 is first visits (labels, LOD twins, district reveals), then flat for 8 minutes. fps at the
  end 85 (p99 11.9 ms, headless cap). Nothing is ever disposed either (doc 15 F4.4 "dispose on unload" has no unload
  to hook yet: all 15 districts stay resident).

### 5. Lighthouse 13.6.0 (production build via `vite preview`, headless, default throttling)
| | Performance | Accessibility | Best practices | SEO |
|---|---:|---:|---:|---:|
| Mobile | **47** | 100 | 100 | 82 |
| Desktop | 80 | 100 | 100 | 82 |
Mobile: FCP 0.8 s, LCP 8.5 s, TBT 1,790 ms, Speed Index 3.4 s, TTI 10.0 s, CLS 0.014, JS boot-up 4.0 s, 6,423 KiB
transferred, "unused JavaScript" 178 KiB. Desktop: FCP 0.2 s, LCP 1.5 s, TBT 350 ms, TTI 1.9 s. SEO fails: no
`<meta name="description">` in `index.html`, and `robots.txt` (the preview server answers it with index.html, so
Lighthouse finds "140 errors"; no robots.txt exists). This was the load screen only; QA §6's per-screen a11y flow was
not re-run.

### 6. Code
- **JS vs TS**: 102 JS modules in `src/`, 11 `.mjs` tools/scripts, **0 TS**; no `tsconfig.json` or `jsconfig.json`.
- **Modules over 400 lines**: `src/config.js` 1,289; `src/debug/navTest.js` 1,141; `src/main.js` 612;
  `src/camera/isoFollowCamera.js` 553; `src/vfx/index.js` 497; `tools/generate-matcaps.mjs` 487;
  `src/vehicle/simVehicle.js` 486; `src/debug/audioTest.js` 438; `src/world/areaMarkers.js` 420.
- **WebGPU migration surface**:
  - `onBeforeCompile` patches (3): `src/render/materials.js:175` (matcap effects, every world material),
    `src/render/floorGradient.js:93` (ground), `src/showcase/labels.js:212` (atlas rect + reveal).
  - `ShaderMaterial` (11): `src/render/sky.js`, `src/world/areas.js`, `src/world/areaMarkers.js` (fence, labels),
    `src/vfx/{particles,fireworks,ribbon,speedLines,portal}.js`, `src/vfx/stamp.js` (2).
  - `EffectComposer` chains (2): `src/render/post.js:119` (RenderPass, UnrealBloomPass, SMAAPass/FXAA, 2 × TiltShift
    ShaderPass, Glow ShaderPass, Vignette ShaderPass, OutputPass, MSAA `WebGLRenderTarget`) and
    `src/debug/benchmark.js:154` (debug only).
- **TODO / FIXME / HACK / XXX**: none in `src/`, `tools/`, `scripts/`, `blender/scripts/`.
- **Files doc 15 expects**: `docs/memory/assets.md` missing, `docs/memory/design-system.md` missing, `GEMINI.md`
  missing, `tsconfig.json` missing.

### 7. Ranked defects (F1)
**Blocker** (fails a CLAUDE.md rule 5 budget)
1. Draw calls over 150: worst 182, 33 of 101 positions, 5 of 13 district views (pace 181, studio 165, lnd 165,
   rfp_gate 160, consulting 160) and the RFP Gate / HQ plaza bookmarks. Causes: ~66 always-drawn calls (cart 20 in
   `public/models/cart.glb` via `src/vehicle/arcadeVehicle.js`; never-culled batches in `src/world/dynamicProps.js:72`,
   `src/showcase/mascots.js:68`, `src/showcase/champions.js:70,74`; arena-wide instanced base props), one call per area
   trigger (`src/world/areas.js`), and 5–8 districts in the iso frustum at once. (F4.1)

**Major**
2. JS bundle 1.43 MB gzip, one chunk; 73 % is Rapier's WASM inlined as base64 (`@dimforge/rapier3d-compat`,
   `src/core/physics.js`). Lighthouse mobile perf 47 (TBT 1.8 s, LCP 8.5 s, boot-up 4.0 s). (F4.2)
3. The QA "Re-running" sweep snippet (`docs/pursuit-arena/QA-checklist.md`) can measure the previous position's view
   when frames are throttled; S5's 175 / 27 are suspect and QA §7 understates the debt. (F3 should own the sweep.)
4. Console warning on medium and low tiers (FXAA X3595 under ANGLE D3D11, `src/render/post.js` FXAA pass): breaks
   "no console warnings" on two of three tiers.
5. Nav test F7:toolkit (a Red Tape Wall brick 2.217 m from home after a reset; F0, not re-run here):
   `src/showcase/resetPads.js`, `src/world/dynamicProps.js`.
6. Doc 15 F2 files missing: `docs/memory/assets.md`, `docs/memory/design-system.md`, `GEMINI.md`.

**Minor**
7. Debug tools and lil-gui ship in production (~40 kB raw, static imports `src/main.js:15–24`).
8. No KTX2 / meshopt; Draco decoder (0.29 MB) is on the first-load path.
9. SEO 82: no meta description in `index.html`; no `robots.txt` (internal audience, so low priority).
10. Over-400-line modules (list in §6), led by `src/config.js` 1,289 and `src/debug/navTest.js` 1,141; 0 % TypeScript.
11. Fast 4G: Start appears at 6.5 s, the outer ring (8 files) still streams after Start (fine by design, but the
    S5 note "finishes before Start" holds only on a fast link).
12. Low tier saves no draw calls (`src/config.js` `qualityTiers`), only triangles and post cost.

## Share baseline 2026-11-28
S0 of `docs/pursuit-arena/14-share-handover-prompt.md`: measured only, no fixes. Package built from HEAD `3282788`
into a scratch folder with the packager's own steps (paths overridden, repo `share/` untouched), unzipped to a fresh
folder outside the repo named `Test Folder ü 测试`, and tested there.

### 1. Repo and artefacts
| Artefact | Date | Bundle | Matches |
|---|---|---|---|
| `dist/` | 2026-11-13 15:05 | `index-CGnMvj6d.js` | **HEAD** (`diff -rq` against a fresh HEAD build: identical) |
| `share/` (git-ignored) | 2026-10-25 21:11 | `index-C5zLSVTT.js` | `fae80fd` Phase 11 |
| `pursuit-arena-share/` (untracked, **not** ignored; deleted in S1) | extracted 2026-11-28 10:25, content 25 Oct | `index-C5zLSVTT.js` | identical to `share/` |
| `pursuit-arena-share.zip` (ignored) | 2026-10-25 21:11 | `index-C5zLSVTT.js` | `fae80fd`, 60 entries |
| `dist.zip` (**tracked in git** since `7577994` initial commit; deleted in S1) | 2026-09-22 19:46 | `index-lHHz82y-.js` | older than any commit; entries under `dist/` |

HEAD holds R0 `9563bbf`, R1 `abdc09c`, R2 `b2b05b6` and `3282788` "g2" (area markers, reset pads, board reveal, +205
lines of navTest). There is **no CHANGELOG or progress entry calling g2 "R3"**, so "R3 is in the build" is unconfirmed.
`content:check` OK (43 nodes, **23** placeholder); `probe:feel` 19/19 + 2 axis checks; build OK (JS 3,942.16 kB, gzip 1,426.31 kB).

### 2. Fresh package (HEAD)
Raw **21.6 MB**, zip **16.6 MB** (Phase 11: 9.3 / 4.9 MB). 124 files: 44 webp, 19 pdf, 19 glb, 16 jpg, 13 png, 3 js,
1 each of wasm, svg, css, html, json, md, py, mjs, bat, command. Folders: content 13 MB (docs 11 MB, site 2.0 MB),
assets 3.8 MB, textures 2.7 MB (bake 2.2, matcaps 0.5), models 2.0 MB, draco 1.1 MB. 0 `.DS_Store` this time (the
packager only strips the top-level one). Python `zipfile.testzip()` clean. **No top-level folder**: 11 entries at root.

### 3. Content-Type (curl, both servers from the unzipped copy)
| ext | serve.py (py 3.11, Windows) | serve.mjs (Node 24) | correct? |
|---|---|---|---|
| html js mjs css json wasm glb png jpg svg md | as in TYPES | as in TYPES | yes |
| **webp** | application/octet-stream | application/octet-stream | **no, both** |
| **pdf** | application/pdf (from OS mimetypes) | application/octet-stream | **node no** |
| py / bat / command | text/x-python / text/plain / octet-stream | octet-stream ×3 | harmless |

Chrome still shows the webp images (all 14 in the gallery loaded) only because it sniffs them: adding `nosniff` without
adding webp to TYPES would break every picture. PDF in headless Chrome: Python **displays** it (`document.contentType`
application/pdf); Node **downloads** it (`Browser.downloadWillBegin`). Python's non-TYPES answers come from the
Windows registry, so they can differ on a Mac.

### 4. Robustness
| Case | serve.py | serve.mjs |
|---|---|---|
| `GET /%E0%A4%A` (malformed) | 404 | **crash: URIError at serve.mjs:31, process exits** |
| `/../py.log`, `/%2e%2e/py.log` (real escape) | 404 | 404 |
| `/..%5cpy.log` | 301 to `…/`, then serves index.html (odd, no leak) | 403 |
| `/assets/` (no index) | **200 directory listing** | 404 |
| HEAD / | 200, correct length | 200 |
| `Range: bytes=0-99` on 222 KB glb | **200, full body** | **200, full body** |
| 50 parallel GETs of the 3.9 MB bundle | 50 × 200 | 50 × 200 |
| install path with spaces + ü + CJK | starts and serves | starts and serves |
| Cache-Control / nosniff | none | none |

### 5. Headless Chrome, all off-machine requests blocked (CDP Fetch + host-resolver rules)
Both servers: Start button after **843–1164 ms** (Node) / **868 ms** (Python) from navigate (warm disk, SwiftShader);
Start → HUD; 10 s of `W` (HUD speed 56); panels opened through Explore: roster `audit_managers`, PDF list
`innovation_2` (13 PDFs), gallery `culture_4` (14 images, 0 broken), feed `culture_1` (birthday feed: 0 rows today,
1 entry in the seed), metrics `lnd_3`. **0 off-machine requests, 0 exceptions, 0 console errors** in the app. Only
error seen: `favicon.ico` 404 from the PDF viewer tab (Python run); a strict console gate in S3 would trip on it.

### 6. Privacy (whole package; PDFs via pdftotext **and** decompressed PDF streams)
- Bundle `index-CGnMvj6d.js`: **10** distinct addresses, all `@deloitte.com`: 8 list-like mailboxes and **2 on the
  people list** (`abo…`, `ric…`). The seed has 10 distinct addresses (doc 14 says 11). All 103 people-list names are
  in the bundle.
- **PDFs: pdftotext finds 0 addresses, but 16 of 19 PDFs carry them in link annotations** (`mailto:`): 4 people-list
  addresses (`smo…` and `abo…` in 13 PDFs, `kum…` 7, `kas…` 3) plus `uso…`, `exp…`, `tim…`, `usi…` (not on the list,
  may be mailboxes). Doc 14's "two contain emails" undercounts. A pdftotext-only scan (as S4 suggests) would pass them.
- People-list names in PDF text: 1–2 in each of 9 PDFs (Intelligence Updates, PCoE guidance).
- Phone patterns: 3 hits, all false positives (sRGB constants in the bundle).
- Tooling: MSYS `pdftotext` can't open a path with non-ASCII characters (exit 1, no message).

### 7. Doc claims the audit contradicts
- README "Sharing": "fixed MIME types" (webp/pdf wrong); "Unzip anywhere" (no root folder, so files scatter).
- Content-editing guide §6: same unzip step; it doesn't say the package is internal-only or that it now runs ~17 MB.
- QA §8: header "Phase 11 (2026-10-25)"; "9.3 MB / 4.9 MB" (now 21.6 / 16.6); "Runs offline ✅" evidence is from
  `fae80fd`, not HEAD. QA elsewhere: "40 still placeholder" (23). "First load < 10 MB" and "< 150 draw calls" match
  CLAUDE.md rule 5; **doc 14 says the rules are 5 MB / < 100, which contradicts CLAUDE.md** (owner to decide; decided 2026-11-28: CLAUDE.md's 10 MB / 150).
  First load was not measured in S0.
- AGENTS.md: accurate, but doesn't mention the stale `pursuit-arena-share/` or `dist.zip`.

## Next
0. **Doc 15 F4**: KTX2 / meshopt, disposal on unload, the JS aim (draw calls already met). `npm run verify` is
   the gate for every change from here (thresholds in `verify.config.json`). F5: paving tiles. F6: TypeScript and WebGPU/TSL. F7: onboarding, gamepad pan and menu focus. F8, F9. Status
   per doc: `docs/pursuit-arena/README.md`.
   Owed by people:
   - the human checklist in lookdev/V8 §6, plus the hand checks in lookdev/V1 §6, V2 §7, V5 §5, V6 §4 and V7 §4;
   - Brand: logo, typeface (Inter is a placeholder), palette;
   - the 2020-laptop frame rate.
   Rebuild the share zips before any hand-over: the last ones were made at `afc4f45`.
1. Pursuits team confirms rosters (`docs/content-backup/data/people.csv`) → add confirmed ids to `CONFIRMED_TEAMS` → re-run import.
2. Birthdays/service-anniversary feeds; Decade Drive Years 1–10; Israel Catalyst roster.
3. Layer 2 leftovers: Leadership balcony (needs consent for photos), Studio follow-the-sun clock, Research
   library, applauD wall + applause SFX, Chronicles kiosk ticker, Scoop cart, design-library shelf, Toolkit PDF
   binders, issue covers rendered from the PDFs (needs a PDF renderer in the import), split-flap SFX. Re-measure on a
   2020 iGPU laptop; re-run the 101-position draw-call sweep; hand-drive a lap and check touch + 360 px.
4. LD0–LD11 look-dev.

## Known issues
- 9 colleagues placed with low confidence ("team to confirm"); the Israel Catalyst roster (3) is inferred from creation order.
- Birthday/service names exist only inside banner images in the export (not imported).
- `_to_delete/` holds temporary PNGs, superseded script copies and build-check zips: safe to delete.
- Not yet from the reference: paving tiles along paths, in-world start label (R4), warm bounce done in V1. The area fence, floor key labels, reset pads and board reveal are R3 (`3282788`).
- Red Tape Wall reset pad: one brick lands 2.2 m from home (nav test F7:toolkit).
