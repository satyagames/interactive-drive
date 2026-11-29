# V5: Readable 3D text and a signboard kit

Doc 16 V5, branch `arena/phase-11`, base `0f8797d` (V4). Owner's choices for this phase:
- **Inter** (SIL OFL 1.1), copied from Blender 5.2's bundled fonts (nothing downloaded), as a placeholder until Brand approves a face;
- **small text moves to the HTML panel**, so in the world a sign keeps one short title;
- **static floor arrows** at the Deadline Loop.

The harness is the same as V1–V4 (`scripts/`): copies, plus `readability.mjs`, `firstload.mjs` and `sweepattrib.mjs`. Raw data is in `data/`.

## 1. The rule

At 1280 × 720 and default zoom:
- **titles** need capitals of at least **18 px**;
- **secondary text** needs at least **14 px**;
- contrast must be at least **4.5:1**;
- **upright signs** must face within **±20°** of the camera's reading direction (azimuth 38°). Floor text is read upright from the camera.

Measured scale is about 26 px per metre on an upright sign and about 14 px per metre on the floor. That sets three capital heights in `src/config.js` `settings.signs`:

| Capital height | Value |
|---|---|
| `titleCap` | 0.74 m |
| `secondaryCap` | 0.56 m |
| `floorTitleCap` | 1.25 m |

The atlas density is 128 px/m. A sign quad's role (`title` or `secondary`) is stored when it is created (`mesh.userData.roles`), and `readability.mjs` checks each quad against its role. 3D signs are listed by the generators in `blender/reports/*.json` (`signs`, via `record_sign`).

## 2. What changed

| Area | Change | Where |
|---|---|---|
| **Typeface** | Inter Variable 4.001 from `<Blender 5.2>/datafiles/fonts/Inter.woff2`:<br>• web subset (Latin-1, punctuation, arrows; weight axis kept): **52 KB** `src/assets/fonts/inter-latin.woff2`<br>• static ExtraBold cut for Blender: `blender/fonts/Inter-ExtraBold.ttf`<br>• `OFL.txt` beside each; CREDITS entry | `tools/make-fonts.py` (dev-only, fontTools) |
| HTML and canvases | `@font-face` (relative URL, so it is hashed and works from a sub-path); the HUD and menus use Inter; canvas atlases wait on `document.fonts.load` (weights 500/700/800) before drawing | `src/styles.css`, `src/showcase/labels.js` `fontsReady`, `src/main.js` |
| **Sign helpers** | `signText(atlas, text, {cap, weight, fg, bg, maxWidth})` sizes a sign strip in metres from its capital height and breaks it onto two lines if it is too wide. `contrastRatio` and `inkOn` pick dark or light ink at 4.5:1 or better | `src/showcase/labels.js` |
| **Intro letters** | PURSUIT ARENA and the golden "10" are extruded Inter glyphs (were 3 × 5 box stacks):<br>• the words come from `content/ui.json` `start.title`;<br>• laid out across the reading direction;<br>• the first word on the back row, the second in front with the "10" beside it, rows 6 m apart so neither hides the other.<br>Colliders are a convex decomposition of each glyph (Hertel–Mehlhorn), stored as **one `collision_*_hulls` node per letter** whose loose parts are the hulls. Letter budget 400 → 1,600 triangles | `gen_district.py` `letter`, `_common.py` `glyph_pieces`, `dyn(('hulls', …))`, `src/world/colliders.js` `colliderDescsFromProxy` |
| **Floor titles** (kit a) | Each district's short name (`sign_name`: "Audit: Assurance Citadel" → "Audit") as flat Inter at 1.25 m capitals on the plaza:<br>• read upright from the camera, two lines where wider than 9 m;<br>• a darker step of the district colour at 4.5:1 or better on the floor;<br>• geometry in the district's existing batch, so no new draw | `gen_district.py` `decal_<id>_title` |
| Area pads (kit b) | The ENTER/TAP board stands up, faces the camera and is drawn in Inter 800. The subtitle stays in the HUD hint | `src/world/areaMarkers.js`, `settings.areas.label` |
| **Project boards** (kit c) | **Memory Lane**: a title strip on two posts, cards without captions.<br>**Newsstand**: masthead covers, with an orange corner flag on the newest.<br>**Wins board**: one strip (heading + set title) at title size; flap digits sized from `secondaryCap`; row labels and footer removed (the HQ org panel holds the figures) | `memoryLane.js`, `newsstand.js`, `winsBoard.js` |
| Signposts (kit d) | Blank arrow arms, with one title per post via `signText` (≤ 3.2 m) | `signposts.js` |
| **Floor arrows** (kit e) | At each outer spoke just past the Deadline Loop:<br>• a painted chevron down the spoke;<br>• the name of the pillar (or the RFP Gate) it leads to, at 1.25 m capitals;<br>• road paint in the kerb batch | `gen_base.py` `road_arrows` |
| Gate names (kit f) | The district's short name in extruded Inter on the lintel face the camera can see (one face; the camera never orbits) | `gen_district.py` `sign_<id>_gatename_*` |
| HQ | "Pursuits HQ" in extruded Inter on the tower's first ledge, facing the camera | `sign_hq_title` |
| **Small text → HTML** | People walls: rooftop wing titles (team name, or `showcase.wallPendingShort` "Pending" on orange), plain tiles.<br>Champions: one blank plate with a star (the name is in the toast).<br>R&R: one "Thank It Forward" title and one "BrightStar Awards" title.<br>Learning garden: the number only, at title size | `peopleWalls.js`, `champions.js`, `rnr.js`, `learningGarden.js`, `content/ui.json` |
| Size cuts | Sign meshes take white-corner UVs instead of AO charts, so they add nothing to the bakes. Letter colliders are one node each instead of ~20 | `polish.py` `_unbaked`, `dump_uv` |
| Probe fixes | Letters `angularDamping` 1.0 (letter U never came to rest); Studio easel board lowered (it wedged a car); R&R trophy `angularDamping` 3 | `gen_district.py`, `rnr.js` |

