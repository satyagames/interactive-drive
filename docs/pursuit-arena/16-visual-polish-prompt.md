# 16 — Visual polish pack: reference look, grand entry, clean world (Claude Code prompts)

Goal: make Pursuit Arena look and feel like https://2019.bruno-simon.com/ (its lighting, shadows and post stack), with a
professional opening, soft bevelled models, readable 3D text, proper signboards, accurate colliders, tidy alignment and good
mouse interactions. Clean and calm, not busy.
Written 2026-11-28 at repo HEAD `3d52765` (F0 and F1 of doc 15 done). Reference facts come from doc 08 (folio-2019 read in
full). This pack replaces doc 15 F7's R5 and pulls part of F9 forward; doc 15 stays the overall order.

> **Status, 2026-11-30: complete.** V0–V8 and a follow-up (reset-pad label, floor titles), one local commit each on
> `arena/phase-11`; evidence in `lookdev/V0`–`V8`, the QA board and human checklist in [lookdev/V8](lookdev/V8/README.md).

## 1. What the reference actually does (and where we stand)
| Topic | 2019 reference | Ours today | Gap |
|---|---|---|---|
| Lighting | No real lights. Hand-painted **matcaps** (8 colours) + unlit "pure" colours | 13 generated matcaps, one fallback ambient | Matcap set is flatter; no warm bounce |
| Warm bounce | Matcap shader adds a warm floor colour to down-facing surfaces near the ground (height falloff x facing) | Missing | **Biggest single look gain** |
| Floor | Screen-space background with 4 warm corner colours: always even, no visible plane | World-space gradient | Floor reads as a plane; uneven at map edges |
| Static shadows | Per-object baked contact-shadow textures, **tinted warm**, never grey | Blender AO bakes | Tint check; shadows may read grey |
| Dynamic shadows | Blob per prop, offset along a fixed sun vector by height, alpha ((3 - h)/3)², fades with tilt | Done | Tune colour to match bakes |
| Reveal | Matcap shader reveal 0 → 1 over 3 s, then floor shadows and blobs fade in, staggered | Props drop in; no shader reveal | Missing |
| Post | Render → horizontal + vertical tilt-shift blur (strength 1 - sin(πy), 9-tap) → radial pink glow (#ffcfe0 at (0, 0.25), alpha 0.55, radius 0.7). No bloom. Pixel ratio 2. Tilt-shift off on touch | Bloom + tilt-shift + glow + vignette + SMAA, DPR cap 1.5 | Close; tune to reference values, make bloom emissive-only and subtle, vignette near zero |
| Camera | FOV 40, near 1, far 80, fixed angle, zone angles | Done (R1) | — |
| Intro | Floor label "loading" → "start"; car drops from 12 u; big bevelled **3D letters** fall and settle with physics; controls painted on the floor | HTML start; letters are stacked boxes, hard to read (doc 09) | **Rebuild the opening** |
| Letters | Blender-extruded, thick, heavily rounded bevels, one matcap each, physics bodies | Box stacks | Rebuild |
| Signs | Floor-painted section titles, floor areas with border + pop-up fence + "ENTER" label, project boards (framed image on a tilted stand, fade in on approach) | Canvas-texture labels (system font), R3 fence/labels/board reveal | Readability, consistent kit |
| Mouse | Drag to pan, wheel zoom, hover + click on areas | Pan/zoom done; no hover/click on 3D objects | Missing |

Known constraints from F1: **draw calls fail** (worst 182, limit 150, CLAUDE.md rule 5), Rapier WASM is 73% of the JS,
Lighthouse mobile perf 47. Every phase here must be **net zero or better on draw calls**; V2 and V4 should reduce them.

## 2. Decisions taken in this pack (tell me if you disagree)
1. **2019 look, not 2025.** Matcap + warm bounce + warm baked/blob shadows + floor background + tilt-shift + glow. No real-time
   shadow map. Optional stretch (V1.7): one sun shadow map only for the car and hero landmarks on the high tier, if GPU ≤ +0.5 ms.
2. **WebGL now, port later.** These shader changes are small (bounce, tint, floor, reveal). Write them in one module
   (`src/render/shading/`) with a port list so doc 15 F6 moves them to TSL in one step. No new EffectComposer passes.
3. **Text without new dependencies:** big titles become Blender-extruded bevelled geometry from a self-hosted font file;
   sign and floor text is canvas-rendered at 4x density into one atlas with mipmaps and anisotropy. Until Brand approves a
   typeface, use one open-licence font (SIL OFL, e.g. Inter or Open Sans) bundled in the repo. Deloitte logo stays placeholder.
4. Entry scene is **short and skippable**: ≤ 8 s to control, any key or click skips, reduced motion cuts straight to the end state.

## 3. Model and effort
| Phase | Model | Effort | Why |
|---|---|---|---|
| V0 audit, V8 QA | Sonnet 5.5 | Medium | Measure and record |
| V1 render stack, V6 entry scene | **Fable 5.2** | **High** | Shader + choreography + feel; subtle visual judgement |
| V2 bevels, V5 text and signs | **Fable 5.2** | **High** | Blender scripting across every asset, re-bakes, budgets |
| V3 colliders, V4 alignment, V7 mouse | Opus 5.5 | High | Systematic checks with regression risk |
Budget fallback: Opus 5.5 High for everything. Raise to Max only if a phase skips files or reports done without running checks.
Plan mode first (Shift+Tab), one phase per session, `/clear` between. Blender runs headless through the repo's scripts
(`npm run art:build`); the Blender connector is optional for screenshots.

---

## MASTER PROMPT (paste first, every session)
```
You are the art director, lead technical artist (Blender → web) and senior Three.js engineer on Pursuit Arena (this repo),
the 10th-anniversary drive-around world of the Deloitte USI Pursuits COE. The reference for look and interaction is
https://2019.bruno-simon.com/ (brunosimon/folio-2019, MIT). If ../_reference/folio-2019 is missing, clone it there (outside
this repo) and read the files behind each feature you touch (matcap material + shaders, floor, shadows, passes, areas,
tiles, intro/start, letters). Learn techniques and numbers; never copy code, shaders, models, textures, sounds or fonts.

Read in order: CLAUDE.md, AGENTS.md, docs/memory/{progress,decisions,learnings,privacy-status}.md, newest CHANGELOG entry,
docs/pursuit-arena/07-feel-targets.md, 08-reference-deep-dive.md, 15-finish-line-prompt.md and this file
(16-visual-polish-prompt.md). Treat every doc claim as unverified until you run or read the code.

Art direction: a warm, calm, tidy miniature world. Soft rounded shapes, no visible primitives, generous empty space, one
primary (Deloitte green #86BC25, pending Brand) + one warm accent + warm neutrals. Brightest, most saturated thing = where to
go next. Every object sits on the ground, aligned to the grid, facing the camera's reading direction.

Rules:
1. Evidence first: quote command output; save before/after screenshots at the 3 bookmarks (RFP Gate, HQ plaza, R&R Arena),
   high and low tier, to docs/pursuit-arena/lookdev/<phase>/, plus a side-by-side with the reference where it helps.
2. Driving feel is frozen: `npm run probe:feel` passes after every phase. Physics values in doc 07 do not change.
3. `npm run content:check`, `npm run privacy:scan`, `npm run build`, the nav and audio tests stay green; no console errors.
4. Budgets (CLAUDE.md rule 5): draw calls must not rise in any of the 13 district views (they already fail at 150); triangles
   < 250k; first load < 10 MB; GPU cost of every new effect measured on high and low; low tier stays cheap.
5. All tunables in src/config.js (live in lil-gui under #debug). Content and labels come from content JSON.
6. Every in-world text has an HTML/aria mirror; Lighthouse a11y stays 100; prefers-reduced-motion respected.
7. No new runtime dependency without asking (size + purpose). Fonts and assets are self-hosted, no CDN.
8. Never push, upload or email anything. Commit per phase locally with my configured trailer.
9. Update CHANGELOG, docs/memory/{progress,decisions,learnings,assets}.md and doc 08's parity rows at the end of each phase.
10. End with: what changed, measurements before/after, screenshots, what I must check by hand.
Wait for "go V0".
```

## V0 — Look audit and target board (measure only)
```
1. Capture the reference: drive the live site (or the local clone) and save frames of the intro, a floor sign, an area with
   its fence, a project board, the letters, shadows under props. Note exact values from its source: matcap list, bounce colour
   and falloff, floor corner colours, shadow alpha and colour, tilt-shift strength, glow colour/position/radius, DPR.
2. Capture ours at the same moments and the 3 bookmarks. Put both in lookdev/V0/ as a side-by-side board (one markdown page)
   with a gap list per topic of §1.
3. Text readability report: for every in-world label, its on-screen cap height (CSS px at 1280×720, default zoom) and its
   contrast against what is behind it. Flag anything under 14 px or under 4.5:1.
4. Collider report (read-only): every static mesh without a collision proxy, every proxy whose box differs from its visual
   bounds by > 10 cm, every dynamic prop whose collider is a poor fit (volume ratio < 0.6 or > 1.4), every place the car can
   clip into or get stuck (scripted drive along all road edges and into each landmark at 3 speeds).
5. Alignment report: objects floating or sunk (> 1 cm from ground), rotations not on 15° steps (unless marked organic), labels
   not facing the camera azimuth (38°) ± 20°, overlaps between objects, spacing irregularities in rows.
6. Clutter count per district: objects, distinct colours, distinct materials, labels.
Output: ranked defect list per V-phase. No fixes.
```

## V1 — Reference render stack: lighting, shadows, post
```
Implement in src/render/shading/ (one place, documented port list for TSL in doc 15 F6):
1. Matcaps: re-author the matcap set as warm, softly lit spheres (key light upper-left, warm bounce from below, cool sky rim),
   generated reproducibly by a script (Blender or offline canvas), 256 px, few colours: white, cream, warm grey, green
   (#86BC25 family), gold, orange, brown, dark. Map existing materials onto them; fewer materials, not more.
2. Warm indirect bounce: down-facing surfaces near the ground take a warm floor colour; strength = smoothstep height falloff ×
   facing. Colour, strength and distance in config; matches the floor.
3. Floor: screen-space background with 4 corner colours (warm, even), replacing the visible world-space plane look; keep
   painted decals/roads on top. No visible horizon edge at any zoom.
4. Shadows: every baked AO/contact shadow and every blob shadow multiplies toward one warm umber (config), never neutral grey;
   blob offset along one sun vector shared with the bakes, so all shadows fall the same way.
5. Reveal: world-space reveal progress (radial from the RFP Gate) that colours the world in over ~3 s, then baked shadows and
   blobs fade in with a stagger (used by V6).
6. Post: match the reference: tilt-shift 9-tap separable with 1 - sin(πy) strength, glow #ffcfe0-like pale warm at upper
   centre (alpha, radius from the source). Bloom: emissive-only, threshold ≥ 1, strength ≤ 0.25. Vignette: subtle or off.
   AA: keep SMAA on high; fix the FXAA shader warning F1 found on medium/low. DPR: 2 on high desktop, 1.5 medium, 1 low.
   Tilt-shift off on touch and low tier, 0 in zone views that show boards (exists).
7. Stretch (only with my OK after measuring): one sun shadow map, 2048, casting from car + hero landmarks onto the floor,
   high tier only, shadow tinted like the bakes. Must be ≤ +0.5 ms GPU and +2 draw calls.
Acceptance: side-by-side with the reference reads as the same family; GPU cost ≤ +0.3 ms high (no stretch), cheaper or equal
on low; draw calls unchanged; colour values all in config.
```

## V2 — Smooth and bevelled models (Blender pass)
```
Work in blender/scripts (polish.py already bevels: landmark 0.06, static 0.05, prop 0.03, kit 0.03 m; segments 2/2/1/1).
1. Bevel by size, not by category: width ≈ 2-4% of the object's smallest dimension (clamped 0.02-0.12 m), 2-3 segments on
   landmarks and letters, 1-2 on props; profile 0.5-0.7 (soft). Exclude flat decals and floors.
2. Normals: shade smooth + "smooth by angle" 30°, weighted normals so flat faces stay flat and edges catch the matcap
   highlight. No faceted cylinders/spheres: raise segments where silhouettes show polygons at default zoom.
3. Replace remaining visible primitives (cone trees, sphere bushes, box posts) with simple stylised shapes: rounded trunks,
   clustered blob canopies, chamfered posts. One silhouette rule per district (doc 10's hero silhouette idea).
4. Re-bake AO after bevelling, regenerate LOD twins, keep tri budgets (hero ≤ 50k, prop ≤ 5k, scene < 250k).
5. Merge statics per material per district during export (this is also the draw-call lever: target the 5 failing district
   views from F1: rfp_gate, consulting, pace, studio, lnd).
6. Validate every GLB (Khronos validator) and fill docs/memory/assets.md: name, tris before/after, bevel width, file size, LODs.
Acceptance: no hard CG edge or faceting visible at default zoom on the 3 bookmarks; triangles < 250k at every sweep position;
draw calls in the 5 failing views reduced; file size growth reported (≤ +15% models).
```

## V3 — Collider recheck and fixes
```
Use the V0 report. Then:
1. Every static visual has a collider; proxies match visuals within 5 cm (box/cylinder/sphere/compound; convex hull only for
   odd shapes). After V2 bevels, re-fit proxies to the new bounds.
2. Dynamic props: colliders fit their visuals (letters as compound boxes following the glyph, not one big box), sensible mass
   by size, no prop spawns inside another or inside a static.
3. Car: cannot clip into landmarks, signboards, walls or exhibit stands; cannot get wedged (add bevelled kerbs or invisible
   ramps only where a stuck spot exists); arena edge holds at every speed including boost and hop.
4. Triggers/areas match their floor rings exactly (area ring visual = trigger radius).
5. Add a debug view (#debug → Physics → Show colliders) that draws all colliders as wireframes, and a scripted
   `npm run probe:colliders` (headless): drives the car along road edges and into every landmark at 3 speeds, drops each prop
   type, and fails on penetration > 5 cm, stuck > 2 s, or a prop below the floor.
Acceptance: probe:colliders passes; V0 collider defects closed; probe:feel unchanged.
```

## V4 — Alignment, spacing and a clean world
```
1. Layout rules (write them in docs/blender-conventions.md): 0.5 m grid for statics, 15° rotation steps (organic objects
   exempt and tagged), ground contact ± 1 cm, consistent margins (≥ 2 m clear around gateways and signboards, ≥ 1.5 m between
   exhibits), rows evenly spaced, signs and boards rotated to face the camera's reading direction.
2. A Blender check script (part of `npm run art:validate`) that fails on violations, and fix all of them in the layout scripts.
3. Declutter each district: remove or merge decoration that adds no meaning; max one hero, one sign, one interaction cluster
   in view at a time; limit each district to its palette (≤ 4 colours); keep roads and paths clean of props.
4. Re-run the 101-position draw-call sweep with the F1 method (camera settled); report before/after.
Acceptance: art:validate passes the alignment rules; the clutter count from V0 drops; draw calls not worse, ideally < 150 everywhere.
```

## V5 — Readable 3D text and a signboard kit
```
1. Typeface: one self-hosted open-licence font (record the licence in CREDITS.md); loaded with FontFace before any canvas text
   is drawn; same family in the HTML UI.
2. Big titles (PURSUIT ARENA, "10", district names on gateways, HQ): Blender-extruded 3D text from that font, depth 0.3-0.5 m,
   soft bevels (V2 rules), one matcap each, merged per district; letters that are physics props get compound colliders (V3).
3. Signboard kit (the reference's vocabulary, our content), each a reusable instanced/atlas piece:
   a. Floor title decal per district (large, painted on the ground, faces the camera, fades in with the reveal).
   b. Area pad: floor ring + label ("ENTER" / "TAP" by input type) + pop-up fence (R3) + short subtitle.
   c. Project board: framed image on a tilted stand (≈ 15-20° back), title strip under it, fade-in on approach (R3).
   d. Fingerposts (existing Toolkit signposts): same font, bevelled boards, arrows toward districts.
   e. Floor arrows / path markers at junctions toward the next goal.
   f. Gateway arch name plates (extruded text).
4. Canvas text atlas: rendered at 4x density, mipmaps, anisotropy 8, padding against bleeding, dark-on-light or light-on-dark
   with ≥ 4.5:1 contrast, no text over busy textures. One shared atlas material (polygonOffset kept for decals).
5. Readability rule: at default zoom on 1280×720, sign titles ≥ 18 px cap height, secondary text ≥ 14 px, else shorten the
   text or enlarge the sign; long text never goes in 3D (it lives in the HTML panel). Re-run V0's readability report.
6. Every sign's text exists in content JSON and has an HTML/aria mirror.
Acceptance: readability report all green; signs consistent across districts; draw calls: one batch per sign type, no
increase in any district view.
```

## V6 — Grand entry scene (professional, ≤ 8 s, skippable)
```
Choreograph the opening at the RFP Gate. Storyboard it first in lookdev/V6/storyboard.md (beats, timings, camera, sound), get
my OK, then build:
0.0 s  Loading: the world is hidden in warm floor colour; a floor label at the gate reads "Loading…" with a thin progress
       line (HTML progress mirrors it for screen readers).
Ready  The label becomes "Press Enter / Tap to start" (pulsing gently). Start button in HTML stays focused for keyboard users.
Start  Reveal ring (V1.5) expands from the gate, colouring the world in; soft whoosh.
0.4 s  The golden "10" monument rises/drops into place with a weighty landing (dust puff, low thump).
0.8 s  PURSUIT ARENA extruded letters (V5) fall one by one in a short stagger and settle with physics (no jitter, no letters
       left tilted: settle check, then put to sleep).
1.5 s  Camera: one slow crane from a higher, wider angle down to the gameplay iso angle (ease in-out, ≤ 2.5 s), never
       rotating past the fixed azimuth.
2.5 s  The cart drops in (reference: from 12 u), bounces on its suspension, headlights blink, short horn.
3.0 s  Floor-painted controls fade in beside the car (WASD/arrows, drag to look; touch variant on touch devices);
       subtitle "Celebrating 10 years of the USI Pursuits COE" as an HTML caption.
≤ 8 s  Control is live from ~3 s (input cancels remaining beats instantly). Any key, click or tap skips to the end state.
Rules: plays once per session (returning visitors get a 1.5 s short version); reduced motion: no camera move, no stagger, a
fade to the end state; audio respects mute; nothing blocks input; feel probe unchanged (the car's physics is untouched).
Acceptance: recorded video of full, short and reduced-motion versions; first frame of control ≤ 3.5 s after Start; no draw-call
increase after the intro ends; Lighthouse a11y 100 on the start screen.
```

## V7 — Mouse interactions
```
1. Hover: raycast on pointer move (throttled to animation frames, against a small set of hit proxies, not every mesh) for
   area pads, project boards, signposts, mascots, exhibits. Hover = cursor pointer, soft outline or brighten (shared material
   uniform, no extra pass), a short tick sound, and an HTML tooltip with the title.
2. Click: on an area pad or board opens its panel (same path as driving in and pressing Enter); on a signpost flies the camera
   pan to that district (existing pan/Explore system) with "Back to car" chip; on a mascot plays its wave + greeting bubble.
3. Must not conflict with drag-to-pan: a click is a press + release under 6 px movement and 250 ms; otherwise it is a drag.
   Never trigger through HUD, minimap or panels.
4. Touch equivalents: tap = click, long-press = hover tooltip. Keyboard: Tab cycles visible interactive objects in the HTML
   mirror list; Enter activates.
5. Props: optional mouse nudge (click a light prop to give it a small impulse), off by default, config flag.
6. Extend the nav test with hover/click cases (hit, miss, drag vs click, through-HUD blocked).
Acceptance: every interactive object reacts within 100 ms; nav test passes including new cases; no frame-time cost > 0.2 ms
from raycasting at 1080p.
```

## V8 — QA and records
```
Run the full set: probe:feel, probe:colliders, content:check, privacy:scan, build, nav + audio tests, flicker sweep, 101-position
draw-call sweep, GPU ms per new effect (high/low), Lighthouse (perf, a11y) mobile and desktop, reduced motion, touch at 360 px,
keyboard-only, mouse, gamepad. Rebuild the share packages (npm run package:share) and report sizes.
Update doc 08 parity (rows 23-31, 34-40), QA-checklist, CHANGELOG, docs/memory/*. Produce lookdev/V8/ before/after board (V0 vs
now vs reference) and a human checklist: drive a lap, watch the intro 3 times (full, short, reduced motion), read every sign
from default zoom, hover and click everything with a real mouse and trackpad, try a phone.
```

## Suggested order and timing
V0 → V1 → V2 → V3 → V4 → V5 → V6 → V7 → V8. V2 + V4 should pay back draw calls, so run doc 15 F3 (verify gate) before V1 if you
want the budget table to stop regressions automatically. Things that stay blocked on people: Brand (logo, font, palette),
consent for names and photos on signs, real audio (doc 15 table).
