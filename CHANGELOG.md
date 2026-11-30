# Changelog

Pursuit Arena build log. One entry per phase (see `docs/pursuit-arena/06-phased-prompts.md`).

## V8 open item — mobile start screen paints before the bundle (2026-11-30)

Lighthouse mobile (start screen, production preview, Lighthouse 12.8.2, simulated slow 4G and 4× CPU):
performance **35 → 97** (two runs), accessibility 100 → 100; FCP 8.3 → 1.2 s, LCP 12.4 → 1.2 s, TBT 970 → 190 ms, CLS 0.051 → 0.017.

- **Copy in the HTML**: the `ui-strings-in-html` Vite plugin (`vite.config.js`) writes every `data-ui` text,
  `data-ui-aria-label` / `data-ui-title` attribute and the `<title>` into `index.html` from `content/ui.json`, in dev
  and at build. The copy still lives only in content JSON, and an unknown key fails the build. `applyUiStrings()`
  still runs at start-up.
- **Tiny entry**: `src/boot.js` (3 kB) is the page's script. It loads the stylesheet and, once the browser reports
  first contentful paint, imports `main.js` (1.1 MB) and Rapier (`src/core/rapierLoader.js`, its own 2.9 MB chunk)
  in parallel. Chunks load by relative URL, so `base: './'` and the share packages are unchanged. The entry is
  `boot-*.js` and the app chunk keeps the bundle's name `index-*.js`, which is the file the privacy allow-list
  approves to carry names. privacy:scan reads 70 approved and needs no new approval.
- **Shader warm-up**: `post.warmUp()` links the programs for the scene and every post pass with `compileAsync`
  (parallel where the browser has it) before Start shows. The first composed frame used to link about 20 programs
  in one long task, which made the TBT spike and the hitch at Start.
- First load is still **9.66 MB**. content:check, build, test:serve, probe:feel, nav and audio tests pass, and
  `npm run package:share` passes. Evidence: `docs/pursuit-arena/lookdev/V8/data/lighthouse-mobile-after.json`.

## F3 — One verification gate (2026-11-30)

Plan: `docs/pursuit-arena/15-finish-line-prompt.md` F3, approved 2026-11-30. Owner's choices: the hook runs the quick
gate; `core.hooksPath` is set for this repo; the soak runs 10 game-minutes, fast. Evidence:
`docs/pursuit-arena/lookdev/F3/`.

- **`npm run verify`** (`tools/verify.mjs`) prints one table and exits 1 on any FAIL. It runs:
  - content, docs, test:privacy, test:serve, probe:feel;
  - build, then privacy:scan of `dist/`, then JS size (first paint and every chunk);
  - in headless Chrome against its own Vite: the nav test (86), audio (23), badges (22), the 14 views on high (calls
    and triangles), hover cost, console;
  - a 10-game-minute soak (`src/debug/soak.js`: every district, panels, menu, a respawn; geometry, texture and heap
    growth);
  - first load on a production preview, and the collider probe.

  `--quick` skips badges, soak and the collider probe. `--only=` runs single steps, and `--config=` takes another
  thresholds file.
- **Thresholds** only in `verify.config.json`, each with its reason; a `debt` list for known failures (empty).
- **Pre-push hook** `.githooks/pre-push` (quick gate; `git push --no-verify` to bypass); `core.hooksPath` set locally.
- **Today:**
  - full PASS in 3 min 54 s: draw calls 140 worst view, triangles 145k, first load 9.66 MB, soak growth 0 / 0 / 0.2
    MB;
  - quick PASS in 54 s.
- **Deliberate breaks:** a broken doc link, a 100-call budget, a planted leak, and the hook on a strict config each
  FAIL with exit 1.
- **Found:**
  - the collider probe wedges the car at the Audit ledger in about 1 run in 3 (open item; verify retries and warns);
  - the nav flicker control needs the tests to run from the spawn (ordered so).

## F2 — Documentation and memory hygiene (2026-11-30)

Plan: `docs/pursuit-arena/15-finish-line-prompt.md` F2, approved 2026-11-30: keep doc 11's number with an index; doc
13 is superseded; commit on `arena/phase-11` after fast-forwarding it to the mobile start-screen fix.

- **`npm run docs:check`** (`scripts/checkDocs.mjs`, no dependencies). It fails on:
  - a broken relative link or heading anchor in any tracked markdown file;
  - a numbered doc whose H1 doesn't match its number;
  - a doc missing from the index;
  - CLAUDE.md ≠ GEMINI.md;
  - AGENTS.md at 150 lines or more.

  Its first run found the missing index, the missing GEMINI.md and one broken link (`content/projects.json`, removed
  in Phase 4; blender-conventions fixed). It now passes on 52 files.
- **Docs index** `docs/pursuit-arena/README.md`: every doc with its status, the 11/12 numbering note, doc 13 recorded
  as superseded, and the reading order. Status blocks added to docs 15 and 16.
- **AGENTS.md** (146 lines):
  - "Where things stand and how to resume";
  - the working rules shared by every prompt pack;
  - the full command list and the browser tests;
  - the lookdev harness.
- **CLAUDE.md** gets a tool-neutral heading and the full source-of-truth list. **GEMINI.md** is a byte-for-byte copy
  of it.
- **`docs/memory/design-system.md`**: colour, type, components, motion and accessibility, each value cited to its
  source.
- **`npm run assets:manifest`** (`scripts/assetManifest.mjs`): a per-GLB / per-texture table in
  `docs/memory/assets.md`. 19 GLBs, 3,001,004 B, 133,898 visual triangles. A second run changes nothing.
- **Doc 08** re-verified at `897258b`: §A has 40 done, 3 partial, 2 missing, 1 n/a. Row 13 (screech) was stale and is
  corrected.

 — two layout findings fixed (2026-11-30)

- **Reset pads**: the RESET plate fades out while the pad's ENTER / TAP label shows (they stood on the same line to
  the camera) and returns when you leave (`src/world/areaMarkers.js`; nav F6 asserts it).
- **Floor titles**: `blender/scripts/gen_district.py` builds each district's title last and moves it on a 1.5 m grid
  when a raycast towards the camera finds more than 15 % hidden: PACE 75 → 7 %, Tax 44 → 23 %, Toolkit 28 → 4 %, R&R
  20 → 3 %, Consulting 19 → 3 %. `npm run art:build` rebuilt the arena.
- art:validate, probe:colliders, nav 86/86, audio 23/23 pass; console clean; draw-call sweep identical and per-object
  attribution unchanged except the `vfx:glow` transient. Evidence: `docs/pursuit-arena/lookdev/V8/fix/`.

## V8 — QA and records (2026-11-30)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V8 (approved 2026-11-30: one-off Lighthouse; reference
three-ups kept outside the repo). Board: `docs/pursuit-arena/lookdev/V8/README.md`. App measured at `afc4f45`.

- **Full set re-run**: probe:feel, probe:colliders, content:check, privacy:scan, test:privacy, test:serve, build all
  OK; nav **86/86** (flicker sweep 0/16), audio **23/23**, badges **22/22**, console clean on every tier.
- **Budgets**: draw calls worst **114** of 101 positions (V0: 175), 0 at 150 or over; triangles 146k; first load
  9.66 MB; GPU 0.5–1.0 ms a frame on this machine (per-effect costs within its noise).
- **Lighthouse**: accessibility 100 on the start screen (mobile, desktop) and on all 11 menu steps at 1280 and 360 px;
  performance 82 desktop, **35 mobile** (open item: start-screen copy waits for the 4 MB bundle).
- **Modes**: reduced motion, touch at 360 px, keyboard only and a gamepad stand-in each pass end to end.
- **Share packages** from `afc4f45`: full 17.1 MB, lite 7.4 MB, every gate and 30/30 smoke checks each (local only).
- **Fixed**: the badge test's newsstand step parked outside V3's drawn reach on a diagonal cover (dev-only test).
- **Records**: QA-checklist re-statused (draw calls ✅, nav ✅, new V5–V7 rows and hand checks), doc 08 rows 23–31 and
  34–40, V0 → V8 board, human checklist. New open items: mobile perf, Toolkit reset-pad label overlap, Toolkit floor
  title hidden behind a house.

## V7 — Mouse interactions (2026-11-30)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V7 (approved 2026-11-30: a signpost arm click opens its link;
the floor arrows fly the view; a click reaches 90 m from the camera). Board: `docs/pursuit-arena/lookdev/V7/README.md`.

- **Hover and click in the world** (`src/world/pointer.js`, `settings.pointer`): 145 analytic target boxes registered by
  areas, exhibit hotspots (per frame, cover and signpost arm), the floor arrows and the mascots. Hover gives the
  pointer cursor, a shared-uniform brighten (no pass, no draw, under the bloom threshold), a tick and an HTML tooltip;
  a click (< 6 px, < 250 ms) does what Enter does there, a floor arrow pans the view down its spoke, a mascot waves
  and speaks. Nothing reacts through the HUD, minimap or panels, during the opening or with a menu open; a fixed
  collider in front stops a hover through buildings.
- **Touch and keyboard**: tap = click, long press = tooltip; Tab from the game opens "Things in view" (a button per
  object on screen; focus lights it, Enter acts, Esc back to the game). Optional click-to-nudge for light props, off.
- **Measured**: hover in one frame (17.6 ms worst); 0.042 ms mean per frame at 1080p with the mouse moving; hover adds
  0 draw calls; 14 views × 3 tiers and the 101-position sweep unchanged against V6 (`vfx:glow` transient only); first
  load 9.66 MB; Lighthouse a11y 100.
- **Gates**: nav 86/86 (new section G, 18 checks), audio 23/23 (hover tick), probe:feel within tolerance,
  probe:colliders, content:check, privacy:scan, test:privacy, test:serve, build OK; console clean on all tiers.

## V6 — The grand entry at the RFP Gate (2026-11-30)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V6; storyboard `docs/pursuit-arena/lookdev/V6/storyboard.md`
(approved 2026-11-29: floor loading label, `localStorage` for returning visitors, one-off Lighthouse). Board:
`docs/pursuit-arena/lookdev/V6/README.md`.

- **Loading in the world**: "Loading…" with a progress line on the floor at the gate, then "Press Enter / Tap to
  start" (pulsing), over the warm floor with the world held out of sight; the HTML start screen is now a light layer
  (title card, progress bar, status, focused Start button). The black card with the filling "10" is gone.
- **The opening** (`src/world/opening.js`, `settings.opening`): ring and whoosh from the gate; the golden "10" lands
  (dust, thump); PURSUIT then ARENA fall in reading order; one crane from a higher, wider pose (azimuth fixed); the cart
  drops from 12 u, blinks and honks; control live at 3.0 s with controls painted beside the car and an HTML caption.
  Any press before then skips to the end state (it doesn't also drive); driving after cancels what still moves.
- **Versions**: full once per browser, then a 1.5 s short version; reduced motion fades. `?opening=` forces one.
- Percy's bubble waits for the opening to end; letters left standing are re-settled once ground contacts exist.
- **Measured**: control at 3.08 s (full), 0.73 (short), 0.82 (reduced); letters asleep, worst tilt 0.02°; no draw-call
  rise after the intro (14 views × 3 tiers, `vfx:glow` excluded); **Lighthouse a11y 100** on the start screen; first
  load 9.65 MB; videos (canvas, WebM) and page frames in the board.
- **Gates**: probe:feel within tolerance (physics untouched), probe:colliders, nav 68/68, audio 22/22, content:check,
  privacy:scan, test:privacy, test:serve, build OK; console clean.

## V5 — Readable 3D text and a signboard kit (2026-11-29)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V5, with the owner's choices (Inter from Blender's bundle, small
text to the HTML panel, static floor arrows). Board: `docs/pursuit-arena/lookdev/V5/README.md`.

- **Typeface**: Inter Variable 4.001 (SIL OFL 1.1), copied from Blender 5.2's datafiles by `tools/make-fonts.py`:
  a 52 KB Latin web subset (`src/assets/fonts/`) and a static ExtraBold cut for Blender (`blender/fonts/`). HUD,
  menus and canvas atlases use it; atlases wait on `document.fonts.load`. Placeholder until Brand approves a face.
- **Readability rule** (titles ≥ 18 px cap, secondary ≥ 14 px, contrast ≥ 4.5:1, upright signs within ±20° of the
  reading direction) with `settings.signs` capital heights and `signText()` in `src/showcase/labels.js`.
  `lookdev/V5/scripts/readability.mjs`: V4 453 of 453 fail; V5 73 read, **0 fail**.