**HTML/ARIA mirror map**:

| In the world | Its HTML mirror |
|---|---|
| District floor titles, gate names, floor arrows | The Explore menu (every district by name) and the HUD's next-stamp line |
| Area pad ENTER/TAP | The HUD hint (`aria-live`): "Enter: open …" |
| People wall titles and tiles | The station panel lists names and roles |
| Champions plate | The toast that names the champion found (`showcase.championFound`) |
| Wins board | The HQ org panel lists every figure |
| Memory Lane, newsstand | The station panels: album titles, issue dates and links |
| Intro letters | The start screen's title |

## 3. Numbers

| | V4 (`0f8797d`) | V5 |
|---|---|---|
| **Readability** (`readability.mjs`) | 453 read, **453 fail** (max 9.1 px) | 73 read, **0 fail** |
| First load, production build (decoded bytes before the start button / within 15 s) | 9.58 MB | **9.63 MB** / 9.63 MB (font 52 KB) |
| All GLBs | 2,514,424 B | 3,001,060 B |
| AO bakes | 2,146,065 B | 2,189,216 B |
| Triangles authored | 84,982 | 139,234 (letters and text) |
| Triangles, worst view (high / medium / low) | 116.6k | 141.6k / 137.3k / 137.3k |
| 14 views, worst calls (high / medium / low) | 138 / 136 / 121 | 137 / 135 / 119 |
| Sweep, 101 positions | worst 114, median 76, p90 100, 0 ≥ 150 | worst 114, median 76, p90 100, 0 ≥ 150 |
| probe:colliders | passes | passes |
| Nav / audio | 68/68, 22/22 | **68/68, 22/22** |
| art:validate (fit, layout), probe:feel, content:check, privacy:scan, test:privacy, test:serve, build, console | OK | OK |

**Readability by set (V5, cap px).** Each value is the range across that set's signs:

| Set | Signs | Cap height | Role |
|---|---|---|---|
| Floor titles | 19 lines | 18.9 | title |
| Floor arrows | 6 | 18.9 | title |
| Intro letters | 2 rows | 64.3 | title |
| HQ title | 1 | 24.7 | title |
| Toolkit signposts | 4 | 20.3–21.0 | title |
| People wall titles | 15 | 19.5–20.4 | title |
| Wins strip | 2 | 21.8 | title |
| Wins flaps | 15 | 14.7–16.0 | secondary |
| R&R titles | 2 | 18.0–18.2 | title |
| Garden numbers | 3 | 18.0 | title |
| Memory Lane title | 1 | 19.2 | title |
| Area ENTER/TAP | 3 | 16.2 | secondary |

Gate names are recorded as decorative: a gate faces along its spoke, so it is edge-on from the camera for some districts, and the floor title is that district's readable sign.

**Draw calls.** The 14 views, measured on all three tiers against `../V4/data/measure-v4.json`:
- Single views move ±1 between runs. Per-object attribution on each tier (`data/attrib-v5-{high,medium,low}.json`) shows every rise over V4 is the `vfx:glow` transient. Without it, no view on any tier rises.
- Several views drop by 1. The newsstand's planned title sign was **dropped** because it added one draw in the Tax view.

**The sweep** keeps its summary, but 5 of 101 positions gain one or two scene draws, and 11 lose one or two. Per-object diff against V4 served from a temporary worktree (`data/sweepattrib-v{4,5}.json`):

| Position | What appears there that V4 did not draw |
|---|---|
| (−44, −22) | HQ's ivory batch (the floor title widens its bounds) |
| (−44, 44) | Memory Lane's title strip |
| (−22, 88) | the gold "1" and "0" (now beside ARENA, in view from the south) |
| (22, 0) | Audit people-wall lamps |
| (88, 0) | the BrightStar title; Audit people-wall titles |

These are bounding spheres reaching a neighbour's view. They are within the sweep's median and p90, and none is in one of the 14 views.

## 4. Deviations from the plan

- **No shared sign atlas.** Floor titles, gate names and arrows became geometry that merges into existing district batches: that costs zero draws, where a shared atlas costs at least one per district. The runtime boards keep their own atlases (they already existed).
- **Newsstand title dropped** (Tax view +1).
- **Gate names are decorative** for the rule (see §3).
- **Sweep**: five positions gained draws (table above). The required check is the 14 views.
- Floor titles do not fade in after the reveal: they are geometry and rise with their district.
- The area pad label is measured as secondary (16.2 px), not 18 px: it is a key cap, and the HUD hint mirrors it.

## 5. Hand checks for the owner

1. Drive from the RFP Gate. Do "PURSUIT / ARENA 10" read in order, and do the letters topple and settle naturally?
2. Check each district's floor title and the six floor arrows at the Deadline Loop for legibility at default zoom and at 360 px wide.
3. Approve the typeface (Inter placeholder) or supply Brand's face. `tools/make-fonts.py` regenerates both cuts.
4. The "Pending" wing titles are on orange (placeholder content stays visibly marked).

## Frames

`before/` (V4) and `after/` (V5): RFP Gate, HQ plaza and R&R arena, on high and low.
