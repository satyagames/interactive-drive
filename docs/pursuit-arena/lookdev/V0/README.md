# V0: look audit and target board (measure only)

Doc 16 V0, 2026-11-28, HEAD `3d52765`. **No app code changed.** Machine: this dev PC (RTX 4080 SUPER), Chrome 158
headless with the real GPU (ANGLE D3D11), 1280 × 720, DPR 1, dev server. Scripts: `scripts/` (throwaway CDP harness,
not wired into `package.json`); raw data: `data/`.

**Reference frames are not in the repo.** CLAUDE.md rule 1 bars copying the reference's images into the repo, and a
screenshot of the 2019 site is its art. The frames sit next to the clone in `../_reference/lookdev-V0/` (9 PNGs:
loading, start label, reveal at 0.5/1.5/3/6 s, intro drive, crossroads fingerposts, floor controls + tiles). Every
reference number below comes from reading `../_reference/folio-2019/src` (MIT), cited by file.

Our frames, `ours/`: the 3 bookmarks on high and low (`rfp_gate-*`, `hq_plaza-*`, `rnr_arena-*`), the opening at
0 / 0.4 / 1 / 2 / 3.5 / 6 s (`intro-*`), an area with its fence (`area-high`), the letters (`letters-high`), Culture
(`memory-lane-high`), Toolkit props (`toolkit-props-high`) and Studio signs (`studio-high`). The reference project
boards were not reached by the scripted drive (the car wedged against a plinth); their values come from the source only.

## 1. Board: reference vs ours, per topic of doc 16 §1

| Topic | Reference (source) | Ours (measured / config) | Gap |
|---|---|---|---|
| Matcaps | **13** shades + 3 pure colours (`World/Materials.js`: white, orange, green, brown, gray, beige, red, black, emeraldGreen, purple, blue, yellow, metal), not 8 | 13 generated (`public/textures/matcaps`), but districts tint `ivory` per material: Studio uses 13 distinct `mc_*__RRGGBB` colours, most districts 6–8 | Ours is many tints on one ivory sphere: flat and busy |
| Warm bounce | `uIndirectColor #d04500`, distance amplitude 1.75 u, strength 0.5, power 2; angle strength 1.5, offset 0.6, power 1 (`shaders/matcap/fragment.glsl`) | none | **Missing** (biggest look lever) |
| Floor | screen-space 4 corners TL `#f5883c` TR `#ff9043` BR `#fccf92` BL `#f5aa58` (`World/Floor.js`) | world-space NW `#0b3d2e` NE `#0d5b5f` SE `#e9e2d0` SW `#dadfe3`, fading into fog past 135 m | Cold, uneven by quadrant; grey-white ground in every frame outside the plazas |
| Static shadows | baked shadow textures, colour **`#d04500`** (saturated, same as the bounce), alpha from the texture, faded in after the reveal (`Materials/FloorShadow.js`, `World/Materials.js`) | AO bake multiplied untinted; reads grey | Tint and fade-in missing |
| Blob shadows | colour `#d04500`, max distance 3 u, power 2, orientation fade, alpha → 0.5 over 3 s after a 0.5 s delay; sun (-2.5, -2.65, 3.75) (`World/Shadows.js`) | tint `#2b1d14`, opacity 0.5, same sun vector, fade height 4.8 m | Colour is dark umber, ref is the floor's own orange |
| Reveal | **vertex** reveal: geometry rises from under the floor in a radial wave (distance/30, ×5, pow 2, `zAmplitude 3.2`, fragments below the floor discarded) over 3 s; floor shadows 0 → 1 over 3 s after 0.5 s (`shaders/matcap/vertex.glsl`, `World/index.js`) | districts scale in (0.9 s) when the car comes near; props drop 8 m; letters 18 m, 0.12 s stagger; no shadow fade | Different mechanic; **doc 16 V1.5 says "colours the world in": the source does not do that** |
| Tilt-shift | 9-tap separable, 1 − sin(πy), strength 1 per axis (`Passes/Blur.js`, `Application.js`) | own shader, strength 1.2, off on touch and low | Strength; **ref stays on for touch** (touchstart sets strength 1), doc 08 #28 is wrong |
| Glow | `#ffcfe0`, centre UV **(0, 0.25)** = left edge, lower quarter, radius 0.7, alpha 0.55 (`Application.js`) | `#fff0d9` at (0, 0.85) = upper-left, radius 0.85, alpha 0.35 | Position, colour, strength. **Doc 16 says "upper centre": the source puts it lower-left** (the pink haze in the reference frames is bottom-left) |
| Bloom / vignette | none / none | bloom strength 0.85, threshold 1.15 (low: off); vignette on, darkness 1.05 | Bloom and vignette both stronger than the reference |
| AA / DPR | no AA pass, `setPixelRatio(2)` | SMAA high, FXAA medium/low; DPR cap 1.5 high, 1 medium/low | FXAA prints X3595 + X4000 on low (`console_low`, both runs) |
| Camera | FOV 40, near 1, far 80 | FOV 40, near 1, far 1000; offset (17.96, 17.8, 22.95) = 34.2 m, elevation 31.4° | far plane only |
| Intro | floor label "loading" → "start" with area fence; reveal; letters as physics props (mass 1.5, blob alpha 0.4); car drops from 12 u; key caps + labels painted on the floor fade in at 0.5 / 0.75 s | black HTML start screen; camera dollies out from close while letters fall (frames 0.4–3.5 s show only floor and falling boxes); HUD instructions bar | Rebuild (V6) |
| Letters | extruded, heavily bevelled glyphs, one matcap | box stacks (2–5 boxes per glyph, compound colliders); readable as "PURSUIT ARENA" only from straight on | Rebuild (V5) |
| Signs | extruded 3D text on fingerposts (about 26 px cap, read by eye off our frame of the reference), floor-painted section labels, area border + fence + key label | canvas text quads in a system font; every one under 10 px cap (§2) | Readability (V5) |
| Mouse | areas take hover (pointer cursor) and click (`World/Area.js`, mouse mesh) | pan/zoom; no 3D hover or click | V7 |

