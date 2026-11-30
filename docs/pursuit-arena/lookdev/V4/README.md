# V4: Alignment, spacing and a clean world

Doc 16 V4, branch `arena/phase-11`, base `7113a8c` (V3). Owner's choices for this phase: colour **families** (a district's
colour and its lighter steps count as one; Studio's swatches and pencil exempt), **conservative** declutter, pods
**re-spaced with smaller areas**, and a shorter camera far plane. Harness as in V1–V3 (`scripts/`, copies plus
`sweep.mjs` and `farplane.mjs`); raw data in `data/`.

## 1. What changed

| Area | Change | Where |
|---|---|---|
| **Rules** | Written down: 0.5 m grid in the district frame, 15° yaw, ground contact ±1 cm, overlaps ≤ 5 cm, areas overlap nothing, 2 m clear at gateways, 1.5 m between exhibit clusters, even rows, ≤ 4 colour families; exemptions are tagged with a reason | `docs/blender-conventions.md` "Layout rules" |
| **Check** | `art:validate` enforces them on every district file, in the district's own frame (`layout_context()`), grouping assemblies by name. Before the fixes: about 520 findings; after: **0** | `blender/scripts/layout_check.py`, `validate.py`, `_common.py` (`tag`, `layout_context`, `Frame` snap) |
| Frames | Pillar frames were 0.01° off (the seed rounds 90.933 to 90.9); the frame yaw snaps to the 15° step | `Frame.facing_centre` |
| **Pods** | Pillars: 0.7R ring at ±30°/±60°; territories: 0.6R at ±30°/±75°; the 60/75° side away from the playground. Areas 3.2 m square, 3 m in from the pod (were 4.4 m and overlapping). HQ pods 1.5 m clear of the tower (±10.5) | `pods()`, `build_hq` |
| Grid | Gateposts ±4.5 (lintel 10 m, resting on the caps); landmark origin and every `at()` offset on 0.5 m; bridge ramps whole metres; gantry; Decade posts ±5.5 (tops resting on them) | `gen_district.py` |
| Contact | L&D cap on the pavilion; Toolkit handle on the box, lid hinged on its edge; HQ rail on the balcony; HQ beacon on a shorter mast; Consulting gears on the floor; Tax coins on the floor; Catalyst globe held by its band, which stands on the floor | `gen_district.py` |
| Spacing | Culture light poles 9 m out (clear of the roof and a car's length from the base); second Consulting gear 0.5 m back (its faces were coplanar with the first and z-fought, nav test D) | `gen_district.py` |
| Lamps | 12 per ring on 30° steps between the spokes, yaw on the step (was 18 + 28 at 20°/12.9°, 2–7° off) | `gen_base.py` |
| Palette | Every district ≤ 4 families (table below). HQ planters into HQ's family; Toolkit's lid grey and handle in its family | `ACCENT`, `gen_district.py` |
| Declutter | RFP gate "printed lines" removed (56 boxes, decoration only). Object merges skipped: the runtime already merges statics per material (`world.js mergeStatics`) and the multi-part pieces use different materials, so merging would save no draws | |
| Stuck spots found by the probe after the moves | Culture bandstand base is a **sloped plinth** (7.2 → 5 m, ~20°; a boosting car caught high-centred on the 0.8 m lip); R&R giant trophy base 1.6 → 1.1 m (a car wedged between it and the stadium wall); R&R "spot" tray 1 m further out; Toolkit reset pad moved beside the wall (a pod and its area now stand where it was, and an active area takes Enter) | `gen_district.py`, `src/config.js` |
| **Camera far plane** | 1000 → **240 m** (the fog's end). The reference's ~128 m visibly clipped districts along the top of the frame when zoomed out (`farplane/`: 3 % of the RFP Gate overview changed vs 0.3 % frame noise); at 240 m every view matches 1000 m within noise. Sky dome radius 400 → 100 so it is never clipped | `src/config.js isoCamera.far`, `isoFollowCamera.js`, `sky.js` |

## 2. Numbers

| | V3 (`7113a8c`) | V4 |
|---|---|---|
| `art:validate` layout findings | not checked (≈ 520 when first run) | **0** |
| V0 GLB audit (`glb-audit.mjs`): alignment / overlaps / uneven rows | 174 / 26 / 7 | 63 / 22 / 7 † |
| Colour families per district (max) | 5–10 (HQ, Studio, Toolkit over 4) | **≤ 4 everywhere** |
| Statics / props (all districts) | 206 / 248 | 205 / 248 (lamps 46 → 24) |
| Sweep, 101 positions (F1 method, scene only) | worst 114, median 76, p90 100, 0 ≥ 150 | worst 114, median 76, p90 100, **0 ≥ 150** |
| 14 views, worst (high / medium / low) | 138 / 136 / 121 | 138 / 136 / 121 |
| Triangles, worst view (high) | 125.3k | **116.6k** |
| probe:colliders | passes | passes |
| Nav / audio | 68/68, 22/22 | **68/68**, 22/22 |
| probe:feel, content:check, privacy:scan, test:privacy, test:serve, build, console | OK | OK |

† The V0 audit's own rules are cruder than the V4 check (no span support, no tags, every non-15° yaw including the
camera-facing HQ "10", ring-placed lamps and pods): what it still lists is tagged and justified in the V4 check.

**Per-view draw calls** move by ±1 between runs (the `vfx:glow` transient). Per-object attribution
(`data/attrib-v4-high.json` against `../V3/data/attrib-v3-high.json`): the RFP gate's dark material is gone (−1 in two
views); the L&D view swaps one R&R trophy batch for HQ's green batch (HQ's pods moved out); nothing else changes.
The V3 R&R +1 (Audit's trees at 122 m) stays: 122 m is inside the 240 m far plane, which can't be shorter without
visible clipping.

**Palette after V4** (families: the district's own, white, grey, an accent; untinted matcaps by name):

| District | Families |
|---|---|
| audit | family, white, cone orange |
| tax | family, white, gold |
| consulting | family, white, stone, bulb cream |
| pace | family, white, dark, tyre black |
| studio | family, white (swatches and pencil exempt) |
| catalyst | family, white, stone, globe blue |
| innovation | family, white, glass, cone orange |
| rnr | family, white, gold, bowling green |
| lnd | family, white, dark, jenga wood |
| toolkit | family, white, grey, red-tape |
| culture | family, white, dark, gold |
| hq | family, white, grey, glass |
| rfp_gate, decade_drive | white, gold, cone orange |

## 3. Frames
- `before/`, `after/`: the 3 bookmarks on high and low. Look for the HQ pods further from the tower, the RFP gate legs
  without strips, the spaced pods and smaller area plates.
- `districts/`: every territory and pillar from its centre, after only (no before set was taken).
- `farplane/`: the RFP Gate overview at far 1000 / 130 / 240.

## 4. Open
- **Labels:** single-faced boards already face the reading direction within ±20° (the wins board 13° off). People walls
  and Memory Lane face their plaza by design (radial) and Champions plates spin. These are V5's signboard kit.
- **Runtime exhibits aren't in the layout check** (trays, stars, reset pads, walls live in `src/config.js`). Two
  conflicts were found by the probe and fixed by hand; a runtime layout pass belongs with V5.
- The R&R +1 draw call (above).

## 5. For you to check by hand
1. Drive into a 4-station pillar (Toolkit, Culture, Innovation): are the smaller 3.2 m area plates easy to hit?
2. Culture's bandstand is now on a sloped plinth you can drive up. Does it read well, and is driving onto the stage OK?
3. R&R: the giant trophy's base is slimmer. Toolkit: the wall's reset pad is now beside the wall's inner end.
4. Zoom right out (wheel, then O): nothing should cut off at the top of the frame.
5. Base lamps: 12 per ring now. Enough light-posts along the loops?
