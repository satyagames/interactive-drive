# Progress

## Done
- Phases 0–11 (mechanics parity, arena, gamification, VFX, SFX, UI, art pass, QA): see CHANGELOG.md.
- Look-dev prompt pack written (docs/pursuit-arena/08–10); LD phases not started.
- 2026-11-12: 2D PursuitArena content imported (backup in docs/content-backup/, runtime in content/arena.seed.json,
  public/content/site, public/content/docs). content:check OK (43 nodes, 23 placeholder); build OK.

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
0. Doc 15: the owner answers its three decisions (budget text, GitHub privacy/history, audience), then F1 (ground-truth
   refresh, measure only). Owner's human checks in QA §8. F7:toolkit (reset-pad brick) is a Dev item, F4 or earlier.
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
- Not yet from the reference: paving tiles along paths, in-world start label (R4), warm indirect bounce in the matcap shader (R5). The area fence, floor key labels, reset pads and board reveal are R3 (`3282788`).
- Red Tape Wall reset pad: one brick lands 2.2 m from home (nav test F7:toolkit).