## 2. Text readability (all 861 in-world text instances, 1280 × 720, default zoom)

Method: a pre-load hook records every `fillText` into an atlas canvas; each text is traced to its quad through the
`aRect` cell, and its cap height (0.7 × font size) is projected with the default iso camera centred on that label (FOV 40,
offset 34.2 m). Contrast is text colour vs the median pixel around the text in the atlas, times the material tint (before
tone mapping and post). "Facing" is the angle between the sign's front (or, on the floor, its text-up) and the camera's
reading direction (azimuth 38.05°). A cross-check against the live camera on the HQ wins board agreed within 25 %.

| Label set | n | cap px min / median / max | < 14 px | contrast min | < 4.5:1 | faces > 20° off | faces away (> 90°) |
|---|---:|---|---:|---:|---:|---:|---:|
| hq:wins:labels | 6 | 3.2 / 6.4 / 7.8 | 6 | 6.8 | 0 | 0 | 0 |
| hq:wins:flaps | 15 | 8.7 / 8.9 / 9.1 | 15 | 15.1 | 0 | 0 | 0 |
| audit:people:tiles | 192 | 1.0 / 1.8 / 3.6 | 192 | 6.9 | 0 | 96 | 96 |
| tax:people:tiles | 84 | 1.5 / 1.9 / 3.4 | 84 | 6.9 | 0 | 84 | 42 |
| consulting:people:tiles | 40 | 1.4 / 1.7 / 3.4 | 40 | 6.9 | 0 | 40 | 20 |
| studio:people:tiles | 32 | 0.9 / 2.1 / 3.4 | 32 | 6.9 | 0 | 32 | 16 |
| pace:people:tiles | 68 | 1.1 / 2.2 / 3.4 | 68 | 6.9 | 0 | 34 | 34 |
| catalyst:people:tiles | 16 | 1.7 / 2.3 / 3.4 | 16 | 6.9 | 0 | 16 | 8 |
| rnr:labels | 30 | 1.2 / 1.9 / 2.3 | 30 | 7.4 | 0 | 12 | 12 |
| lnd:garden:plates | 6 | 1.6 / 2.7 / 2.7 | 6 | 7.4 | 0 | 0 | 0 |
| toolkit:signposts:arms | 70 | 1.4 / 2.5 / 2.6 | 70 | 17.4 | 0 | 59 | 33 |
| innovation:newsstand:covers | 53 | 1.1 / 1.5 / 2.4 | 53 | **1.27** | **14** | 48 | 24 |
| culture:memory-lane:pictures | 166 | 1.0 / 1.8 / 1.8 | 166 | 6.7 | 0 | 143 | 83 |
| area-labels (ENTER) | 3 | 4.2 / 4.2 / 4.5 | 3 | 8.4 | 0 | 0 | 0 |
| champions:plates | 80 | 1.8 / 1.8 / 2.9 | 80 | 5.3 | 0 | 72 | 40 |
| **All** | **861** | max **9.1** | **861** | | **14** | **553** | **408** |