- **3D text**: PURSUIT ARENA and the golden "10" in extruded Inter from `content/ui.json` (rows re-ordered and spaced
  so they read top to bottom); glyph colliders by convex decomposition in one `collision_*_hulls` node per letter
  (new suffix, `src/world/colliders.js colliderDescsFromProxy`). District floor titles, gate names, the HQ title and
  floor arrows at the Deadline Loop are geometry in existing batches (no new draws).
- **Signboard kit**: standing ENTER/TAP boards facing the camera; people walls get rooftop team titles ("Pending" on
  orange for placeholder teams); Memory Lane, newsstand, wins board, signposts, R&R and the garden keep one short title
  each. Names, roles, captions, dates and row labels live in their HTML panels (mirror map in the board).
- **Size**: sign meshes take white-corner UVs (no AO charts). First load 9.58 → **9.63 MB** (< 10 MB).
- **Measured**: 14 views on three tiers: no rise over V4 once the `vfx:glow` transient is excluded (per-object
  attribution); sweep worst 114, median 76, p90 100 unchanged. Five sweep positions gain one or two draws from new
  sign batches' bounds (listed in the board). Triangles worst view 141.6k.
- **Gates**: art:validate (fit, layout), probe:colliders, probe:feel, content:check, privacy:scan, test:privacy,
  test:serve, build OK; nav 68/68; audio 22/22; console clean.
- **Open**: owner hand checks (board §5); typeface approval; the newsstand's title sign (dropped, Tax view +1).

## V4 — Alignment, spacing and a clean world (2026-11-29)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V4, with the owner's choices (colour families, conservative
declutter, re-spaced pods with smaller areas, shorter far plane). Board: `docs/pursuit-arena/lookdev/V4/README.md`.

- **Layout rules** written in `docs/blender-conventions.md` and **enforced by `art:validate`**
  (`blender/scripts/layout_check.py`): 0.5 m grid in the district frame, 15° yaw, ground contact ±1 cm, overlaps,
  area and gateway clearance, 1.5 m between exhibit clusters, even rows, ≤ 4 colour families; tagged exemptions.
  About 520 findings when first run, 0 now.
- **Pods** re-spaced (pillars 0.7R at ±30°/±60°, territories ±30°/±75°), areas 3.2 m and no longer overlapping; HQ pods
  1.5 m clear of the tower.
- **Grid and contact**: gateposts ±4.5 with the lintel on the caps, landmark offsets on 0.5 m, Decade posts ±5.5, base
  lamps 12 per ring on 30° steps; L&D cap, Toolkit handle and lid, HQ rail and beacon, Consulting gears, Tax coins and
  the Catalyst globe all sit on what carries them.
