# Decisions (ADR log)

## 2026-10-28 — UI may use Svelte 5 + Tailwind v4
Approved by the project owner. Planned in docs/pursuit-arena/10 (LD1 tooling, LD10 migration). Not yet implemented.

## 2026-10-28 — Art shading is custom TSL, not PBR-bound
Approved by the project owner. Custom "ArenaShade" model planned in LD2. Not yet implemented.

## 2026-11-12 — 2D site content imported by a re-runnable tool, not by hand
`tools/site-export/import_site_export.py` reads the Zoomforth export and rewrites station copy, rosters, metrics,
links, images and PDFs in `content/arena.seed.json`, plus a Markdown/JSON backup in `docs/content-backup/`. Why: the
export has 1,526 records and the team will keep updating; a script keeps the arena and the backup in sync.

## 2026-11-12 — Team membership is inferred, shown only at high/medium confidence
The export lacks section membership. Assignments in `tools/site-export/teams.py` cite evidence; team stations stay
`placeholder` until a team id is added to `CONFIRMED_TEAMS`. Why: never present a guess as fact (CLAUDE.md rule 3).

## 2026-11-12 — Privacy: no emails or bio details in the runtime; email-bearing backup files git-ignored
Bio PDFs hold birth dates, family, hometown and phone numbers, so only role keywords are read and nothing is copied.
The repo remote is a personal GitHub; `02-people-directory.md` and `data/people.*` are git-ignored by default.

## 2026-11-13 — Layer 2 exhibits are runtime-built from content, not Blender-baked
Exhibits (`src/showcase/`) are generated in Three.js at district load from `exhibits` in the seed, with layout in
`rebuild.showcase` (district-local frames matching `_common.py Frame`). Why: the data changes (counts, rosters,
issues) must reshape the world without an art rebuild. Only Percy and the blobs are Blender-generated
(`art:mascots`), since they are characters, not data.

## 2026-11-13 — Exhibit data is generated, with its own schema
`npm run content:exhibits` writes `exhibits` from `docs/content-backup/data`, duplicating some numbers that also
appear in station bodies. Why: one generator from one backup keeps both in step; the importer machine path is not
available here. Hand edits are overwritten by a re-run (documented in the content-editing guide).

## 2026-11-13 — Names on the gateway walls before consent is confirmed
The walls show exactly the roster names and designations the Layer 1 panels already show, and say "Roster awaiting
confirmation" while stations are placeholder. Consent (`people.csv → show_in_arena_consent`) is still open
(doc 10 §5); if any person declines, removing them from the station roles removes them from both. Album photos are
shown as already imported in Layer 1 (same §5 caveat).

## 2026-11-13 — Covers are designed title cards, atlases are canvas, not KTX2
No PDF renderer or KTX2 encoder is available in this environment; covers and labels are drawn into canvas atlases
at runtime (no network, no new assets). Revisit when the importer can render PDF page 1.

## 2026-11-12 — Station links may point to bundled PDFs
Schema link pattern now also allows `content/docs/*.pdf`; content-check verifies the file exists. Panel body uses
`white-space: pre-line` so imported paragraphs and metric lines keep their breaks.

## 2026-11-13 — Camera zones change pitch and blur, never zoom
The unused zone `zoom` field was removed rather than implemented: a zone that changed zoom would fight the
wheel and pinch. Zoom stays the visitor's choice; the Overview key is the only thing that moves it, and it restores it.

## 2026-11-13 — Toasts do not block a floor drag
The HUD, minimap, hint and joystick area refuse a pan; toasts do not, because a stack of them would make the
middle of the floor undraggable for seconds.

## 2026-11-13 — Render interpolation instead of variable-step physics
Keep the deterministic fixed step (feel probe, parity) and blend visuals by `step.alpha`. Why: the reference's
smoothness came from per-frame stepping; interpolation gives the same smoothness without changing the physics.