- **Every in-world text fails the 14 px floor; nothing reaches 10 px.** The reference's fingerpost "PROJECTS" is about
  26 px in our 1280 × 720 frame (read by eye). Text is drawn at 12–84 px in the atlas but laid on quads 0.28–0.65 m tall.
- Contrast passes everywhere except the newsstand covers: white dates on teal (3.45–3.61:1) and the "NEW" badge (1.27:1).
- 408 instances (47 %) show their back or edge to the fixed camera (people walls, memory lane, champions, signpost arms).
- Font: the system stack (`showcase/labels.js` `FONT`), no self-hosted face; atlases 512–2048 px, mipmaps on,
  anisotropy 4. The big titles (PURSUIT ARENA, "10") are box geometry, not text; gateway lintels carry no names.
- Per-instance rows: `data/labels.csv` (people's names and photo captions withheld).

## 3. Colliders (read-only)

Method: (a) offline over every GLB (node transforms + accessor bounds, Draco not decoded); (b) in the page with every
district visible (reduced motion): every static visual vertex in the car's height band (0.15–1.4 m) is projected onto
the nearest fixed collider (`world.projectPoint`), and the side faces of every fixed collider are sampled at 0.25 m and
measured to the nearest visual triangle; (c) a scripted drive. Details: `data/colliders.json`, `data/drive.json`.

**Visuals with no proxy at all (GLB):** `landmark_studio_easel` (2.9 m tall), `landmark_catalyst_bridge_deck_near_pier`.

**Visual > 10 cm outside any collider (car clips into it), worst first:**

| Where | Max overshoot | Height | Note |
|---|---:|---|---|
| tree-c canopy, all 12 districts + base (115 cells) | 1.32 m | 1.26–1.40 m | only the trunk collides; canopy hangs into the car's roof height |
| Studio easel | 1.16 m | 1.1–1.2 m | no proxy |
| HQ submission portal ring (`anim_hq_portal`) | 1.15 m | 0.5–1.3 m | ring has no collider; its posts do (and are oversized, below) |
| Champions posts (20) | 1.00 m | 1.0 m | exhibit posts without colliders |
| Memory Lane frames | 0.76 m | 0.9 m | picture frames overhang their wall collider |
| Mascots (arms, face, body) | 0.65 m | 0.2–1.3 m | |
| HQ tower base | 0.58 m | 0.5–0.6 m | |
| R&R award trays (3) | 0.40 m | 0.4 m | glass trays, no collider |
| HQ "0" (`landmark_hq_zero`) | 0.31 m | 0.3–0.8 m | |
| Newsstand, Toolkit signposts, Consulting gear, R&R stars | 0.16–0.24 m | | |
| Boundary berm | 1.10 m | | by design: the invisible wall sits 2 m behind the hedge |

**Collider > 20 cm outside its visual (invisible wall), all inside the arena:** HQ portal side boxes (no visual within 0.96 m of
their faces), Studio swatch fan (one 3 × 6 × 1.4 m box for five swatches, 1.15 m), Catalyst globe
cylinder (0.90 m), L&D book box (0.67 m), Consulting gears (two boxes, 0.62–0.66 m), Innovation dome cylinder
(0.57 m), HQ "0" blocks (0.34 m), Culture bandstand (0.34 m), HQ "1" (0.21 m). A further **236** colliders are 10–20 cm
larger than their visuals, almost all kit tree trunks (collider radius 0.27–0.40 m around a ~0.25 m trunk). The 48
boundary walls are excluded (by design).

**Dynamic props** (proxy vs visual, local frame; boxDiff = worst side gap): fit is good for boxes, cylinders and
balls (bevel inset 2–6 cm). Poor: **flag** (cloth has no collider, 0.88 m), **gear** (0.74 / 0.65 m), **crayon**
(0.82 / 0.93 m: the proxy looks rotated against the visual), **fingerpost** arms (1.3 m arms, post-only collider,
volume ratio 0.13), **globe** (0.20 m). Letters already have compound colliders (2–5 boxes each). No prop starts
inside a static proxy.

**Scripted drive** (low tier, 113 landmark targets × 4 headings × 8 / 15 / 15.5 m/s (top speed with boost), car
started 6–20 m back on a clear spot, 2.5 s of throttle then 3 s of reverse; 17 approaches had no clear start):
- **Contact depth during impacts:** median 6 cm, p90 21 cm, max 37 cm (Rapier contact distance, transient). 706 of
  1305 runs exceed 5 cm at some step, so V3's "penetration > 5 cm" gate needs a definition (sustained over N steps,
  or after the solver settles), or it fails on day one.