- **Palette**: every district ≤ 4 colour families (Studio's swatches and pencil exempt).
- **Declutter**: RFP gate "printed lines" removed.
- **Stuck spots the moves created, fixed**: Culture bandstand on a sloped plinth; R&R trophy base slimmer and the spot
  tray 1 m out; Toolkit reset pad beside the wall; a coplanar gear z-fight (nav D) fixed by setting the gear back.
- **Camera far plane** 1000 → 240 m (the fog's end; 128 m clipped visibly); sky dome radius 100.
- **Measured**: sweep (101 positions) worst 114, median 76, 0 ≥ 150, same as V3; 14 views' worst unchanged
  (138 / 136 / 121); triangles worst 125.3k → 116.6k.
- **Gates**: probe:colliders passes; probe:feel OK; nav 68/68; audio 22/22; content:check, privacy:scan, test:privacy,
  test:serve, build OK; console clean.
- **Open**: label facing for radial exhibits (V5); runtime exhibits outside the layout check; the R&R +1 draw call.

## V3 — Collider recheck and fixes (2026-11-29)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V3. Board, numbers and frames: `docs/pursuit-arena/lookdev/V3/README.md`.
Rebuilt with `npm run art:build`.

- **`npm run probe:colliders`** (`tools/collider-probe.mjs`, `src/debug/colliderProbe.js`): headless Chrome against a Vite
  server it starts; landmarks × 4 headings × 3 speeds, ring roads and spokes, arena edge with hops, a drop of every prop
  type, every station-area edge, plus a fit report. Gates: penetration over 5 cm held > 15 steps or > 12 at rest, stuck
  (every escape try moves < 1 m in 2 s), prop below the floor or never at rest, arena edge, area edge off by > 6 cm.
  V2: 130 fails; V3: passes.
- **Fit gate in `art:validate`** (`blender/scripts/fit_check.py`): visuals in the car's band within 5 cm of a collider,
  no collider standing clear of its visual, prop colliders following their visual, props not spawning inside each other.
- **`#debug` → Physics → Show colliders** (zero cost while off) and a quick probe button.
- **Colliders refitted in the generators**: `_hull` proxies, rotated cylinders, `collider_ring()`; easel, piers, caps,
  plinths, tower fins added; HQ portal posts and other invisible walls removed; ramps are solid wedges; trunk hulls.
- **Stuck spots fixed**: HQ portal sunk 0.7 m; HQ "0" opening widened to 4 segments on two round feet; an invisible ramp
  in the Catalyst bridge gap; tree crowns lifted clear of the car (instances never scaled shorter); fingerpost foot
  plate; auto-flip levered towards the roof side.
- **Props**: full-height colliders with a 1 cm inset (was 10 % inside); gear, crayon (now hexagonal), flag, pin, cone,
  plane fixed; cylinder props as prism hulls; extra angular damping for pins, coins, trophies; exact hull volumes. Red
  Tape Wall re-laid (rows on the brick height, header bricks): **F7:toolkit passes**.
- **Exhibits**: Memory Lane frames, newsstand, signpost and star feet collide; mascots use their body hull. Hotspot and
  reset-pad reach is the drawn fence (footprint test; `hotspotRadius`, `resetPadRadius` removed).
- **Gates**: probe:colliders passes; probe:feel output identical to V2; nav **68/68**; audio 22/22; content:check,
  privacy:scan, test:privacy, test:serve, build OK; console clean on all tiers.
- **Budgets**: worst draw calls unchanged (138 / 136 / 121); one real +1 in the R&R view (Audit's tree batch, see the
  board); triangles worst 125.2k; GLBs +16 %; first load 9.58 MB (< 10 MB).
- **Open**: R&R +1 (camera far plane or distance culling), overlapping station areas in 5-station districts (V4),
  0.42 MB first-load headroom.

## V2 — Smooth and bevelled models, Blender pass (2026-11-29)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V2. Board, numbers and frames:
`docs/pursuit-arena/lookdev/V2/README.md`. Rebuilt with `npm run art:build`.

- **Bevel by size** (`polish_lib.bevel_by_size`):
  - each loose part gets 3 % of its smallest side (2–12 cm, at most 0.3 × the side), profile 0.6;
  - segments: 3 on landmark masses ≥ 2 m, otherwise 2 on statics and 1–2 on props;
  - then smooth-by-angle 30° and face-area **weighted normals**.
- **No visible primitives**:
  - rounds get one side per 0.6 m (8–28 sides);
  - `MeshBuilder.ring` sweeps one seamless band (the "0", portal, arches, stadium, gears);
  - blob trees in three families, one per district type, with the trunk painted into the canopy;
  - gateposts get a plinth and cap; pod roofs are stepped.
- AO re-baked and LOD1 twins regenerated.
- **Tints are vertex colours** (`export_arena.py` → COLOR_0; `render/materials.js` keys by matcap; `mergeStatics`
  keeps `color`), so a district needs one material per matcap.
- **Prop batches frustum-cull** (`world/dynamicProps.js`, bounds refreshed when a member moves). Before, all ~70
  were drawn in every view.
- Budgets:
  - kit tree 250 → 320;
  - HQ landmarks 6k → 9k (hero);
  - new `facets=True` / `cap=` options on `MeshBuilder` round shapes.
- **Measured** (same 14 views as V1):
  - draw calls worst 207 → **138**, every view under 150 on high, medium and low;
  - triangles worst 124.6k;
  - GLBs +7.1 %, AO bakes −4.6 %;
  - GPU high −0.32 ms at DPR 1, equal at DPR 2;
  - Khronos glTF-Validator: 0 errors and 0 warnings on all 19 GLBs.
- **Gates**:
  - probe:feel in tolerance;
  - content:check, privacy:scan, test:privacy, test:serve and build OK;
  - audio 22/22;
  - nav 67/68 (F7:toolkit, known); flicker 0 of 16 after raising tree-b's upper blob;
  - console clean on all tiers.
- **Side effect**: the cart and mascots were regenerated through the shared helpers. The cart is 3,188 tris and its
  antenna rod is 8-sided; it needs a human look.
- **Not done**: the letters are still box stacks (V5); colliders are unchanged and not refitted to the new bevels (V3).

## V1 — Reference render stack: bounce, screen floor, warm shadows, reveal, post (2026-11-29)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V1; owner chose the folio-2019 **source values** where doc 16
disagreed. Board, numbers and frames: `docs/pursuit-arena/lookdev/V1/README.md`.

- **New `src/render/shading/`**: GLSL chunks with a TSL port list, shared uniforms and the reveal runtime. Every matcap
  material goes through it via `materials.js`.
- **Warm bounce** on low surfaces facing down or sideways (`settings.shading.bounce`, source numbers × 1.6 m).
- **Floor is screen-space**: four warm-sand corners (`settings.floor`), and the sky dome paints the same colour, so
  there is no horizon edge at any zoom. Matcap fog fades to it. The world-space gradient (doc 02 §2) and its outer plane
  are gone.
- **One shadow colour** (`settings.shading.shadowColor`, a multiplier): it tints the AO bakes, the prop blobs and the
  car blob alike. **One sun** for prop and car blobs. `blobShadows.tint`, `.sunOffsetX/Z` and `shadow.tint` are
  removed.
- **Reveal**: the world rises out of the floor from the RFP Gate on Start (3 s), then the shadows fade in. Hidden
  before Start, instant under reduced motion. Debug → Shading → Play reveal.
- **Matcaps** re-tuned into families (same 13 file names, shared warm bounce and cool sky rim); regenerate with
  `node tools/generate-matcaps.mjs`.
- **Post**:
  - tilt-shift strength 1, on for touch;
  - glow at the source's (0, 0.25), r 0.7, a 0.55, mixed in display gamma;
  - bloom 0.25; vignette off;
  - patched FXAA (`render/fxaa.js`), which removes the X3595/X4000 warnings;
  - DPR high 2 / medium 1.5 / low 1.
- **Measured** (same harness before and after):
  - draw calls −1 to −3 in all 14 views on every tier (worst high 209 → 207), triangles −740;
  - GPU high −0.012 ms and low −0.004 ms at equal DPR;
  - DPR 2 on a 2× display costs +0.27 ms on this GPU.
- **Gates**: probe:feel all 19 in tolerance; content:check, privacy:scan, test:privacy, test:serve, build OK; audio
  22/22; nav 67/68 (F7:toolkit, the same known fail as V0); console clean on all three tiers.
- **Not done**: matcap aliasing (would recolour tinted foliage; moved to V4); labels and VFX are not part of the
  reveal; stretch shadow map (V1.7) needs the owner's OK.

## V0 — Look audit and target board, measure only (2026-11-28)

Plan: `docs/pursuit-arena/16-visual-polish-prompt.md` V0. HEAD `3d52765`; no app code changed. Board, method and the
ranked defect list: `docs/pursuit-arena/lookdev/V0/README.md`; data in `lookdev/V0/data/`, throwaway scripts in
`lookdev/V0/scripts/`.

- **Reference values read from folio-2019's source** (bounce `#d04500` 1.75 / 0.5 / 2, angle 1.5 / 0.6 / 1; floor
  corners; shadow colour `#d04500`; blur strength 1; glow `#ffcfe0` at UV (0, 0.25) r 0.7 a 0.55; DPR 2; far 80).
  Four claims in docs 08/16 corrected: 13 matcaps not 8; tilt-shift stays on for touch; the glow sits lower-left, not
  upper centre; the reveal raises geometry from under the floor rather than colouring it in.
- **Text:** all 861 in-world text instances are under 14 px cap height at 1280 × 720 default zoom (max 9.1, median
  1.8); 408 face away from the camera; newsstand covers 1.27–3.61:1 contrast. System font, anisotropy 4.
- **Colliders:** 2 statics without a proxy (Studio easel, Catalyst near pier); 9 invisible walls > 20 cm and 236 at
  10–20 cm (tree trunks); car clips into tree-c canopies, the HQ portal ring, Champions posts, R&R trays, mascots.
  Scripted drive (1305 runs): 24 stuck (10 at the Catalyst bridge ramp ends), 4 flips, the arena edge holds (136.28 m),
  roads clear. Impact contact depth is 6 cm median / 37 cm max, so V3's 5 cm gate needs a definition.
- **Alignment / clutter:** RFP gate lines float 1.1 m, HQ "0" 0.24 m; a light pole through the Culture bandstand;
  every district uses 5–13 colours (target ≤ 4).
- **Not re-measured:** draw calls (F1 stands: worst 182). Console clean on high; low still prints the FXAA warnings.
- Reference screenshots kept outside the repo (`../_reference/lookdev-V0/`, CLAUDE.md rule 1).

## F1 — Ground-truth refresh, measure only (2026-11-28)

Plan: `docs/pursuit-arena/15-finish-line-prompt.md` F1. HEAD `e41bae2`; no app code changed. Full tables and the ranked
defect list: `docs/memory/progress.md` "Baseline F1 2026-11-28".

- **Build**: one JS chunk 3,943 kB / 1,426.6 kB gzip, CSS 22.2 / 5.1 kB. Sourcemap analysis: Rapier's inline WASM
  (one base64 string) is 2.69 MB raw / 1.05 MB gzip, **73 %** of the gzip; three 557 kB raw; our `src/` ~95 kB gzip.
- **Draw calls** (headless, camera allowed to settle): 101-position sweep worst **182**, median 139, **33** ≥ 150
  (S5 reported 175 / 27 with a snippet that can measure the previous position's view when frames are throttled).
  District views: 5 of 13 ≥ 150 (pace 181). Low tier changes no draw calls. ~66 calls are drawn everywhere (cart 20,
  never-culled RFP letters 12, mascots + champions 12, base 14, sky/shadows/markers ~8). Triangles worst 116.8k (pass).
- **GPU** (RTX 4080 SUPER, timer query): scene 0.30–0.48 ms, full post frame 0.56–0.99 ms high, 0.26–0.52 ms low.
- **First load**, production build, cold cache, Fast 4G: Start enabled 6.46 s, 9.17 MB raw / 6.58 MB wire within 15 s
  (7.99 MB before Start); unthrottled 0.97 s.
- **Console**: clean on load (high), after 2 min of driving and over a 10-minute district loop; medium/low print an FXAA shader warning (X3595, ANGLE D3D11). No leak: geometries 322, textures 53, programs 37, heap 38.8 MB flat from lap 2 to lap 11.
- **Lighthouse 13.6** (load screen): mobile 47 / 100 / 100 / 82, desktop 80 / 100 / 100 / 82 (perf / a11y / BP / SEO).
- **Code**: 102 JS, 0 TS, no tsconfig; 9 modules over 400 lines; 3 `onBeforeCompile`, 11 `ShaderMaterial`, 2
  `EffectComposer` (one debug-only); no TODO/FIXME; `assets.md`, `design-system.md`, `GEMINI.md` missing.
- Gates on HEAD: probe:feel 19/19 (V13 -6.5 %), content:check OK (23 placeholder), build OK, privacy:scan 70 approved.

## F0 — Close-out: R3 logged, S6 rehearsal, human checks (2026-11-28)

Plan: `docs/pursuit-arena/15-finish-line-prompt.md` F0. Commands run 2026-11-28 on HEAD `3ad0f0f`; no code changed.

- **R3 confirmed and logged** (work landed in `3282788` "g2", 2026-11-13, see the R3 entry below). Doc 08 parity:
  #34 Area ✅, #37 Bowling ✅, #38 Project boards ✅, #36 Walls 🟡 (reset works, one brick misses), #39 In-world labels
  🟡 (district labels still don't fade in the reveal).
- **Checks**: probe:feel all 19 in tolerance + 2 axis checks; content:check OK (23 placeholder); nav test 67/68,
  F7:toolkit fails (a brick 2.217 m from home after a Red Tape Wall reset; was 2.217 m in S5 too).
- **S6 Windows rehearsal** (QA §8): both `08dbea9` zips extracted into a path with a space and `ü`; the real `.bat` with
  Python only, Node only, neither, and a Microsoft Store stub stand-in (alone and with Node). Each case did what
  READ ME FIRST says; launcher → URL 238–703 ms; page → Start 319–798 ms on first load. Lite via Node: 0 console errors.
- **Hand-over message** drafted: `docs/pursuit-arena/handover-message.md` (not sent).
- **QA §8**: S6 rows filled; new "Human checks owed" table (Mac + Safari, Firefox, map drag on real mouse/trackpad/
  phone, R2 listening pass, R1 playtest, Explorer double-click). Doc 15 added to the repo.

## R3 — Interaction areas like the reference (2026-11-13, commit `3282788`, logged 2026-11-28)

Plan: `docs/pursuit-arena/11-reference-features-prompt.md` R3. Committed as "g2"; logged in F0.

- **Area fence** (`src/world/areaMarkers.js`): one InstancedMesh of open boxes; an active station area or exhibit
  hotspot gets a fence that rises 0 → 0.8 m (the reference's 0.5 u × our world scale) with back.out(2) in 0.25 s,
  fades upwards, carries slow stripes, and drops on leave. Reduced motion: full height, no stripe motion.
- **Floor key labels**: ENTER (TAP on touch) written on the floor beside the active area on the camera's side, in one
  label batch over a canvas atlas (`content/ui.json` `areas.enterHint` / `tapHint` / `resetPlate`). The floating
  ENTER sprite in `world/areas.js` is gone; the HUD hint and announcer stay the accessible mirror.
- **Reset pads** (`src/showcase/resetPads.js`, `rebuild.showcase.resetPads`): a RESET plate in front of the Red Tape
  Wall and the Strike-a-Win pins; Enter rebuilds the set with the reveal's drop-in tween, bottom rows first
  (`world/dynamicProps.js` `dropIn` with a group, so nothing goes dynamic until all have landed).
- **Board reveal** (`src/showcase/boardReveal.js`): Memory Lane, the newsstand and the wins board fade their pictures
  in from a blank colour within 24 m over 1 s (power4 in/out) and out on leaving (`createAtlasMaterial({ blank })`).
- **Tunables**: `settings.areas.fence`, `settings.areas.label`, `settings.showcase.boardReveal*`, `resetPad*`.
- **Nav test** rows F1–F9 (`src/debug/navTest.js`); F9: the fence + label add at most 2 draw calls.

## S5 — Share package docs and QA records (2026-11-28)

Plan: `docs/pursuit-arena/14-share-handover-prompt.md` S5. Numbers from commands run 2026-11-28 on `08dbea9`.

- **QA checklist**: header re-dated; placeholder count 23 (was 40); §8 rewritten from the S3 package reports
  (full 16.6 MB and lite 6.9 MB zips with SHA-256, every gate, zip read-back, 30/30 smoke from an unzipped copy,
  privacy); the S6 Windows rehearsal, Mac, Firefox rows owned and open; phones marked n/a by design.
- **§7 budgets** (CLAUDE.md rule 5, confirmed by the release owner over doc 14's 5 MB / 100): first load 8.74 MB raw
  / 4.74 MB gzipped (passes < 10 MB); draw calls worst 175, median 138 over 101 positions (**fails < 150**; Phase 11:
  117); triangles worst 116k (passes). The sweep snippet is now written down under "Re-running".
- **Re-run**: badge test 22/22, audio test 22/22, nav test 67/68 (**F7:toolkit fails**: one reset-pad prop ends
  2.2 m from home). Both new failures are open Dev items.
- **docs/memory**: decisions (internal-only; both budget sets shown), progress (S5, `3282788` is in the package).
  README, AGENTS.md and the content-editing guide were already updated in S3; every file they name exists.

## S3 — Share package v2: gates, stamps, smoke test (2026-11-28)

Plan: `docs/pursuit-arena/14-share-handover-prompt.md` S3.

- **One command, gated**: `npm run package:share` (and `:lite`) writes a zip only after: clean git tree (or
  `--allow-dirty`, stamped DIRTY), `content:check`, `probe:feel`, allow-list audience `internal`, build,
  `privacy:scan` of the assembled folder, a Python `zipfile` read-back (CRC, size, Unix mode, UTF-8, one top folder
  `PursuitArena/`), and a smoke test from a copy unzipped into a path with a space. The first failure prints a one-line
  reason and writes no zip.
- **Smoke test** (`scripts/share-smoke.mjs`): both servers' `--selftest`, then headless Chrome/Edge through each
  server with off-machine requests blocked: boot, Start, drive 10 s, Credits stamp, five panels, one PDF; fails on
  any console error, HTTP error, off-machine request or Content-Type not in its own table.
- **Stamps**: `READ ME FIRST.txt` (one screen, INTERNAL), `BUILD-INFO.txt`, `MANIFEST.sha256`, `build-info.json`.
  The app shows "Build <commit> · <date>" on the Credits screen (`src/content/buildInfo.js`, ui.json `credits.build*`);
  a lite copy turns links to left-out documents into "not included in this copy" (`panel.notInCopy`).
- **Lite**: leaves out every PDF (decision B, then the owner's follow-up to meet the 8 MB aim). Full zip 16.6 MB;
  lite 6.9 MB (aim 8 MB met).
- **favicon.ico**: the PDF viewer's `/favicon.ico` request no longer 404s.
- **Gates proven**: dirty tree, a seed missing a title, a planted email in a PDF and a wrong webp type each stop it.
- **Checks**: `content:check` OK (23 placeholder), `probe:feel` all in tolerance, `test:serve`, `test:privacy` OK,
  build OK; full and lite packages 30/30 smoke checks from the unzipped copy.

## S4 — Privacy gate for the share package (2026-11-28)

Plan: `docs/pursuit-arena/14-share-handover-prompt.md` S4. Decisions and inventory: `docs/memory/privacy-status.md`.

- **Inventory**: every runtime file with names, designations, photos, mailboxes or internal documents, with
  audience, basis and owner. Found that 16 of 19 PDFs carry addresses only in their link annotations.
- **Approved by the release owner (A–D)**, internal reviewers only: 12 team/function mailboxes kept; the two
  personal addresses removed (`innovation_4`, `toolkit_4` now say a shared mailbox is coming; the importer drops
  any mailto to someone on the people list); all 19 PDFs in the full package, the 13 Intelligence Updates out of
  `--lite` (S3); rosters and event photos stay for internal review, counts/confirmation before anything wider.
- **`npm run privacy:scan`** (`tools/privacy-scan.mjs`, allow-list `tools/privacy/allowlist.json`): emails,
  phone patterns (separators required in code) and people-list names; PDFs as text, decompressed streams and raw
  bytes. **`npm run test:privacy`**: 12 synthetic cases. Real build: 70 approved, 0 other; a planted address fails.
- **Checks**: `content:check` OK (23 placeholder), `probe:feel` 19/19, `test:serve` OK, build OK
  (`index-B3E43RO2.js`, the seed change only).
- **Not done**: the "INTERNAL" stamp in BUILD-INFO / READ ME FIRST and the `--lite` variant (both S3); the remote
  branch already holds the pre-S4 seed and PDFs (owner to check the repository is private).

## S2 — Offline server hardening (2026-11-28)

Plan: `docs/pursuit-arena/14-share-handover-prompt.md` S0–S2 (S0 measurements in `docs/memory/progress.md`).

- **S1**: stale `pursuit-arena-share/`, its zip and the tracked `dist.zip` deleted; every `*.zip` ignored; the zip is
  now `pursuit-arena-share-<yyyymmdd>-<shortsha>[-dirty].zip` (one at a time); `npm run package:clean`.
- **Servers** (`scripts/launchers/serve.py`, `serve.mjs`, rewritten to one spec): one 28-entry MIME table (adds
  webp, pdf, woff/woff2, ktx2, basis, gltf/bin, ogg/mp3/wav, webm/mp4, txt, ico, map, jpeg); `nosniff` and
  `Cache-Control: no-cache` on every response; GET/HEAD only (405 otherwise); single byte ranges (206, 416);
  strict decoding (malformed `%` or invalid UTF-8 → 400, the Node server used to crash); dot-only segments,
  backslashes and `:` → 403; folders without `index.html` → 404 (Python used to list them); the browser-open
  fallback prints the address. Python skips the reverse-DNS lookup at bind and needs 3.7+.
- **`--selftest`** on each (56 cases on generated sample files) and **`npm run test:serve`**
  (`tests/serve-parity.mjs`): both pass and give identical answers; a planted MIME mismatch fails it.
- **Checks**: from an unzipped package in a path with spaces, `ü` and CJK: every S0 row correct on both servers,
  50 parallel requests fine; headless Chrome with off-machine requests blocked: boot ~0.85 s, drive, five panels,
  14 gallery webp images with `nosniff`, PDF opens in the viewer on both (Node used to download it); 0 off-machine
  requests, 0 app errors. `probe:feel` 19/19, `content:check` OK, build unchanged (`index-CGnMvj6d.js`).
- **Not done**: launchers untouched and not re-run by double-click (S6); Mac and Firefox (by hand). The PDF viewer
  asks for `/favicon.ico` (404, one console line): decide in S3 whether the gate ignores it or the build ships one.

## R2 — Reference audio micro-features (2026-11-13)

Plan: `docs/pursuit-arena/11-reference-features-prompt.md` R2. Techniques and tuning numbers from folio-2019
`Sounds.js` / `Car.js`; code and sounds are ours (still synthesised). New audio test: 22 of 22.

- **Engine progress** (`audio/carSoundModel.js`, no AudioContext inside): forward speed x 2.5 + throttle x 0.4
  (throttle counts 0.5, or 1 while boosting), eased up fast and down slowly (the reference's 0.3 / 0.15 per
  frame, applied frame-rate independently: 90% of a step in 0.11 s up, 0.24 s down). It now drives the three
  engine layers' crossfade, pitch, level (0.4 to 1) and brightness. Cruising reads 0.61, boosting 1, coasting 0.37.
- **Tyre screech**: one on a hard launch from low speed (forward acceleration past 18 m/s²; measured peaks 21.7
  for a standing start, 35.5 with boost) and one on a handbrake slide (sideways past 1.8 m/s at speed). One
  shared 5 s cooldown; volume 0.75 to 1 by how far past the threshold; random pitch 0.9 to 1.1.
- **Impact table** (`settings.audio.impacts`): per class a repeat delay, a speed floor, a speed multiplier,
  volume and rate ranges, and a random rate on every hit. A new `car` class for the car's own body against
  walls. The `impact` event now carries `speed` (m/s). 300 brick hits in a second play 10 sounds.
- **Mute**: a hidden tab drops the master, then suspends the context; coming back restores the visitor's levels
  and their own mute. `M` still toggles.
- **Loop**: a frame delta can no longer be negative (the R1 "tab came back" reset could make the first one so).
- **Audio test** (`src/debug/audioTest.js`, dev builds: **Debug → Run audio test** or `await __proto.audioTest()`):
  P engine progress (6), S screech (7), I impact table (5), V voices and mute (4). V2 renders the loudest case
  offline (engine at full progress, 18 one-shots asked for, 12 playing, master and SFX at 100%): peak 0.81, no
  sample at full scale.
- **Checks**: audio test 22/22 and nav test 55/55 on repeat runs, `probe:feel` 19/19, `content:check` OK,
  `build` OK (JS 3,932.64 kB, +4.2 kB).
- **Departures from the reference, on purpose**: its screech threshold (0.03 units per frame, per frame) is
  only ever reached there by frame-time noise, so ours is a measured launch threshold plus a low-speed gate;
  reversing revs the engine too; synth rates are spread around 1 rather than pitched down like its samples.
- **Not done**: listening. Every number above is measured, none of it has been heard by a person: the screech
  timbre and level, the engine's new rise and fall, and the impact levels need ears (doc 11 playtest list).

## R1 — Harden the navigation features (2026-11-13)

Plan: `docs/pursuit-arena/11-reference-features-prompt.md` R1. Nav test: 55 of 55 (was 31 of 34).

- **R0 gaps fixed**: `F` re-centres (the press is now queued); the return to the car is a timed glide
  (82 m in 1.11 s, was 1.79 s); the PACE oval no longer shares a plane with its plaza and the HQ "1" no longer
  has overlapping faces (generator fixes, `pace` and `hq` regenerated, polished and exported); the iso camera's
  near plane is 1 m (`isoCamera.near`, ten times the depth precision); the dead zone `zoom` field is removed.
- **Interpolation**: the car and props are never blended across a teleport (`render.teleportDistance`, also for
  placements that bypass `respawn`; prop drop-ins and resets clear their history); a tab coming back starts from
  a normal frame. Checked: chase camera, teleport, drop-in, menu pause and resume (navTest A4 to A7).
- **Map look**: pinch uses only fingers that went down on the floor, so a thumb on the joystick is never the
  second finger; a drag never starts on the HUD, the minimap or near the joystick; grab cursor only in the iso
  view; double-click or double-tap re-centres; a focusable **Back to car** chip with an aria-live message;
  click or tap the minimap to pan there (a dashed ring shows where the view is); `Alt` + arrow keys pan;
  `O` eases to the overview and back. Reduced motion makes every pan and zoom transition instant. An area or
  Dash hold no longer counts as driving, so it no longer pulls a panned view home.
- **Camera zones**: the tilt-shift blur eases to 0 with the pitch over Decade Drive, Memory Lane and the
  newsstand (`isoCamera.zones[].tiltShift`); both blur passes are skipped at 0.
- **Shadows**: the car and prop shadow quads carry a depth offset (the car's shadow flickered over lane markings).
- **Nav test**: sections A (7), B (9), E (11, new), C (11), D (17). The flicker sweep names the surfaces that
  fight, can save a crop of them (`captureFlicker`), and its control is a planted coplanar pair.
- **Checks**: `probe:feel` 19/19, `content:check` OK, `build` OK (JS 3,928.42 kB, +6.4 kB).
- **Screenshots**: `docs/pursuit-arena/lookdev/R1/` (panned view with the chip, the overview, the Decade Drive
  zone with the blur off). After only: these features had no "before".
- **Not done**: GPU ms on high and low tiers (no new effect was added; zones skip two passes); Lighthouse
  re-run; the ground AO bake (`base`) was not re-polished after the two district fixes; a hand playtest with a
  real mouse, trackpad, phone and gamepad (doc 11 playtest list); tab hidden and visible on a real tab.

## R0 — Reference features: baseline and audit (2026-11-13)

Plan: `docs/pursuit-arena/11-reference-features-prompt.md`. No feature changes in this phase.

- **Nav test** (`src/debug/navTest.js`, development builds only): **Debug → Run nav test** or
  `await __proto.navTest()`. 34 checks through the real input paths, stepped by hand so a slow or hidden tab does
  not matter: interpolation under uneven 144 Hz frames, drag-to-pan (grab accuracy, idle hold, return, `F`,
  Explore, arena limit), zone pitch easing, and a flicker sweep (3 renders with 4 mm camera nudges at every
  gateway and zone view, at the default zoom and zoomed out, with a control that removes the label depth offsets).
- **Result**: 31 pass, 3 fail. `F` does not re-centre (the press is never queued); a long pan takes 1.79 s to
  return; two coplanar surfaces in the PACE oval flicker when zoomed out. Interpolation, the camera follow, zone
  easing and the label flicker fix all hold.
- **Audit**: doc 08 §A re-marked with file references: 22 done, 17 partial, 5 missing, 1 n/a. The gap list is in
  `docs/memory/progress.md`.
- **Checks**: `probe:feel` 19/19, `content:check` OK, `build` OK (bundle unchanged: the test is not shipped).
- **Not done**: baseline screenshots under `docs/pursuit-arena/lookdev/R0/` (no feature changed); a hand drive.

## Rosters v2, flicker fix, reference depth post-processing, smooth motion, map pan (2026-11-13)

- **Our team rosters rebuilt** (`tools/site-export/teams.py` v2). The 2D export has no section layout, so it was
  reconstructed from Zoomforth section positions and creation batches (e.g. the complete Aug 2026 Audit designers
  grid; the cards created right after the PACE and Israel Catalyst headings), bio CoP lines and the 2020 skills
  survey (CoE vs Studio designers). **All 103 colleagues now appear** (56 high, 38 medium, 9 low marked "team to
  confirm"). Consulting Services designers 1 → 9, Israel Catalyst 0 → 3, Audit designers 26.
- **Flicker fixed**: exhibit label quads (R&R floor labels, People of Pursuits wall headers, all atlas labels)
  z-fought with their backing. One depth offset on the shared atlas material (`showcase/labels.js`).
- **Smooth motion**: render interpolation. The fixed-step physics now exposes `step.alpha`; the car (body, wheel
  spin, suspension) and awake props blend between the last two steps (`settings.render.interpolate`). Measured
  with uneven ~144 Hz frames: car speed variation 1.225 → 0.000 (coefficient of variation). The iso camera follow
  is integrated exactly for a moving target, so frame-time jitter no longer shows (0.031 → 0.004).
- **Reference depth stack** (folio-2019 `setPasses`, own shaders): tilt-shift blur (x then y, 1 − sin(π·y)) and a
  radial glow retinted to the golden-hour palette (`settings.post.tiltShift`, `settings.post.glow`, debug
  folders). Tilt-shift is off on touch (as in the reference) and on the low tier. Pixel ratio stays capped at 1.5
  (the AA cost measurements still apply).
- **Car feel**: the hard speed gate (force on/off every step at full throttle, felt as surging) is now a short
  taper over the top 4% (`arcade.capSoftness`). A small smoothed velocity look-ahead on the camera
  (`isoCamera.lookAhead`). Feel probe: all 19 targets pass.
- **Map navigation**: drag the floor to pan (mouse or one finger; the grabbed point stays under the pointer,
  limited to the arena). Driving eases the view back; `F` re-centres. Wider zoom-out (`isoCamera.maxZoom` 1.8).
  Zone camera angles over Decade Drive, HQ and Memory Lane (`isoCamera.zones`). Controls table, hint and README
  updated.

## LD-C — Layer 2: the content shapes the world (2026-11-13)

Plan: `docs/content-backup/10-3d-integration-plan.md` §2–3. One commit per district (LD-C 1–9).

- **Showcase layer** (`src/showcase/`): exhibits build per district as it loads (streamed ones too) into its
  static group, so the reveal scales them in. Shared canvas-atlas labels (one texture and one draw per label set),
  a merged static builder, and **Enter hotspots** that yield to station areas (HUD hint, one screen-reader
  announcement). `showcase.checkPlacement()` tests every exhibit collider against the arena: all clean.
- **Content**: `exhibits` in `arena.seed.json` (with schema), generated from the backup by
  `npm run content:exhibits`; layout in `src/config.js` → `rebuild.showcase`; labels in `ui.json → showcase`.
- **Percy and five blob buddies**: original low-poly characters (`npm run art:mascots`, 712–980 tris each). Idle
  squash, watch and wave at the car, speech bubble (Percy's greeting; buddies give the next stamp). Konami: a hop.
  Decade Finale: they gather at HQ. Drawn through instanced batches (~10 draw calls for all six).
- **HQ**: split-flap Pursuit Wins board flipping FY26 / FY25 ("site snapshot, not decade totals").
- **Team territories**: People of Pursuits gateway wings, one name tile per roster member on both faces, one lamp
  per person; "Roster awaiting confirmation" in amber while rosters are placeholders.
- **R&R**: 117 knockable Thank It Forward trophies (real dynamic props) in three trays; BrightStar stars sized by count.
- **Culture**: Memory Lane, 27 album frames; the 12 highlight photos stream in within 40 m.
- **Innovation**: The Intelligence Update newsstand (13 covers on a carousel, NEW pulse on the unread newest).
- **L&D**: log-scaled learning bar garden. **Toolkit**: signpost forest, one arm per quick link (32).
- **Chronicles champion hunt**: 20 name plates on the verges between spokes.
- **Badges** (rules in `gamification.exhibitBadges`): People of Pursuits, Gen AI Insider, Chronicles Collector,
  Spot On, Memory Maker. Exhibit cards (albums, issues, links) never count as stations; links never earn XP.
- **Checks**: Debug → Run badge test earns all 22 badges from a clean store; `probe:feel` all within tolerance;
  `content:check` OK; build OK. Per-district draw calls and GPU time: `docs/memory/progress.md`.
- **Drive test (this pass, dev server, 800×600)**: Percy greets at spawn; every exhibit visited by teleport and
  opened with Enter; trophies knocked; a plate collected; the finale gathering seen at HQ. Not yet done: a
  continuous hand-driven lap, a touch-device check, the speech bubble at 360 px.

## 2D site import — PursuitArena content into the 3D arena (2026-11-12)

- **Backup** of the whole 2D PursuitArena site in `docs/content-backup/` (site map, people directory, metrics, 27 photo
  albums, publications, toolkit and links, copy deck, brand and mascots, decade archive, 3D integration plan) plus
  machine-readable `data/*.json` and `people.csv`.
- **Re-runnable importer** `tools/site-export/import_site_export.py` (Python + Pillow + bs4 + pdftoppm); team
  assignments with evidence and confidence in `tools/site-export/teams.py`.
- **Arena content**: every station now has real copy; HQ shows the FY26/FY25 win snapshots; R&R shows Thank It Forward
  and BrightStar counts; L&D shows learning hours and links; Toolkit ships 5 guides and 32 quick links; The
  Intelligence Update ships all 13 issues; rosters for 10 sub-team stations (high/medium confidence only, still
  marked placeholder until confirmed); Percy greets at the RFP Gate.
- 43 optimised WebP images (2.1 MB) and 19 PDFs (10.7 MB) under `public/content/`, all lazy-loaded (first load unchanged).
- Schema: links may point to bundled `content/docs/*.pdf` (checked by `content:check`). Panel body keeps line breaks.
- Privacy: no emails, bio details or personal fun facts in the runtime; email-bearing backup files are git-ignored.

## Phase 11 — QA and ship

- **QA checklist** (`docs/pursuit-arena/QA-checklist.md`) covers build and tooling, content and IA, gameplay,
  inputs, browsers and devices, accessibility, performance budgets and the offline package. Every row has a status
  and its evidence; every open row has an owner (as a role: COE content, Brand, Dev, QA-Mac, QA-Android,
  QA-laptop). It ends with an open-items list and how to re-run each part.
- **Content-editing guide** (`docs/content-editing-guide.md`) for the Pursuits team: how to change station text,
  pictures and links, the timeline, the leader's welcome, "What's new", birthdays, service awards and events in
  `content/arena.seed.json` without touching code. It covers the rules (consent, never invent, placeholder until
  approved, never change an id), VS Code's live schema checking, and the two commands that publish.
- **Feeds now show up** (found while writing the guide: editing `feeds.events` or `feeds.serviceAwards` did
  nothing, and birthdays only fired confetti):
  - stations take an optional `"feed"`; Birthdays, Service awards and Upcoming events use it
  - the station panel lists today's birthdays (else this month's), service awards (longest first) and upcoming
    events (past ones drop off), with "sample" tags on placeholder entries (`src/content/feeds.js`)
  - schemas for awards (`years` integer) and events (`YYYY-MM-DD`, optional time, place and link)
  - birthdays reject a year
  - the confetti finds its station by its feed instead of a hard-coded id
- **Share package fixed and hardened:**
  - `npm run package:share` failed on Windows: it spawned `npm` directly and needed a `zip` command. It now builds
    through the shell and writes the zip itself (deflate, UTF-8 names, Unix permissions, so the Mac launcher stays
    executable).
  - The launchers (renamed **Start Pursuit Arena**) used `python -m http.server` or `npx serve`. That had three
    problems:
    - the Store `python` stub on Windows made the launcher fail
    - `npx serve` downloads from the internet, which isn't offline
    - Python's server on Windows can serve `.js` as `text/plain`, which breaks modules
  - The fix: two bundled, dependency-free servers (`serve.py`, `serve.mjs`) with fixed MIME types, bound to
    127.0.0.1 on a free port, that open the browser. The launchers *try* each runtime rather than just finding it.
  - Line endings are pinned in `.gitattributes` and normalised by the packager: LF for the `.command` and the
    servers (a CRLF `.command` fails on macOS, and a Windows checkout would produce one), CRLF for the `.bat`. The
    zip is now `pursuit-arena-share.zip`.
- An inline SVG favicon (a green disc with "10"; not the logo): the browser no longer requests `/favicon.ico` (the
  only 404 in the offline run).
- README now leads with Pursuit Arena and has sections on sharing, updating content and what's placeholder;
  AGENTS.md points at the checklist and the guide.

Checklist run (details and evidence in the checklist):
- [x] Every IA node opens by driving into its area (43/43); Explore lists all 43.
- [x] Every badge (17/17) through the real detection paths, from a clean store (backed up and restored after).
- [x] Keyboard: all driving keys held and all action keys pressed for real.
- [x] Gamepad: through a software stand-in (no physical pad here).
- [x] Touch: joystick and respawn at phone size.
- [x] Chrome and Edge (headless), default and reduced motion, from the **unzipped package with every off-machine
  request blocked**: 0 off-machine requests, no errors. Windows extraction is identical to `share/`.
- [x] Lighthouse accessibility 100 on all ten steps, including a station panel with a feed.
- [x] Budgets (Phase 10 numbers): 7.8 MB first load, at most 117 draw calls, 85k triangles.
- [ ] Open, with owners:
  - COE content and Brand assets
  - Firefox, Safari, iOS and Android (no devices here)
  - the target-laptop frame rate
  - a physical gamepad, and gamepad menu navigation
  - NVDA / VoiceOver
  - KTX2 (needs `toktx`)
  - real audio

## Phase 10 — Art pass, the cart, and performance

- **The anniversary cart** (`blender/scripts/gen_cart.py`, `npm run art:cart`): an original, toy-like open-top buggy,
  generated, bevelled, AO-baked and exported in one pass.
  - The look: Deloitte-green tub with rounded fenders over chunky wheels, dark seats and trim, a white roll bar, and
    a "10" pennant (shapes, no font) on the spring antenna.
  - Size: 3,140 triangles (budget 4k), a 49 KB GLB, and a 1024² AO atlas.
  - Space: authored in the physics body's own space and size, so the runtime only turns it π.
  - Runtime (`arcadeVehicle.js`):
    - wheel_FL's look is cloned for all four physics wheels
    - the model's `antenna` hangs off a pivot in the car's frame
    - the `light_brake_*` / `light_reverse_*` meshes are driven as before
    - skins repaint `cart_body`
  - The procedural wheels, antenna and lamps it replaces are gone. The prototype car stays for `?vehicle=sim`.
  - **Nose-first verified:** driving forward, the headlamps' world bounding-box centre leads along the velocity and
    the tail lamps trail.
- **Matcaps:** `brand-green`, `gold`, `glass`, `paper` and `red-tape` added to `tools/generate-matcaps.mjs`. All five
  hit their hex at the centre texel; red-tape needed a low specular and green-poor fill to reach #C8102E.
- **Landmarks:**
  - HQ tower: glass storeys, white bands, eight fins, a crown and a beacon mast
  - the "1" of the monument: a flag and a plinth
  - RFP Gate: a paper arch with printed lines
  - Studio pencil: eraser, ferrule, sharpened wood and lead
  - materials: the toolbox and Red Tape bricks in red-tape, coins, trophy and golden dots in gold, and every
    tinted-ivory brand green replaced with the brand-green matcap
- **Art pass** (`blender/scripts/polish.py` + `polish_lib.py`, `npm run art:polish`, now part of `art:build`):
  - Bevels: on every static visual (2 segments), and on every dynamic prop and kit piece (1 segment, on the shared
    mesh so prop batching survives). Trees are skipped (budget).
  - `landmark_*_LOD1` twins: the pre-bevel blockout.
  - Per-district AO atlases: 1024², HQ 2048².
  - The base's ground bake: AO × soft sun shadow, with every district linked in as an occluder.
  - Bakes ship as greyscale JPEG: 2.3 MB for all 17, against 8.6 MB as RGB PNG.
  - Validation counts LOD1 twins apart. Authored total 86k triangles (was ~23k); every district, landmark, pod,
    prop and tree budget passes.
- **Runtime:**
  - `world.js` loads each district's bake from the manifest and applies it to meshes carrying the bake UVs;
    `mergeStatics` keeps `uv1`.
  - Landmarks merge into separate LOD0 and LOD1 sets; `updateLod()` swaps them by camera distance, with 5 m of
    hysteresis.
  - `materials.js` gains `loadBake()` and a `bakeFor` option.
- **Quality tiers:**

  | Tier | AA | Bloom | VFX | Pixel ratio | LOD at |
  |---|---|---|---|---|---|
  | high | SMAA | on | full | 1.5 | 95 m |
  | medium | FXAA | on | 60% | 1 | 70 m |
  | low | FXAA | off | 35% | 1 | 45 m |

  - Low now keeps post-processing on (FXAA, no bloom), where before it turned it off.
  - Applied identically by the menu, `?quality=` and `#debug`.
  - Doc 06's "half-res blobs" has no equivalent here: our blob shadows are analytic quads with no texture to halve.
- **Decisions:**
  - **KTX2 not done.** `toktx` isn't installed on this machine, and doc 04 allows the PNG fallback. The bakes went to
    greyscale JPEG, which already fits the budget. KTX2 needs `toktx`, a `KTX2Loader` with the Basis transcoder,
    and a manifest flag.
  - **Landmark LOD = the unbevelled blockout**, not a decimated mesh: same silhouette, roughly a third of the
    triangles, and no decimation artefacts.

Bugs found while building it, and fixed:
- **`save_render` darkened every bake by ~23%** through Blender 5's default AgX view transform. Saves now use
  Standard.
- **Ground bake conflicts:**
  - raised base meshes (ramps) and roads shared the ground's planar texels and baked black slabs onto the ring road
  - the sun pass needed normalising (open ground read 0.77)
- **Atlas packing:**
  - plaza undersides took a quarter of HQ's atlas; downward faces are now left out
  - repacking without collapsing those faces first shrank every island to dots

Acceptance checks:
- [x] **First load under 10 MB:** 7.79 MB raw / 5.28 MB gzipped (production build). That covers index, the JS
  bundle, the Draco decoder, 13 matcaps, kit, cart, the 10 core districts and their bakes. The outer ring streams
  1.21 MB more afterwards. The whole `dist/` is 9.74 MB.
- [x] **Under 150 draw calls in the busiest view:** 101 car positions on a 22 m grid over the whole arena, every
  district revealed:
  - worst 117 draw calls; median 92
  - worst 85k triangles (budget 250k)
- [ ] **60 fps on the target laptop: not measured.** There's no 2020 integrated-GPU laptop here. On this machine
  (RTX 4080 SUPER, pixel ratio 1): 59.9 fps, p99 16.9 ms over 12 s of driving.
- [x] Low tier verified: FXAA, bloom off, VFX 0.35, LOD 45 m. Skins repaint the cart.
- [x] `art:build` (gen → polish → validate → export → cart, about 3 minutes with the GPU) passes; the production
  build passes.
- [ ] Not looked at closely: every district at close range after the bevel, and the LOD1 swap distance in motion.
  The scan only checked that it happens (12 of 14 districts on LOD1 from the far edge).

## Phase 9 — UI, HUD and accessibility

Doc 05 §5, in `src/ui/`.

- **Loading and Start** (`startScreen.js`):
  - a black screen with a big "10" (drawn as SVG shapes) that fills Deloitte green as files arrive, driven by
    three's `DefaultLoadingManager`, plus stages
  - "Pursuit Arena" and "USI Pursuits COE · 10 Years", a real `role="progressbar"`, keyboard and touch hints
  - then **Start**, which takes focus. Nothing moves until it's pressed; then the opening (camera dolly, car drop,
    letters) plays. The click is also the audio unlock.
- **HUD corners** (`hud.js`, `minimap.js`, `gameHud.js`):
  - top left: the passport ring and rank
  - top right: collectibles and stations visited, and a **Menu** button
  - bottom centre: a contextual hint (drive controls until the first 25 m; "Enter: open {station}" in an area; a
    nudge to the first station; a Passport pointer after a stamp)
  - bottom right: a compass / minimap turned to the camera. District markers fill once stamped; HQ, the car, and a
    pulsing diamond for the next objective (the Dash checkpoint, else the nearest unstamped district). The
    objective is also written under the map and in its accessible name.
  - The corners fade after 4 s of driving (`settings.hud.idleHide`). A stop, any game event, the pointer or focus
    brings them back. Opacity only, so they stay readable by screen readers.
- **Esc menu** (`menu.js`): a modal dialog (focus moves in, Tab is trapped, Esc backs out of a view then closes,
  focus returns). The game pauses: no physics, no game clock.
  - Resume · Explore mode · Passport & badges · Controls (a table from `content/ui.json`) · Audio (the Sound panel)
  - Graphics: Low / Medium / High radios, applied live and saved in `localStorage` (`pursuit-arena/settings`);
    `?quality=` still wins for one load
  - Reset progress (confirm step) · Credits
  - Explore, Passport and Sound moved into the menu (their `P` / `M` keys are unchanged).
- **Accessibility:**
  - the viewport meta no longer blocks zoom (`user-scalable=no`, `maximum-scale=1` removed); pinch on the canvas
    still zooms the camera
  - the arena is the page's `<main>`, with a screen-reader heading
  - closing a screen whose launcher is tucked in the menu returns focus to the game canvas, not to a hidden
    button. Returning to the Menu button would also let Space (brake) reopen the menu.
  - the speed / fps readout is now `#debug` only
- **Copy:** new `start`, `menu`, `controls` (an array of rows, with its own schema) and `credits` sections in
  `content/ui.json`, and the HUD hint and map strings. Dead strings removed (`loader`, the old Sound launcher
  labels). Credits invent nothing: team credits read "to be supplied" with a visible "coming soon" tag.
- **Decision:** the speedometer isn't part of doc 05's HUD, so it stays a `#debug` readout.

Acceptance checks:
- [x] **Lighthouse accessibility ≥ 95 on the menu screens.** Lighthouse 13.5.0, run as a user flow against the dev
  server in headless Chrome with a fresh profile. Every step scored **100**, at 1280×800 and at 360×740 (mobile
  emulation):
  - the initial navigation and the Start screen
  - the menu and each of its views (Controls, Graphics, Reset, Credits)
  - the Passport and Sound

  The first desktop run scored Sound 98 ("no main landmark", since the Start screen was the `<main>`); fixed by
  making the arena the `<main>`. Lighthouse was installed in a scratch folder only, not added to the project.
- [x] **Works at 360 px width:** in-app browser at 360×740 with mobile emulation:
  - Start, the HUD with the touch pad (counts stack under Menu), the menu and its views
  - no horizontal scroll (`scrollWidth` 360)
- [x] **Keyboard:**
  - Enter on the focused Start button starts
  - Esc opens the menu with Resume focused; Tab, Enter and Esc reach and leave Controls with focus back on its
    button
  - Graphics → Medium with the arrow keys applies live (FXAA, pixel ratio 1, VFX density 0.6) and saves
  - Esc, Esc closes the menu with focus on the canvas
- [x] **Touch / pointer:** tapping Start and the Menu button at 360 px.
- [x] **Pause:** menu opened at speed, the car moved 0 m in 1 s.
- [x] **Auto-hide:** faded after about 4 s of driving, back on stopping. New-visitor hint shows the drive controls.
- [x] `npm run build` and `content:check` pass.
- [ ] Screen-reader pass with NVDA / VoiceOver: not done; only Lighthouse / axe-level checks and keyboard paths.
- [ ] Gamepad can open the menu (Menu button) but can't move focus inside it; it needs a focus-navigation layer.
- [ ] The station panel still covers the top-right Menu button on desktop while open (Esc closes it first).

## Phase 8 — SFX and music

All of doc 05 §3 in `src/audio/` (Web Audio). Every sound is a procedural placeholder until real files arrive, as
doc 06 asks.

- **Unlock:** no AudioContext is created until the first `pointerdown`, `keydown` or `touchend`. The context is
  suspended while the tab is hidden.
- **Mixer** (`mixer.js`): Music (plus a separate duck stage), SFX and Ambience feed Master, then a limiter
  (-6 dB, 20:1, 1 ms) and a meter. Levels and mute are the visitor's, saved in `localStorage`
  (`pursuit-arena/audio`, try/catch).
- **Engine** (`engine.js`):
  - three saw+square layers crossfaded by speed, pitch 0.8 → 1.8
  - level and filter brightness rise with throttle
  - boost adds a turbo whine and hiss
  - road rumble, a skid from sideways slip, a landing thud scaled by fall speed
- **One-shots** (`sounds.js`), from `game.events`:
  - impacts by `sfx` class (metal, wood, paper, plastic, brick, rubber), level and pitch from strength, faded and
    panned by distance from the car
  - dot chimes climbing the C-major pentatonic with the combo; a golden-dot chord; a shuriken "shing"
  - stamp thunk and crowd cheer; badge and rank arpeggios; station-open blip
  - Dash countdown, go, checkpoint, penalty and the "submitted" fanfare
  - mini-game cues; the Konami run-up; the beacon's Morse "10", timed by `src/game/morse.js`, shared with the light
  - the two-tone "dot-dot" horn; the finale fanfare
- **Voice limit:** each one-shot is one voice; at most `settings.audio.maxVoices` (12) at once, the rest dropped.
- **Ambience** (`ambience.js`): one PannerNode per `sfx_` empty, active only while the car is within 1.6× its radius:
  - HQ office hum; Studio pencil scratches and keys; PACE distant engines and passing cars
  - R&R crowd and applause; Culture birds and soft music; Innovation pad; L&D page turns; arena wind
- **Music** (`music.js`): an original 8-bar placeholder theme (C–Am–F–G–C–Em–F–G, 108 bpm), sequenced on the audio
  clock with look-ahead. Keys, bass, drums and lead join at 0 / 2 / 5 / 8 stamps; the finale brings in all four. It
  ducks to 30% under the station panel and the Passport.
- **Sound panel** (`ui/soundPanel.js`, HUD "Sound" button):
  - mute checkbox and four labelled range sliders
  - keyboard-operable, and arrow keys don't drive while it has focus; Esc closes it and returns focus
  - shows that the sounds are placeholders
  - `M` mutes from anywhere, announced through the `aria-live` announcer
  - all copy in `content/ui.json → sound` (schema extended)
- **Docs:** `public/audio/MANIFEST.md` lists every file wanted, with format, budget and licence source (CC0 or
  commissioned; the theme commissioned). `CREDITS.md` is new: libraries and their licences (checked against
  `node_modules`), the reimplementation note, and an empty audio log.
- **Decisions:**
  - Gateways, Decade Drive, Audit, Tax, Consulting, Catalyst and Toolkit have no ambience. Doc 05 doesn't say what
    they should sound like, so they're left for the team's sound design rather than invented.
  - Music stems use their own gain stages and don't count against the 12 one-shot voices. Doc 05's limit is for
    impacts and effects.

Acceptance checks (in-app browser, real clicks and key presses):
- [x] **No audio before the first gesture:** after load, `audio.context` is `null` and stats read `locked`. One click
  on the canvas (or on the Sound button) → `running`.
- [x] **The engine responds to speed and throttle**, measured as output peak and spectral centroid, with music and
  ambience at 0:

  | State | Centroid | Peak |
  |---|---|---|
  | rest | 82 Hz | 0.14 |
  | coasting at 15 m/s | 222 Hz | 0.27 |
  | full throttle at 16 m/s | 281 Hz | 0.45 |
  | boost at 31 m/s | 821 Hz (whine) | 0.54 |

- [x] **No clipping with 12 voices:** every bus at 100%, engine at full throttle with boost, all four music stems,
  then three bursts of 20 full-strength impacts plus a golden chord and a fanfare. Voices capped at 12 (the rest
  dropped); output peak 0.905; limiter reduction up to 10.6 dB.
- [x] **Voices free up:** 0 live voices a second after the bursts.
- [x] **Mute:** `M` takes the output to 0, announces "Sound muted", relabels the button "Sound off", and persists.
  `M` again restores it ("Sound on").
- [x] **Ducking:** music peak 0.79 → 0.35 with the Passport open, back after it closes.
- [x] **Ambiences:** each named emitter starts in its own district (HQ, Studio, PACE, R&R, Culture, Innovation, L&D)
  and stops on leaving; arena wind plays everywhere.
- [x] `audio.update`: 0.011 ms average, 0.1 ms worst, per frame.
- [x] `npm run build` and `content:check` pass; no runtime errors from the audio code.
- [ ] Listened to by a person: not yet. The placeholders were checked only by meter. Their musical and tonal quality
  is for the team to judge, and they're meant to be replaced.
- [ ] Safari / iOS (the `webkitAudioContext` and `setPosition` fallbacks) untested.

## Phase 7 — VFX

Every effect in doc 05 §2, in `src/vfx/`, driven by `game.events` and the car's state. All pooled: buffers are sized
once at boot and nothing grows.

- **Systems:**
  - `particles.js`: one instanced, CPU-simulated pool per draw call (flat `Float32Array`, live particles kept packed),
    with per-category caps (dust 64, confetti 400, ...)
  - `atlas.js`: a 4×4 sprite atlas drawn on a canvas at boot (puff, spark, paper, chip, star, confetti, a tiny "10",
    ring, ink splat, glow). No image files.
  - `ribbon.js`: skid marks and the paint trail in one ring-buffer mesh, faded by age in the shader
  - `speedLines.js`: boost streaks built in clip space
  - `fireworks.js`: GPU shells, written once per launch and flown by the vertex shader
  - `stamp.js`, `portal.js`, `floaters.js`: DOM "+N XP" labels, `aria-hidden`; copy is `game.xpGain`
- **Effects:**
  - tyre dust (sliding rear wheels, hard landings)
  - boost: green exhaust, speed lines, +4° FOV kick
  - skid marks (6 s), Studio paint trail (10 s)
  - impacts by `sfx` class: metal → sparks, paper → fluttering sheets, brick/wood → chips, plastic/rubber → dust; the
    car shakes the camera on hard hits
  - pickup sparkle, ring and "+N XP"; idle twinkles on nearby collectibles
  - stamp slam, ink splash and a 2 s light pillar
  - confetti: Strike a Win, Dash finish, the finale, and the Birthdays station when a `feeds.birthdays` date is today
  - Decade Fireworks with "10" and dot shells: finale, Konami
  - Submission Portal energy (pulses on a Dash finish)
  - Idea Spark bulbs glow once lit; the HQ beacon blinks "10" in Morse; golden skin trails tiny 10s
  - landing FOV punch and micro-shake
- **Impacts** (`src/world/impacts.js`): prop colliders and the car's body raise Rapier contact-force events above a
  per-mass threshold (`settings.impacts`). The stepper drains them after every step into
  `impact { position, sfx, strength, withCar, prop }`, at most one per body per 80 ms. Phase 8's SFX gets the same
  events.
- **Selective bloom** (`settings.post.bloom`): matcap surfaces can't exceed 1.0, so emissives are drawn in HDR
  (`settings.vfx.emissive`, ×2.6) and the bloom threshold sits at 1.15. The threshold *is* the layer mask: one scene
  render, correct occlusion, no material swapping. (Three's two-pass selective bloom would double the draw calls
  rule 5 counts.)
- **Quality tiers:** `qualityTiers` gains `vfxDensity` (1 / 0.6 / 0.35). `?quality=medium|low` picks a tier at load;
  the `#debug` preset still does it live.
- **Reduced motion:** from `prefers-reduced-motion` (read live) or `settings.vfx.reducedMotion`. It turns off the
  camera kick and shake and the speed lines, cuts confetti to 30%, stops fireworks flashing and twinkling, and makes
  the stamp appear instead of fall.
- **Debug:**
  - `__proto.benchmark.vfx()` times the VFX on the GPU (same frame offscreen, effects shown vs hidden) and reports
    the CPU cost of `vfx.update`
  - `__proto.loop.step(dt)` runs frames by hand for scripted tests in a hidden or throttled tab (`loop.stop()` /
    `start()` too)
  - the GPU timer now polls with `setTimeout`, so it also completes in a hidden tab, where rAF stops
- **Decisions:**
  - Emissive particles, the portal, the pillar and the fireworks are alpha-blended HDR colour, not additive. Additive
    green over the white plazas and the cream sky washed out to white.
  - Fireworks burst about 10 m up, around where the camera is looking, not high over the tower. The iso camera
    pitches 32° down, so the top of the frame is still 12° below the horizon and a high shell is out of shot from
    almost everywhere. For the same reason the Morse beacon also flashes at the tower's foot.
  - Particle sizes were set for the default iso distance; at first, sparks were 3 px.

Bugs found during verification and fixed:
- **Props sank through the floor** (Phase 5's idle sleeper). Calling `body.sleep()` on one still body while the rest
  of its island was awake left it integrating under gravity with frozen contacts. Seen in the Toolkit brick wall and
  the PACE tyre stack (tyres at y = −550 and still falling). Now a district's props are put to sleep together, once
  *every* awake prop in it has been still for 1 s. Free props get a little angular damping
  (`settings.props.angularDamping`, a rolling-resistance stand-in): a coin rolling on its edge otherwise kept the Tax
  district awake.
- **Fresnel rims and accents never rendered.** `render/materials.js` patched `#include <output_fragment>`, a chunk
  three r154+ renamed `opaque_fragment`, so the patch matched nothing (flagged in Phase 6). Fixed; the default rim
  adds at most 0.035, below the bloom threshold.
- (Caught before commit: a shadowed `lift` parameter made every ribbon vertex NaN.)

Acceptance checks (in-app browser, scripted with `loop.step` because the pane was hidden; this machine is an RTX 4080
SUPER):
- [x] **VFX under 1 ms per frame:**
  - CPU (`vfx.update`) under worst-case stress (400 confetti, ~650 matte and ~200 emissive particles, 10 firework
    shells, the stamp, all at once): 0.09 ms average, 0.33 ms peak
  - CPU on the frame that fires the finale, stamp and Konami together: 0.81 ms
  - GPU, same stress, via `benchmark.vfx()`: within timer noise at 1600×900 (0.453 vs 0.454 ms) and at 4096×3072
    (±0.1 ms)
- [x] **No GC spikes over 2 ms in a 5-minute drive:** autopilot laps of the HQ ring, boosting every 12 s and drifting
  every 20 s, 18,000 frames, 9 respawns.
  - VFX on: no frame more than 2 ms over the median (median 0.4 ms, p99.9 0.9 ms, max 2.7 ms); VFX update peak 0.10 ms
  - VFX off, same drive: 12 such frames, so the remaining jitter isn't the effects
  - VFX per-frame allocations removed (reused update ranges, an allocation-free wheel contact, a hoisted drain
    callback), after a first run showed them adding ~80 KB/s
- [x] Reduced motion (forced): no FOV kick (normal 3.8°), no speed lines (normal 0.54), 78 of 260 confetti.
- [x] `?quality=low`: post off, density 0.35 (91 of 260 confetti), pixel ratio 1.
- [x] Seen on screen: portal, pickup rings, sparks, paper, chips, landing dust, speed lines, exhaust, paint trail,
  stamp with ink and pillar, confetti, fireworks, beacon flash. No runtime errors.
- [x] After visiting every district and driving through the Tax coins, no prop is below the floor, and every prop is
  asleep within 3 s.
- [x] `npm run build` passes.
- [ ] Not measured on the target 2020 integrated-GPU laptop; the GPU numbers above only show the effects are cheap on
  fast hardware.
- [ ] Skid marks share the paint-trail code path, which was verified, but they weren't seen in a real drift: the
  scripted drifts mostly ended in walls.
- [ ] Stack tops still settle a few cm, and the odd top block falls, when a district's props hand back to physics
  after a reveal. Pre-existing; the old sleeper was hiding it by freezing them.

## Dev tooling — reliable reloads on Windows (between Phases 6 and 7)

- `vite.config.js`: the dev server watches by **polling** on Windows (`usePolling`, 100 ms), and waits for a file to
  stop changing before reloading (`awaitWriteFinish`, 80 ms). `VITE_WATCH_POLL=1|0` overrides it on any platform.
  `dist/`, `share/`, `blender/` and `.git/` are ignored, so polling stays cheap.
- Why: three times (Phases 2, 5 and 6) the native watcher missed the second of two quick edits, and Vite served a
  half-edited module. The last time, that crashed every frame where the car took off.
- Verified on this machine with a scratch stress test, then removed:
  - 40/40 rapid double-writes (5 ms apart) to an unimported module served correctly: median 157 ms, max 206 ms
  - 25/25 the same with the module in the running page's module graph: median 157 ms, max 190 ms
  - two back-to-back Edit-tool edits to a real module (`src/game/events.js`), then their revert, both served within a
    second
  - idle cost: 0.3% of one core

## Phase 6 — Gamification

The whole of doc 03, in `src/game/`, around one event bus (`events.js`; VFX, SFX and UI subscribe instead of being
called).

- **Persistence** (`store.js`): one versioned `localStorage` blob, every access try/catch-wrapped, writes debounced, no
  network. Reset is two-step from the Passport screen.
- **Progression** (`progression.js`):
  - XP and ranks from the seed's `gamification`
  - the 11-stamp Pursuit Passport: gateway trigger *and* one opened station, in either order
  - 17 badges and 4 skins
  - the Decade Finale (event, Pursuit Legend badge and rank, golden skin)
  - "open every station" badges for Culture, L&D and Toolkit
- **Collectibles** (`collectibles.js`):
  - 100 / 10 / 8, bobbing and spinning
  - a 2 m magnet fly-in, dot combos, and golden / shuriken completion badges plus the ninja skin
  - collected ones stay gone across reloads, and counts come from the saved record, so streamed districts don't skew them
- **Deadline Dash** (`dash.js`):
  - started by the RFP Gate start pad; 3-2-1 with the car held
  - a random Qualify → Write → Review → Submit chain located from the world's triggers and areas
  - compass and distance, +2 s scope-creep penalties on sudden speed loss
  - seed medals, a saved personal best, and the Deadline Hero badge for gold
- **Mini-games** (`minigames.js`): Chart Stack, Coin Run, Idea Spark, Pace Lap (with a ghost of the best lap), Paint
  Trail (skin), Bridge Run, Strike a Win and Red Tape Wall, all watching the real props and car. Props still on a
  reveal's drop path are ignored.
- **Achievements and easter eggs** (`achievements.js`):
  - First Drive (real distance only), Airtime (real launches only), Loop the 0
  - Konami code → golden skin
  - 10 honks at HQ → beacon Morse event
  - 10 passes through the "0" → a physics trophy drops
- **UI:**
  - `ui/gameHud.js`: rank, XP, an 11-segment passport ring in district colours, counters, the Dash panel, and toasts in
    an `aria-live` region
  - `ui/passportScreen.js` (P): stamps, badges with how-to text, collectibles, records, skin choice, Reset
  - All copy is in `content/ui.json` (schema extended); tunables in `settings.collectibles` and `settings.game`
- **Car skins:** `arcadeVehicle.setTint()` repaints the hull.
- **Decisions:**
  - Airtime is 1 s, not doc 03's 2 s: doc 07 V15 shows 2 s is unreachable on the arena's ramps.
  - Coin Run scores the Tax playground's 12 coins (knock all within 20 s; on a miss they reset), not "25 coins in a
    lane".
  - Paint Trail awards its skin, not a badge; doc 03's badge list has no Paint Trail badge.

Bugs found during verification and fixed:
- Revealing a district counted its dropping-in props as knocked over, awarding Variance Found and Coin Collector on
  their own.
- The boot drop awarded Airtime.
- Collectible counters read 7/8 shuriken before the outer ring had streamed in.

Acceptance checks (in-app browser):
- [x] **The scripted test (`#debug` → Run badge test) awards every badge.** From a clean store: 17/17 through the real
  detection paths. All 11 stamps; rank Pursuit Legend. No badge is awarded by simply loading or revealing every district.
- [x] **Progress survives a reload:**
  - 17 badges, 11 stamps, rank and XP (5,195)
  - collectibles 10/10 golden and 8/8 shuriken, hidden in the world
  - 21 visited, and the Dash personal best
- [x] **Reset works:** the first click only asks to confirm; the second wipes the store and reloads to 0 XP, no badges,
  no stamps, 0 collected.
- [x] **Deadline Dash, real start path:** stopping on the pad opens it and starts the countdown. The car is held
  (0.13 m/s with throttle down), then the chain starts ("Qualify: Tax: Tax Terrace", 151 m) with the compass and timer.
- [x] `content:check`, `probe:feel` and `build` pass; no runtime errors after a drive, a horn and opening the Passport.
- [ ] Dot pickup by real driving around a full loop wasn't measured (the pane was throttled during the attempt). Pickup
  itself is covered by the badge test's drive-over of every golden dot and shuriken.
- [ ] Layout: at narrow desktop widths the station drawer overlaps the Dash panel (Phase 9 HUD work).

## Phase 5 — Dynamic props and interactions

- **Enter areas** (`src/world/areas.js`, doc 05 §4), replacing open-on-touch:
  - each area shows a faint border; driving in draws it around in 0.4 s and pops a floating **ENTER** hint (**TAP ↵**
    on touch), with an `aria-live` announcement
  - Enter / E / gamepad A / the touch ↵ button, or standing still for 1.5 s, opens the station, and a soft brake holds
    the car for 0.6 s unless you accelerate
  - driving out closes a panel the area opened after 1 s; Esc closes it and it stays closed until you press Enter again
  - strings are in `ui.json` (`areas.*`), timings in `settings.areas`
- **District reveals** (`src/world/reveal.js`): districts start hidden and reveal when the car or the Explore camera
  comes within their radius plus 40 m. Buildings, trees and collectibles scale in with overshoot, and props drop in as
  a wave from the centre on a kinematic path, so the Red Tape Wall, Jenga stack and pins land standing.
- **The opening:** PURSUIT ARENA and the golden "10" fall from 18 m in reading order while the car drops and the
  camera dollies out.
- **Reduced motion:** with `prefers-reduced-motion`, nothing is hidden or animated.
- **Playground behaviours** from doc 02:
  - Idea Spark bulbs hang on spring joints from a new gantry
  - Culture balloons float with 1.3× buoyancy on 2.2 m rope tethers
  - the Submission Portal ring and Innovation dome rings turn (new `anim_` prefix with `spin`/`axis` custom props:
    generator, validator, loader and conventions doc)
- **Sleep:**
  - an idle sleeper puts any prop that stays nearly still for 1 s to sleep; Rapier alone left jointed bodies awake
    indefinitely
  - a per-district awake budget (`settings.props.awakeBudget`, 60) sleeps the slowest bodies past it
  - blob shadows of unrevealed props stay hidden
- **Plumbing:**
  - `world.onDistrictLoaded()`, so areas and reveals pick up streamed districts
  - `world.animate()`
  - `props.fixedUpdate()` runs in the fixed step (buoyancy, drop tweens)

Acceptance checks (in-app browser, foreground pane, this machine):
- [x] **60 fps with all props awake in one district:** all 32 Toolkit Depot props kicked awake at once.
  - Physics step: mean 0.15 ms, p95 0.3 ms, max 0.5 ms.
  - Frame time: mean 16.67 ms, max 17.7 ms.
  - Stress case of all 246 arena props awake: step mean 0.64 ms, max 3.5 ms; still 60 fps (16.9 ms max frame).
- [x] **Area flow** (scripted): filling → ready (announced) → dwell opens → soft brake on → still open 0.4 s after
  leaving → closed by 1.3 s → Enter opens → Esc closes and dwell doesn't reopen. The hint is visible over a ready area.
- [x] **The opening plays** (screenshots mid-drop and settled; letters upright and in order). Explore fly-to reveals a
  hidden district (Toolkit).
- [x] **Bulbs and balloons:** a bulb hangs at its authored 1.6 m, swings when hit, settles home within 3 cm and sleeps
  (about 12 s of game time after a hard hit). A balloon knocked down to 2.0 m floats back to 2.2 m with the tether taut.
- [x] `art:build`, `content:check`, `probe:feel` and `build` pass.
- [ ] Not on the target 2020 integrated-GPU laptop (no access here).
- [ ] `prefers-reduced-motion` path is code-reviewed only (the in-app browser can't emulate it).

## Phase 4 — Blender arena blockout

- **Procedural arena** (Blender 5.2.2, headless), generated by `blender/scripts/`:
  - `gen_kit.py`: trees, lamps and collectibles
  - `gen_base.py`: ground, both ring roads and spokes, boundary berm and wall, 4 jump ramps, junction fingerposts,
    trees and lamps, 100 dots
  - `gen_district.py --id <id>`: the 14 districts (HQ, RFP Gate, Decade Drive, 6 territories, 5 pillars) at the seed's
    coordinates, each with:
    - plaza, gateway and `trigger_stamp_<id>`
    - themed landmark
    - one pod and `area_` per station
    - doc 02 playground of dynamic props (bowling, Red Tape Wall, Jenga, letters, …)
    - trees, spawn, ambience
  - Every name follows doc 04 §2 (`collision_`, `dyn_`, `inst_`, `area_`, `trigger_`, `collect_`, `spawn_`, `sfx_`, `decal_`).
- **Pipeline:**
  - `validate.py` checks naming, applied scale and budgets, that every content id has exactly one area, and that no
    dynamic prop starts inside static geometry. That last check caught about 60 bad placements during development.
  - `export_arena.py` writes one GLB per district plus `kit.glb` and `arena.manifest.json`.
  - `tools/blender.mjs` runs it all: `npm run art:gen | art:validate | art:export | art:build`. Blender comes from
    `BLENDER_BIN` / `.env.local` / the default install path.
- **Runtime** (`src/world/`):
  - `world.js` loads the manifest. Core districts load before the first frame and the outer ring streams in after it.
  - Nodes are classified by prefix at any depth, and static meshes are merged per material per district.
  - `kitInstances.js` instances kit pieces and their colliders.
  - `dynamicProps.js` builds `dyn_` props as sleeping Rapier compounds, with mass, friction and restitution from Blender
    custom properties. They are instanced per look and each gets a blob shadow.
  - `colliders.js` holds the shared box / `_cyl` / `_sph` proxy builder.
- **Materials** are named `mc_<matcap>[__<RRGGBB>]` in Blender (a tinted matcap); the object-prefix rules remain for
  the car. This settles the open matcap-naming decision: name prefix, with an `mc_` override.
- **Areas** open their station panel when you drive in. Phase 5 adds the ring fill and Enter on top. The HUD now counts
  "N / 43 visited". The boot spawn is the seed's `rfpGate.spawn`.
- **Retired:** the prototype world (`world.glb`, its two AO bakes, `content/projects.json`, the legacy-exhibit path).
  `blender/export.py` now exports only the car.

Layout bugs the drive test caught and fixed: a Decade Drive arch standing on the Deadline Loop, ramps on the 120°/300°
spoke junctions, and a centre pod blocking the gateway axis.

Acceptance checks (in-app browser unless noted):
- [x] **Whole map drivable** (autopilot, 0 stalls):
  - a full Outer Loop lap (35 s, ramps jumped) and a full Deadline Loop lap
  - all 12 spokes driven through each gateway to each district's centre
  - the Decade Drive into HQ
- [x] **Every area opens the right content:** 43 / 43 areas, each opening its own content node. The edge test on a
  non-square area confirms the Y/Z half-extent swap (inside at 1.8 m, outside at 2.3 m).
- [x] **Budgets:**
  - authored: 21k triangles in total; largest district 2.8k of a 25k budget
  - in view (direct render from 7 viewpoints including max zoom at HQ): at most 117 draw calls (under 150) and about
    40k triangles (under 250k)
  - first load 5.5 MB (under 10 MB), with 0.3 MB streamed afterwards
- [x] Physics settles: 246 props, 0 awake after the full drive. 60 fps in the foreground pane on this machine.
- [x] `npm run art:validate`, `content:check`, `probe:feel` and `build` pass.
- [ ] Frame rate on the target 2020 integrated-GPU laptop (not available here).
- [ ] Kinematic pieces (portal rings, dome rings, balloons) are static for now; animation is Phase 5. A full
  loop-the-loop "0" is left to the Phase 10 art and feel work (the greybox "0" is a drive-through arch).

## Phase 3 — Content model and IA

- **Arena seed is now the runtime content source.** `src/content/model.js` builds one tree (doc 05 §6) from
  `content/arena.seed.json`, covering:
  - the RFP Gate
  - HQ, with the leader block shown at the Leadership Balcony
  - the 10-year Decade Drive
  - "I. Our Team" (6 territories)
  - pillars II–VI, sorted by their numerals
  
  43 openable nodes in all. `trigger_<id>` resolves through the same tree. `content/projects.json` stays only for the
  prototype world's four exhibit triggers until Phase 4.
- **Schemas:** `content/arena.schema.json` and `content/ui.schema.json`, plus a small dependency-free validator
  (`src/content/schema.js`).
  - It runs in `npm run dev` (console) and in `npm run content:check`, which also checks image paths and cross-references.
  - It is tree-shaken out of production.
  - A negative test caught all six injected errors.
- **Interface copy** moved to `content/ui.json` (`t()`, `data-ui*` attributes). `index.html` no longer carries
  visible copy, and the document title comes from content.
- **Station panel v2** (`src/content/panel.js`):
  - right-hand drawer on desktop, bottom sheet on narrow screens
  - header in the district colour, with black or white ink chosen for at least 4.5:1 contrast
  - kicker, title, "Content coming soon" badge for placeholders, lead/role lines
  - image or scroll-snap gallery, body, and links that open in a new tab with a screen-reader note
  - never steals focus when a trigger opens it; returns focus to the Explore entry that opened it
- **Explore mode** (`src/content/explore.js`, `Esc` or the Explore button):
  - every district and station as a list you can move through with Up/Down/Home/End
  - picking a district flies the iso camera there (1.2 s ease, instant under reduced motion)
  - picking a station also opens its panel
  - driving off returns the camera to the car; on narrow screens the list closes after a pick
- **Esc order:** closes the panel first, then Explore, then opens Explore (the Phase 9 menu will take over that step).
  Driving keys are ignored while focus is in the Explore list (`data-captures-keys`).
- **Seed edit:** added `"name": "RFP Gate"` to `rfpGate`, the only group without a display name. It comes from doc 02.
- **Debug panel:** the lil-gui tuning panel now only appears with `#debug`, as doc 01 specifies. It overlapped the new
  drawer.

Acceptance checks (in-app browser):
- [x] All 43 IA nodes open from Explore, each with the right title, badge state and camera fly-to (scripted sweep, 0 failures).
- [x] Keyboard only, with real key presses:
  - Esc opens Explore with focus on the first entry
  - arrows move through the list without driving the car
  - Enter on a group flies the camera there
  - Enter on a milestone opens its panel with focus on the title
  - Esc closes the panel, then Explore, with the camera back on the car and `aria-expanded` reset
- [x] Header text contrast across all 14 group colours: minimum 4.67:1 (Audit, Consulting), so AA passes.
- [x] Driving into `trigger_exhibit_a` still opens its panel without stealing focus, and counts 1 / 4 found.
- [x] At 375×812 with the touch pad, the bottom sheet sits clear of the controls (sheet bottom 570 px, highest control
  572 px) and below the Explore button.
- [x] `npm run content:check`, `npm run probe:feel` and `npm run build` pass.
- [ ] Reaching every node *by driving* waits for Phase 4's `area_`/`trigger_` placement.
- [ ] Screen-reader pass (NVDA/VoiceOver) not done; the structure is headings plus buttons plus a labelled region.

## Phase 2 — Camera, floor, shadows, input

- **Iso camera** (`src/camera/isoFollowCamera.js`, now the default):
  - fixed south-east view, 32° pitch, 38.05° azimuth, 40° FOV
  - frame-rate-independent follow (9.75 /s) that tracks only the car's X/Z
  - wheel and pinch zoom between 22.4 and 46.4 m (34.4 m default)
  - optional look-ahead (off, as in the reference)
  - an intro dolly-out while the car drops in (skipped under reduced motion)
  - pulls back only on portrait screens
- **Camera rig:** `cameraRig.js` owns both cameras; C or gamepad Y toggles iso and chase.
- **Floor** (`src/render/floorGradient.js`): world-space four-corner gradient from doc 02 (NW green, NE teal, SE sand,
  SW grey). It fades into the fog past the 135 m boundary. The authored ground keeps its AO bake under the gradient, and
  an outer 4 km plane carries the colour to the horizon. All values are live in `settings.floor`.
- **Prop shadows** (`src/render/blobShadows.js`): one instanced draw for any number of blobs. They are offset along the
  reference's sun direction by height and faded by height and tilt, with no raycasts. The car keeps its raycast blob.
- **Input:**
  - one-shot actions are now per frame and consumed through `input.consume(action)`
  - new keys: Enter/E interact, C camera, M mute, P passport, Esc menu
  - typing in a field, or Space/Enter on a focused button, no longer drives the car
- **Gamepad** (`src/input/gamepad.js`): standard layout with analog throttle, reverse and steer.
- **Touch pad:** rebuilt as a reference-style joystick (point where you want to go, and it drives there relative to the
  camera), plus boost, brake, reverse, interact and respawn buttons. Pinch zooms.
- **Debug (`#debug`):** "Drop 300 test props" (`src/debug/propStress.js`) plus panel folders for the iso camera, floor
  colours and prop blobs.

Acceptance checks (in-app browser, scripted input):
- [x] Camera framing vs doc 07 §2: pitch 32.00°, azimuth 38.05°, FOV 40°, distance 34.40 m (min 22.4, max 46.4) at 4:3.
- [x] C toggles to chase and back without a jump.
- [x] 300 blobs cost 0.0375 ms per frame (300 `set` + `update`, CPU), well under the 0.3 ms budget. The full
  300-prop sync (bodies, instance matrices and blobs) averages 0.085 ms, peaking at 0.6 ms while all 300 fall. Blobs are
  1 draw call. All 300 bodies were asleep about 5 s after landing.
- [x] Touch at 375×812 (emulated mobile): the joystick drives the car along screen up, right, down and left with
  alignment 1.000 at full speed. Reverse reaches −15.7 m/s, boost and brake register, and pinch zooms.
- [x] Feel probe still all within tolerance; `npm run build` passes.
- [ ] Touch on a real phone (emulated only).
- [ ] Gamepad with real hardware (no pad available).
- [ ] Frame rate: the browser pane was throttled to ~21 fps in the background with or without the 300 props, so
  no fps figure is claimed. Re-measure in a foreground browser on the target laptop.

Noticed, not changed: `render/materials.js` patches `#include <output_fragment>`, which three r154+ renamed to
`opaque_fragment`. Its fresnel rim and accent emission have silently been no-ops on r186.

## Phase 1 — Vehicle parity, `arcade2019` preset

- New default vehicle preset `arcade2019` (`src/vehicle/arcadePhysics.js` + `arcadeVehicle.js`): Rapier's
  `DynamicRayCastVehicleController` with the reference's suspension and tyre values and its control model:
  - constant rear-wheel drive with a hard speed cap, and Shift boost
  - Space/Ctrl brake on all four wheels, reverse, and a coast impulse when no pedal is held
  - linear-rate steering, front wheels only
  - auto-flip after 1 s on its side, and the H horn hop
- Values live in `settings.arcade` / `rebuild.arcade` in reference units, scaled by `rebuild.worldScale = 1.6`.
- The original car is kept as the `sim` preset (`src/vehicle/simVehicle.js`, renamed from `vehicle.js`). Select it with
  `?vehicle=sim` or the debug-panel dropdown. `vehicle.js` is now the preset factory.
- Verified that Rapier multiplies suspension force by chassis mass (as cannon does), so stiffness/damping stay unscaled.
- `src/debug/feelProbe.js` checks 19 doc 07 targets plus 2 sanity checks: `npm run probe:feel` in Node, or the
  **Run feel probe** button with `#debug`. All pass within ±5.2% with no tuning; results are in doc 07 §5.
- Visuals:
  - wheels follow the controller (suspension, steer, spin, slide spin)
  - antenna spring with a green placeholder pennant
  - brake and reverse lights
  - the placeholder body is scaled to the arcade chassis
- Input: Space/Ctrl brake, Shift boost, Q handbrake drift (our addition), H horn. Ctrl/Cmd shortcuts are no longer
  swallowed. The touch "H" button became "Brake".
- `R` fades out, respawns at the nearest `spawn_`, and drops the car from 19.2 m (`src/ui/screenFade.js`).
- Physics gravity follows the preset (−20.8 m/s² arcade, −9.81 sim).
- The shadow blob, chase camera FOV boost and shader speed now read the vehicle's own ride height / top speed.

Drive-test checklist (run in the in-app browser with scripted key input):
- [x] car drops in at boot and settles at 0.45 m ride height
- [x] W moves it nose first; cap 15.7 m/s; Shift boost to 31.9 m/s
- [x] Space brakes to a stop; S reverses at 15.9 m/s
- [x] H hops the car; A/D reach full lock (0.534 rad)
- [x] brake lights light up and the antenna tips forward under braking
- [x] R fades, respawns, and lands
- [x] an upside-down car rights itself within ~1.5 s
- [x] `?vehicle=sim` loads with −9.81 gravity, drives, and drifts on Space
- [x] the feel probe passes in the browser (41 ms) and in Node
- [ ] side-by-side feel against the live 2019 site, by a human (not automatable)
- [ ] touch controls on a real phone (the touch pad is reworked in Phase 2)

## Phase 0 — Reference verification

- Cloned folio-2019 (MIT, commit `540f135`) to `../_reference/folio-2019`, outside this repo. Nothing from it is copied here.
- `docs/pursuit-arena/01-reference-analysis.md`: every approximate value checked against source with `file:line`; §7 "Confirmed values" filled in.
  Corrected: chassis mass 40 (not 20), no quadratic throttle ramp, speed cap 9.71 u/s (units/ms in source), brake 1.35, steering 0.015 rad/ms,
  camera pitch 32° (not 45–60°), screen-space floor gradient, no falling intro letters (radial rise reveal instead),
  flip is an off-centre impulse with no speed condition, `R` respawns at the single start point, and the horn makes the car hop.
- New `docs/pursuit-arena/07-feel-targets.md`: 17 vehicle and 10 camera targets in reference units and scaled metres, measured by a headless
  re-run of the reference car, plus the scaling rules (not every value scales by `s`).
- Flagged for later phases: verify Rapier's suspension-force convention first in Phase 1; doc 03's "Airtime > 2 s" badge is unreachable on a 15° ramp.
- No runtime code changed. `npm run build` passes.

Manual checks not done: the live site was not driven side by side (planned for Phase 1).