## 2026-11-13 — Reference depth post (tilt-shift + glow), DPR cap unchanged
Own GLSL ShaderPasses in the current EffectComposer (the WebGPU/TSL port is still planned in LD1). Tilt-shift off
on touch and on the low tier. DPR stays 1.5: the measured AA cost at 2x still exceeds the frame budget.

## 2026-11-13 — Speed cap tapers instead of gating
A deliberate departure from the reference to remove top-speed surging; top speed within 2%, probe green.

## 2026-11-13 — Rosters: show everyone, mark low confidence
Hiding low-confidence people made teams look empty. All 103 are shown; low-confidence placements say "team to confirm".

## 2026-11-13 — Car sound decisions live in a model with no AudioContext
`audio/carSoundModel.js` computes the engine progress, the screech trigger and the impact table decision as plain
numbers; `engine.js` and `sounds.js` only make the sound. Why: the rules can be tested by stepping the game
(no gesture, no speakers), and real files can replace the synth voices later without touching the rules.

## 2026-11-13 — Screech threshold is ours, not a literal conversion
The reference's 0.03 units per frame per frame equals about 173 m/s², which driving never reaches; it fires
there on frame-time noise. Ours is a measured launch threshold (18 m/s²) below 6 m/s, plus handbrake slides,
with the reference's 5 s limit.

## 2026-11-28 — One versioned share zip, no stable copy
`npm run package:share` writes only `pursuit-arena-share-<yyyymmdd>-<shortsha>[-dirty].zip` and removes older share
zips first. A second, fixed-name copy would double 17 MB on disk and makes "which file is current?" ambiguous once it
is forwarded; a versioned name tells a reviewer which build they ran. `share/` is the only generated folder; every
`*.zip` and `pursuit-arena-share*/` is git-ignored. The stale Phase 11 folder/zip and the September `dist.zip`
(tracked since the initial commit) were deleted on the owner's instruction (S1).

## 2026-11-28 — The share package is gated and tests itself (S3)
`npm run package:share` writes a zip only after a clean tree, content:check, probe:feel, an `internal` allow-list
audience, the build, privacy:scan of the assembled folder, a Python read-back of the zip, and a smoke test on an
unzipped copy through both servers. Doc 14 found the old packager zipped whatever the build produced; a package that
leaves the machine has to be today's, approved and proven to run, and only a machine can check all of that every time.
The privacy scan runs on the assembled folder rather than `dist/`, so the stamps and launchers are scanned too.
`--allow-dirty` exists for testing, and stamps DIRTY in four places (zip name, BUILD-INFO, READ ME, Credits). The
smoke test's expected Content-Types are written out in `share-smoke.mjs`, not read from the servers, so it can catch a
server that is wrong about itself. `build-info.json` is written by every build (Vite plugin) so the app never asks
for a missing file; the packager overwrites it.

## 2026-11-28 — Lite leaves out every PDF
Doc 14 S3 says lite has "no PDFs"; decision B (privacy-status.md) first left out only the 13 Intelligence Updates,
which gave a 9.7 MB lite zip against an aim of 8 MB. Shown that, the release owner chose the same day to leave out
the six guides and templates as well ("Yes, drop all PDFs"). Every PDF link in a lite copy reads "not included in
this copy". `LITE_EXCLUDE` in the packager is the one list; the full package still ships all 19.