- **Stuck** (moved < 1 m in 3 s of reverse; open-ground control: 41 m): **24 runs**. Catalyst bridge ramps
  (-79.5, ±3.5): 10 runs, the car wedges against the ramp end; RFP podium (-11, 109); Tax key 5; Audit ledger 2;
  Consulting ramp-out; Toolkit and R&R `gatepost_l` (3 + 2 runs, no fixed contact at the end, so it sits on something);
  L&D cap.
- **Flipped** (4): Tax key 0, Audit gatepost R, L&D cap, Culture gatepost L, all at 8–15.5 m/s.
- **Arena edge:** 24 bearings × with/without hops at top speed + boost: furthest 136.28 m (wall face 136.5 m): holds.
- **Roads:** no collider within 2.6 m of the Deadline/Outer Loop or spoke centrelines except the four jump ramps (by design).

## 4. Alignment

From the GLBs (support = ground or any object under the centre, ±1 cm; spans such as lintels and arch tops sit on their
posts with a 0.15 m embed and are not counted). Details: `data/glb-audit.json` → `align`, `overlaps`, `rows`.

- **Floating:** `landmark_rfp_gate_lines` 1.10 m, HQ `0` 0.24 m, L&D cap 0.15 m, Toolkit handle 0.60 m (check: may span
  the lid), Catalyst globe 0.04 m, HQ leadership rail 0.05 m; stacked props 1–2.5 cm apart (Audit barblocks, Studio crayons,
  HQ final boxes, Jenga, bricks; they settle on the drop).
  Bulbs and balloons float by design (spring and tether in `dynamicProps.js`).
- **Sunk:** HQ beacon 0.9 m into the tower, portal 0.17 m, Consulting gears 0.33–0.36 m, Innovation dome 7 m (a dome),
  L&D book 0.2 m, Toolkit lid 0.25 m, berm 0.1 m. Most read as intended; none is tagged as intended.
- **Rotation off 15° steps:** 46 base lamps follow the ring tangent (2–7° off); pods off-step in 9 districts (2–8 each,
  district frames face the centre at non-15° angles). V4 needs a "radial / frame-aligned" exemption or new placements.
  No organic tags exist yet.
- **Overlaps (OBB, > 5 cm):** Culture bandstand × light pole 2 (0.66 m: a pole through the roof), Studio swatches
  overlapping each other 0.3–0.6 m, Consulting gears 0.8 m, R&R stadium × trophy 2 m, RFP arch × lines 3 m, berm × the
  four ramps 1.1 m; tower × bands, book × spine and box × lid read as intended.
- **Labels facing the camera ±20°:** 308 of 861 (see §2).
- **Rows:** no uneven straight rows of props or trees (two dot lines at 11 / 8 / 8 m are collectibles).

## 5. Clutter per district (GLB content; showcase exhibits counted only through their labels)

| District | statics | kit instances | props | areas | distinct colours (`mc_*` tints) | in-world labels |
|---|---:|---:|---:|---:|---:|---:|
| hq | 11 | 1 | 16 | 3 | 6 | 22 |
| rfp_gate | 3 | 12 | 18 | 2 | 8 | 0 |
| decade_drive | 30 | 10 | 14 | 10 | 5 | 0 |
| audit | 13 | 10 | 19 | 3 | 7 | 158 |
| tax | 17 | 10 | 20 | 2 | 7 | 68 |
| consulting | 14 | 7 | 16 | 1 | 8 | 30 |
| pace | 9 | 10 | 20 | 2 | 8 | 30 |
| studio | 16 | 10 | 17 | 1 | **13** | 14 |
| catalyst | 16 | 11 | 9 | 1 | 8 | 4 |
| innovation | 14 | 14 | 12 | 4 | 7 | 53 |
| rnr | 11 | 14 | 11 | 3 | 7 | 34 |
| lnd | 13 | 14 | 13 | 3 | 7 | 10 |
| toolkit | 14 | 15 | 32 | 4 | 8 | 74 |
| culture | 18 | 14 | 17 | 4 | 7 | 170 |
| base (between districts) | 5 | 310 | 12 | 0 | 5 | 0 |

Every district is over doc 16 V4's "≤ 4 colours"; Studio has 13. Culture (170), Audit (158) and Toolkit (74) carry
the most unreadable text.

## 6. Ranked defect list per V-phase

Severity: **A** = visible in every frame or blocks the phase's acceptance; **B** = visible at a bookmark or in play;
**C** = polish.

**V1 render stack**
1. A: no warm bounce (ref values in §1).
2. A: floor is cold and world-space (dark green / teal / grey corners), so the ground reads as a grey plane.
3. A: shadows untinted (AO) or dark umber (blobs); the reference tints both with the floor orange `#d04500`.
4. B: bloom 0.85 and vignette 1.05 where the reference has neither; glow position/colour differ (doc 16's "upper
   centre" is wrong, the source puts it lower-left).
5. B: reveal is a scale-in, not the reference's under-floor rise + delayed shadow fade (doc 16 V1.5 needs rewording).
6. C: FXAA shader warnings X3595 + X4000 on low/medium; camera far 1000 vs 80; tilt-shift 1.2 vs 1 and off on touch
   (the reference keeps it on).

**V2 bevels and shapes**
1. A: primitives in every bookmark: cone and stacked-box conifers, box pods with flat slab roofs, cylinder stools,
   box-stack letters (frames `rfp_gate-high`, `rnr_arena-high`, `toolkit-props-high`).
2. B: hard edges on pods, gateposts and plinths at default zoom.
3. A (budget): draw calls are F1's (worst 182, 5 of 13 district views ≥ 150); V0 did not re-measure them.

**V3 colliders**
1. A: stuck spots: Catalyst bridge ramp ends (10 of 24), RFP podium, Tax key 5, Audit ledger 2, Consulting ramp-out,
   Toolkit/R&R gatepost L, L&D cap; 4 flips.
2. A: define the penetration gate (transient contact depth is 6 cm median, 37 cm max on every hard hit).
3. B: invisible walls > 20 cm: HQ portal posts, Studio swatch fan, Catalyst globe, L&D book, Consulting gears, Innovation
   dome, HQ "0"/"1", Culture bandstand.
4. B: no-collider visuals the car clips into: Studio easel, Catalyst near pier, portal ring, Champions posts, R&R trays,
   mascots, Memory Lane frames, tree-c canopies.
5. C: 236 colliders 10–20 cm oversized (tree trunks); props flag, gear, crayon, fingerpost, globe.

**V4 alignment and clutter**
1. A: 408 label instances face away from the camera; 553 are more than 20° off.
2. B: colour count 5–13 per district (target ≤ 4); Studio 13.
3. B: floating RFP gate lines (1.1 m), HQ "0" (0.24 m), L&D cap, Toolkit handle; pole through the Culture bandstand.
4. C: 15° rule needs a radial/frame exemption (lamps, pods) or new placements; no `organic` tagging exists.

**V5 text and signs**
1. A: all 861 in-world texts < 14 px (max 9.1, median 1.8); ENTER on the floor is 4.2–4.5 px.
2. A: no self-hosted font; titles are box stacks; gateways carry no names.
3. B: newsstand date/NEW contrast 1.27–3.61:1.
4. C: anisotropy 4 (target 8).

**V6 entry**
1. A: opening is a black HTML screen, then 3.5 s of floor and falling boxes before the car is in frame
   (`intro-*` frames); no in-world loading/start label.

**V7 mouse**
1. B: no hover or click on 3D objects (not re-measured; doc 08 #34, #38).

## 7. What a person still has to check
- The reference frames in `../_reference/lookdev-V0/` against ours, side by side (not committed, rule 1).
- Whether the floating RFP gate lines, the HQ "0" gap and the Toolkit handle are bugs or intent.
- The stuck spots by hand: Catalyst bridge ramp ends and the Toolkit/R&R left gateposts.