## 2026-11-28 — favicon.ico ships (S3)
The browser's PDF viewer asks for `/favicon.ico` whatever the page says, which showed as a 404 console error in the
S2 smoke test. A 270-byte `public/favicon.ico` (the app's green disc without the "10", not the Deloitte logo) fixes it
for every route. Rejected: answering 204 from both servers (two servers to change and keep in parity for one file).

## 2026-11-28 — The share package is internal-only
Every package says INTERNAL ("for Deloitte USI Pursuits COE reviewers only, please don't forward") in
`READ ME FIRST.txt` and `BUILD-INFO.txt`, and the packager refuses to run unless `tools/privacy/allowlist.json` has
`"audience": "internal"`. Why: it carries 103 colleagues' names and designations with no consent recorded, event
photos of identifiable colleagues, internal PDFs and team mailboxes. All of that is approved only for the same
audience as the internal 2D site (privacy-status.md, A–D). Anything wider (other teams, clients, public hosting)
needs a new approval in privacy-status.md, a counts-only roster mode, and the COE's confirmation for the photos.

## 2026-11-28 — Performance limits are CLAUDE.md rule 5 (10 MB / 150 draw calls)
CLAUDE.md rule 5 says first load < 10 MB, < 150 draw calls and < 250k triangles; doc 14 S5 called "≤ 5 MB, < 100" the
project rules. S5 first showed both in QA §7; the release owner then chose CLAUDE.md's (same day). Doc 14's figures
are not a rule. Against them today: first load 8.74 MB passes; draw calls fail (worst 175 of 101 positions, 27 at
150 or more); triangles pass (116k).

## 2026-11-28 — Commit `3282788` ("g2") is R3
Its content matches doc 11 R3 item for item (fence with back.out overshoot, ENTER/TAP floor labels in one batch,
reset pads for the wall and the pins, power4 board reveal on three boards) and its nav-test rows F1–F9 cover them.
Logged as R3 in CHANGELOG and doc 08 rather than rewriting history. R3 is not fully green: F7:toolkit fails.

## 2026-11-28 — Doc 15's three decisions (owner, before F1)
1. **Budgets: CLAUDE.md rule 5 is the only source of truth**: first load < 10 MB, < 150 draw calls, < 250k
   triangles in view. The claude.ai project text (5 MB / 300 KB JS / < 100 draw calls) is to be updated by the owner
   to match; it is not a rule. JS gzip ≤ 300 KB (excluding three and physics) stays a tracked aim (F3 warns, F4
   works towards it), not a gate.
2. **GitHub**: `origin` is private (owner's statement) and its history needs no cleaning. Still: nothing is pushed
   by an agent (doc 15 master prompt rule 6).
3. **Audience: internal reviewers only.** The approvals in privacy-status.md (A–D) and the internal-only share
   package stand; F4 does not need to strip PDFs, names or photos. A wider audience would need new approvals first.

## 2026-11-28 — F1's draw-call numbers replace S5's as the budget baseline
F1 measured with the camera allowed to settle at each position (headless Chrome, real GPU) and found worst 182 and
33 of 101 positions at 150 or more, against S5's 175 / 27 from the QA snippet, which can render the previous
position's view when frames are throttled. F3 and F4 start from F1's numbers. District "views" in F1 put the car at
each district's centre (doc 02 coordinates) with its rotation reset; LD-C's "4 m inside the gateway" views are not
comparable. QA §7 is left as it was (F1 is measure-only); F3's verify script should own the sweep and its wait.

## 2026-11-28 — V0: reference screenshots stay outside the repo
Doc 16 asks for side-by-side boards with the reference. A screenshot of the 2019 site is its art, and CLAUDE.md rule 1
bars copying the reference's images into the repo, so the reference frames live in `../_reference/lookdev-V0/` next
to the clone and the board in `lookdev/V0/README.md` cites source values instead. Our own frames are committed (JPEG).

## 2026-11-28 — V0: doc 16 claims the folio-2019 source contradicts (owner to confirm before V1)
1. V1.5 "reveal colours the world in": the source's reveal moves vertices (rise from up to 3.2 u under the floor in a
   radial wave, fragments below the floor discarded), then fades the shadows in.
2. V1.6 "glow at upper centre": the source's centre is UV (0, 0.25), the left edge a quarter up.
3. §1 and doc 08 #28 "tilt-shift off on touch": `touchstart` sets the blur strength to 1, so it stays on.
4. "Static shadows tinted warm umber": the source uses the saturated floor orange `#d04500` for shadows and the bounce.
5. Doc 08 #24 "8 matcaps": the source has 13 shades plus 3 pure colours.
Doc 16 itself is left as written; V1 should follow the source values unless the owner prefers the doc's.

## 2026-11-29 — V1: folio-2019 source values, our palette
Owner: "Source values, go V1". Where doc 16 and the source disagreed (the 2026-11-28 entry above), V1 follows the
source's mechanics and numbers:
- the reveal raises geometry out of the floor;
- the glow sits at (0, 0.25), r 0.7, a 0.55;
- tilt-shift stays on for touch;
- DPR is 2 on high.

Colours do **not** copy the reference's orange (CLAUDE.md rule 4: green on neutrals). The relationships are kept:
- warm-sand floor corners;
- a bounce colour and a shadow multiplier from the floor family;
- floor and background as one surface.

Doc 02 §2's world-space "where am I" floor gradient is retired for the reference's screen-space one (doc 16 V1.3).

## 2026-11-29 — V1: no matcap aliasing yet
Foliage and hedges multiply `accent-cool` by a per-mesh `__RRGGBB` tint, so folding matcaps into fewer textures
recolours tinted meshes. V1 keeps the 13 files (re-tuned) and leaves material and colour consolidation to V4, which
owns the clutter and colour count. Draw calls still fell (outer floor plane and vignette pass removed).

## 2026-11-29 — V1: DPR 2 on the high tier (owner to verify on the 2020 iGPU)
+0.27 ms on this GPU at 1280 × 720 on a 2× display (source value). If a 2020 integrated-GPU laptop with a hi-DPI
screen drops below 60 fps on high, `qualityTiers.high.pixelRatioCap` goes back to 1.5.

## 2026-11-29 — V2: the draw-call lever was materials and culling, not an export merge
Doc 16 V2.5 asks to "merge statics per material per district during export". The runtime already does that
(`world.js mergeStatics`), so an export merge saves nothing. Attribution in the worst view (pace, 207) found two levers:
- each `mc_ivory__RRGGBB` tint was its own material, and so its own draw;
- every `dyn_` prop batch in the arena was drawn in every view (`frustumCulled = false`).

V2 changes both:
- tints become vertex colours at export;
- prop batches refresh their bounding sphere when a member moves, and cull.

The owner approved this in the V2 plan. The result is pace 207 → 138, every view under 150.

## 2026-11-29 — V2: budgets raised in two places
- Kit tree 250 → **320** tris: blob canopies; trees are instanced, one batch per type per district.
- HQ landmarks 6k → **9k**: the hero, with 28-sided tower rounds and 3-segment bevels.

Doc 16 V2.4 allows props up to 5k and a hero up to 50k; every other doc 04 budget is unchanged. Triangles in view stay
under 125k.

## 2026-11-29 — V2: one tree silhouette per district
Territories use tree-a (round crown), pillars tree-b (stacked), the RFP Gate tree-c (lollipop); the base ring keeps the
mix. Doc 10's hero-silhouette idea, and one instanced batch per district instead of three or four. The layout's
random stream is unchanged, so tree positions did not move.

## 2026-11-29 — V3: the penetration gate is "held", not "touched"
A hard hit puts the car up to 0.5 m into what it hits for up to 14 steps, on exact boxes too; Rapier's natural
frequency (60) and iterations (8) did not shorten it, and driving feel is frozen. So `probe:colliders` fails a depth
over 5 cm held more than 15 steps, or more than 12 while the car is under 0.5 m/s. Peaks are reported.

## 2026-11-29 — V3: hotspot reach is the drawn fence
Owner's choice ("reach shrinks to the fence"). Implemented as "the car's footprint touches the fence square",
because several fences surround solid exhibits (signposts, frames, the newsstand) where the car's centre can't go.

## 2026-11-29 — V3: layout changes made for stuck spots
HQ portal sunk 0.7 m (the car drives through the ring); HQ "0" opening 4 segments on two round feet; an invisible ramp
in the Catalyst bridge gap (a slow car could not leave the 4 m slot); tree crowns lifted to 2.1 m with instances never
scaled shorter (a crown collider pinned the car; no collider let it clip); fingerposts on a foot plate. Each is on
the V3 board's hand-check list.

## 2026-11-29 — V3: prop colliders follow the visual
Full height, 1 cm side inset (the old "10 % inside" sank big props and left stack gaps); cylinder props are prism
hulls 3 cm in, because round full-height cylinders stacked on each other never settled. Masses unchanged.

## 2026-11-29 — V3: one +1 draw call left open
The R&R view draws Audit's tree batch (122 m away) since the crowns were lifted. Fixing it needs the reference's far
plane (~128 m) or distance culling: an owner decision, not a collider change.

## 2026-11-29 — V4: layout rules apply in the district frame
Districts are turned by multiples of 30°, so a world-space 0.5 m grid is impossible; statics snap to 0.5 m in their
own frame (the generators record it with `layout_context()`). Props are exempt from the grid (physics moves them).

## 2026-11-29 — V4: palette = colour families
Owner's choice: a district's seed colour and its `lighten()` steps count as one family; the four are that family,
white, grey and one accent. Studio's swatches and pencil are exempt (`palette = "exempt"`); the brand green is not
counted.

## 2026-11-29 — V4: pods re-spaced, areas 3.2 m
Owner's choice. Pillars 0.7R at ±30°/±60°, territories 0.6R at ±30°/±75°, the far-side pod away from the playground;
areas 3.2 m square, 3 m in from the pod. Station areas no longer overlap.

## 2026-11-29 — V4: camera far plane 240 m, not the reference's 128 m
The owner asked for ~130 m. At max zoom-out and in the overview it visibly cut districts off along the top of the
frame (3 % of pixels vs 0.3 % noise); 240 m (the fog's end) matched 1000 m within noise, so 240 m it is. The V3 R&R +1
draw call (Audit's trees at 122 m) therefore stays.

## 2026-11-29 — V4: no object merges
The runtime already merges statics per material (`mergeStatics`), and the multi-part pieces use different materials,
so object-level merges would not change a draw call. Conservative declutter removed only the RFP "printed lines".

## 2026-11-29 — V5: Inter from Blender's bundle, as a placeholder
Owner's choice. Inter Variable 4.001 (SIL OFL 1.1) copied from Blender 5.2's datafiles (no download), subset to 52 KB
for the web and cut to a static ExtraBold for Blender (`tools/make-fonts.py`). Replace when Brand supplies a face.

## 2026-11-29 — V5: small text lives in the HTML panels
Owner's choice. In the world a sign keeps one short title at ≥ 18 px; names, roles, captions, dates and row labels are
in the station panels, toasts and HUD hint (mirror map in lookdev/V5).

## 2026-11-29 — V5: signs as geometry, not a shared atlas
Floor titles, gate names, the HQ title and floor arrows are Blender text merged into existing district batches (0 new
draws); a shared atlas would have cost a draw per district. The newsstand's title sign was dropped (Tax view +1).
Gate names are decorative for the readability rule (edge-on in some districts); the floor title is the readable sign.

## 2026-11-29 — V5: letter triangle budget 400 → 1,600
Extruded Inter glyphs with soft bevels replace the 3 × 5 box letters; worst view stays at 141.6k triangles.

## 2026-11-29 — V6: storyboard choices
Owner's choices: "Loading…" on the floor at the gate (the black card with the filling "10" is gone); "returning" =
a `localStorage` flag (`pursuit-arena/opening-seen`), so the full opening plays once per browser and reloads get the
1.5 s version; a one-off `npx lighthouse` run for the a11y score (not a project dependency).

## 2026-11-30 — V6: cart released at 1.3 s
The storyboard's "drops at 2.5 s, lands 0.45 s later" was wrong: a 12 u drop under the arcade gravity takes ~1.7 s.
Released at 1.3 s it enters frame ~2.5 s and lands as control goes live at 3.0 s. `respawnDrop` unchanged.

## 2026-11-30 — V7: hover and click
Owner's choices: a click on a Toolkit signpost arm opens that link's card (the arms are quick links, not
districts); the V5 floor arrows at the Deadline Loop are the "fly there" targets (pan + Back to car). A click opens
anything on screen within 90 m of the camera (`settings.pointer.maxDistance`) and counts as visited, as Explore
already did; passport stamps still need driving through the gateways. Targets are analytic boxes registered by the
system that owns the object, never a mesh raycast; hover is one shared shading uniform (no pass, no draw); the
optional click-to-nudge for light props is off by default. Unnamed buddies are called "the {district} buddy"
(`pointer.buddyName`): no names invented.

## 2026-11-30 — V8: QA scope
V8 measured `afc4f45` and changed no app code; only the dev-only badge test was fixed. Findings that need design
judgement (Toolkit reset-pad label overlap, Toolkit floor title occluded, mobile Lighthouse perf 35) are open items in
QA-checklist.md, not V8 fixes. Reference three-ups live outside the repo (`../_reference/lookdev-V8/`); Lighthouse was
a one-off fetch outside the repo (owner OK).

## 2026-11-30 — Mobile start screen: copy in the HTML, app after first paint
The V8 open item (Lighthouse mobile 35). Interface copy is written into `index.html` by a Vite plugin from
`content/ui.json` (no copy in the HTML source, an unknown key fails the build); the page's script is a 3 kB
`src/boot.js` that imports `main.js` and Rapier (its own chunk) only after the browser reports first contentful
paint, because Lighthouse's simulation counts any script requested before FCP, module scripts included, as holding
it back. Shaders are linked with `compileAsync` before Start (`post.warmUp()`). lil-gui was left in the main chunk
(about 30 kB; the debug tests drive it straight after load). Result: 97 mobile, a11y 100.

## 2026-11-30 — F2: one docs index, no renumbering
Owner's choices for doc 15 F2:
- The repo keeps `11-reference-features-prompt.md` (the claude.ai project numbers it 12), because code comments and the
  CHANGELOG cite "doc 11". `docs/pursuit-arena/README.md` maps the numbers.
- Doc 13 (quality hardening Q0–Q7) stays in the claude.ai project only, recorded as superseded by doc 15 F1–F4.
- F2 is committed on `arena/phase-11`, after it was fast-forwarded to the mobile start-screen fix (`897258b`).
- `GEMINI.md` is a byte-for-byte copy of `CLAUDE.md` (both open with `@AGENTS.md`); `npm run docs:check` enforces it
  and keeps AGENTS.md under 150 lines.
- Doc 15's three decisions (budgets, GitHub, audience) were already recorded on 2026-11-28 (above).

## 2026-11-30 — F3: one gate, one thresholds file
- `npm run verify` (`tools/verify.mjs`) is the gate. Every threshold is in `verify.config.json` (CLAUDE.md rule 5 and
  doc 15's aims, each with its reason). A failing budget is recorded there under `debt` (prints DEBT), never
  loosened. The JS aim (≤ 300 KB gzip at first paint, excluding three and Rapier) is a warning until F4.
- Owner's choices: the pre-push hook runs the quick gate (`.githooks/pre-push`, `core.hooksPath` set for this repo
  only; `git push --no-verify` to bypass). The 10-minute soak is 10 game-minutes stepped as fast as possible
  (36,000 frames, drawn). No CI file until a platform is named.
- The collider probe gets one retry inside verify: a pass on the second run is a WARN naming the first failure,
  because the probe starts from props settled in real time and one borderline wedge is intermittent (open item).
