# V8: QA and records

Doc 16 V8, branch `arena/phase-11`. The app was measured at `afc4f45` (V7); V8 changes no app code. The one code change is a dev-only test fix (§3).

Plan approved by the owner on 2026-11-30:
- a one-off `npx lighthouse` (perf and a11y, mobile and desktop, plus the menu screens);
- the reference comparisons kept outside the repo.

Files:
- `scripts/`: V7's harness plus `badges.mjs`, `gpu.mjs`, `modes.mjs`, `composites.py` and `lighthouse-flow.mjs`.
- `data/`: raw output of every command.
- `frames/`: page frames (JPEG).

## 1. The full set

| Check | Result | Data |
|---|---|---|
| probe:feel | all feel targets within tolerance; nose-first and steer-left pass | `probe-feel.log` |
| probe:colliders | passes | `probe-colliders.log` |
| content:check, privacy:scan, test:privacy, test:serve, build | all OK:<br>• 43 nodes;<br>• 70 approved, 0 other;<br>• 56/56 on each server, identical;<br>• JS 3,980 kB | `gate-*.log` |
| Nav test (incl. the D flicker sweep and V7's G) | **86/86**; 0 of 16 views flicker | `tests-v8.json` |
| Audio test | **23/23** | `tests-v8.json` |
| Badge test | **22/22** after a test fix (§3); 11 stamps, rank Pursuit Legend | `badges-v8.json` |
| Console | clean on high, medium and low | `tests-v8.json` |
| Draw calls, 101-position sweep (high) | worst **114**, median 76, p90 99, **0 at 150 or over**; identical to V7 | `sweep-v8.json` |
| Draw calls, 14 views × 3 tiers (post included) | worst 137 high, 134 medium, 120 low. ±1 against V7 in both directions: the `vfx:glow` transient. No app code changed | `measure-v8.json` |
| Triangles in view | worst 146k (limit 250k) | `sweep-v8.json` |
| GPU per frame | 0.5–1.0 ms at 1600 × 900 (RTX 4080 SUPER), high and low. Per-effect differences (bloom, tilt-shift, glow, AA) are within this GPU's noise (±0.3 ms, interleaved on/off pairs). V1's careful A/B found the reference stack cost-neutral | `gpu-v8.json` |
| First load (production, decoded) | **9.66 MB** (limit 10 MB) | `firstload-v8.txt` |
| Lighthouse, start screen | a11y **100** mobile and desktop; perf **82** desktop, **35** mobile (FCP 8.3 s, LCP 12.4 s, TBT 1.0 s) | `lighthouse-{mobile,desktop}.json` |
| Lighthouse a11y, menu screens (user flow) | **100 on all 11 steps at 1280 px and 360 px**:<br>• start and playing;<br>• the menu with controls, graphics, reset and credits;<br>• Passport and Sound;<br>• Things in view, and a panel opened from it | `lighthouse-menus.json` |
| Reduced motion | the opening is the fade (live 0.61 s); no crane; a camera kick and a shake move nothing; drives; console clean | `modes-v8.json`, `frames/mode-reduced.jpg` |
| Touch at 360 px | touch pad shown; no sideways scroll; tap Start; the joystick drives (15.6 m/s); a tap on a pad opens its bottom sheet; Menu opens | `modes-v8.json`, `frames/mode-touch-*.jpg` |
| Keyboard only | every step passes:<br>• Enter starts, with focus on the game;<br>• Enter opens a pad and Esc closes it;<br>• Tab → Things in view (6 buttons), Enter acts;<br>• P and Esc, M, Esc for the menu;<br>• focus returns to the game | `modes-v8.json`, `frames/mode-keyboard-*.jpg` |
| Mouse | every V7 target kind hovers with its tooltip on high and low; **+0 draw calls** in the same frame | `pointer-frames.json`, `frames/hover-*.jpg` |
| Gamepad (software stand-in, standard mapping) | RT drives (15.6 m/s), stick steers, X boosts, B brakes (15.1 → 0.2 m/s), Y switches camera, D-pad up opens Passport, Menu opens the menu. A physical pad is still owed | `modes-v8.json` |

## 2. Board: V0 (2026-11-28) → V8 (2026-11-30)

The frames are the same bookmark, tier and moment: `../V0/ours/<name>.jpg` against `frames/<name>.jpg`.

| Topic (doc 16 §1) | V0 | V8 | Frames |
|---|---|---|---|
| Lighting and warm bounce | no bounce; cold, grey-white ground | warm bounce, re-tuned matcaps (V1) | `rfp_gate-high`, `hq_plaza-high`, `rnr_arena-high` |
| Floor | world-space, cold and uneven by quadrant | screen-space warm corners, no horizon (V1) | same |
| Shadows | AO untinted (grey), blobs dark umber | one warm multiplier for both, one sun (V1) | same |
| Post | bloom 0.85, vignette 1.05, glow wrong place; FXAA warnings | the reference stack (tilt-shift, glow (0, 0.25), bloom 0.25, no vignette); no warnings | same, and `*-low` |
| Models | hard CG edges, cone trees | bevel by size, blob trees, smooth by angle (V2) | `toolkit-props-high`, `studio-high` |
| Colliders | 24 stuck runs; visuals 1.15 m outside colliders | every visual within 5 cm; probe:colliders passes (V3) | — |
| Layout | ~520 layout findings | 0 (`art:validate` layout rules, V4) | `hq_plaza-high` |
| Draw calls, worst of 101 | 175 (27 positions ≥ 150) | **114** (0 ≥ 150) | — |
| In-world text | 861 instances, all under 14 px (system font) | 73 read, 0 fail the 18 / 14 px rule; Inter; extruded titles (V5) | `letters-high`, `memory-lane-high`, `studio-high` |
| Letters | box stacks | extruded, bevelled glyphs; hull colliders (V5) | `letters-high` |
| Opening | black HTML card; camera dolly | floor label, ring, the "10", letters in order, crane, cart drop; live at 3.08 s (V6) | `intro-*-high` |
| Mouse | pan and zoom only | hover and click on 145 targets; keyboard twin (V7) | `hover-*` |

**The 2019 reference, side by side (local only).** CLAUDE.md rule 1 keeps the reference's frames out of the repo (V0 README). `scripts/composites.py` writes reference | V0 | V8 three-ups to `../_reference/lookdev-V8/`, beside the clone and V0's reference frames. The eight boards are intro-loading, intro-start, intro-letters, intro-control, intro-settled, floor-controls, signs and driving. Open them locally.

What they show:
- **Same family:** the scale, camera angle, soft rounded shapes, warm floor and in-world opening.
- **Palette:** the reference is saturated orange. Ours is warm cream with Deloitte green, a deliberate brand choice (doc 16 §2).
- **Text:** the reference paints far more text on the floor than we do (our long text lives in the panels, V5).

## 3. Found and fixed in V8

- **Badge test, 21/22 → 22/22.**
  - **What failed:** "gen_ai_insider" (open three newsstand issues) did not unlock.
  - **Cause:** since V3 a hotspot's reach is its drawn square. The test parked 3.5 m out at each cover's angle; on the third, diagonal cover that is just outside the kiosk's 5 m square, so nothing opened.
  - **Fix:** the test now comes in until the hotspot is live (`src/debug/gameTest.js`), as a player driving round does.
  - **Scope:** the game is unchanged, and it is a dev-only check. It last ran before V3, so the share zips at `afc4f45` carry the old copy, reached only through `#debug`.
- **Harness lessons (in learnings):**
  - CDP `rawKeyDown` sends no character, so Enter never presses a focused button; send `keyDown` with `"\r"`.
  - The car leaves the spawn towards the gate letters and hits them after ~1.2 s, so take the top speed during a hold, not the speed after it.
  - GPU per-effect costs under 1 ms need interleaved pairs, and even then this GPU's noise is ±0.3 ms.

## 4. Found, not fixed (open items in QA-checklist.md)

1. **Lighthouse mobile performance 35** (doc 15 F1: 47).
   - **Cause:** every start-screen word is filled in by the 4 MB JS bundle (copy comes from `content/ui.json`), so nothing paints until it arrives under slow 4G.
   - **Options:** write the start-screen copy into `index.html` at build time; split Rapier's WASM out of the first chunk.
   - **Owner:** Dev.
2. ~~**Toolkit reset pad.**~~ **Fixed after V8** (owner: "Yes, fix them"). The ENTER label and the RESET plate stood on the same line to the camera. Now the plate fades out while the pad's ENTER / TAP label shows, and comes back once you leave (`world/areaMarkers.js`; nav F6 updated to assert it).
3. ~~**Toolkit floor title.**~~ **Fixed after V8.** `blender/scripts/gen_district.py` now builds each district's floor title last. It casts rays from its plate towards the camera against the real geometry, and moves the title on a 1.5 m grid (never towards the gate) when more than 15 % is hidden (`fix/title-placement.log`).

   The measurement found PACE worse than Toolkit:

   | District | Hidden before | Hidden after |
   |---|---|---|
   | PACE | 75 % | 7 % |
   | Tax | 44 % | 23 % |
   | Toolkit | 28 % | 4 % |
   | R&R | 20 % | 3 % |
   | Consulting | 19 % | 3 % |

   Innovation (23 %) and Culture (17 %) have no better spot nearby and stay.

   **After both fixes** (`fix/`):
   - `art:validate` passes;
   - probe:colliders passes;
   - nav 86/86, with F6 on both pads; audio 23/23;
   - console clean on every tier;
   - sweep identical (worst 114, median 76, p90 99);
   - 14 views × 3 tiers: per-object attribution shows no change except the `vfx:glow` transient;
   - GLBs 3,001,004 B (−56).

   Frames: `fix/pace-high.jpg`, `fix/toolkit-props-high.jpg`, `fix/tax-high.jpg`.

## 5. Share packages (local only, git-ignored; nothing uploaded or sent)

Both were built from `afc4f45` and passed every gate, including 30/30 smoke checks from an unzipped copy with off-machine requests blocked.

| Package | Zip | Unzipped | SHA-256 |
|---|---|---|---|
| `pursuit-arena-share-20261130-afc4f45.zip` | **17.1 MB** (17,913,634 B) | 22.6 MB, 128 files | `6326f49d28c0aa0dc8f0be7c6c60a1eaed8c52d12625b9e376ff6354397a04df` |
| `pursuit-arena-share-lite-20261130-afc4f45.zip` | **7.4 MB** (7,722,254 B), aim < 8 MB met | 12.4 MB, 109 files | `794c8ef4122f369371b771478ceb1822dfe2e07fa157210a1f12222e03b93794` |

The 2026-11-28 packages were 16.6 MB and 6.9 MB. The difference is V1–V7: models with colliders, the font, and the code.

## 6. Human checklist

Doc 16 V8, plus the open hand checks from V5 to V7. Use a real laptop, mouse, trackpad and phone.

1. **Drive a lap** of the Deadline Loop and the Outer Loop, through three districts. Watch for:
   - stutter, streaks or jumps;
   - a prop that floats or sinks;
   - a place where the car sticks.
2. **Watch the intro three times.**
   - **Full:** clear site data first. Does the crane feel calm, does the "10" land with weight, and does the cart blink and honk at about 3 s?
   - **Short:** reload. It takes 1.5 s, with the title already standing.
   - **Reduced motion:** turn it on in the OS. It is a plain fade.
   - Check the whoosh, thump and horn levels with music on and off.
3. **Read every sign from default zoom.** Floor titles, gateway plates, floor arrows and exhibit titles should read without zooming. Note the Toolkit title (§4.3).
4. **Hover and click everything with a real mouse, then a trackpad.**
   - Targets: pads, Memory Lane frames, newsstand covers, signpost arms, team walls, reset pads, floor arrows, mascots.
   - Is the brighten visible enough? Is the tick quiet enough? Does 6 px / 250 ms separate a click from a short drag?
   - Tab → Things in view, then Enter and Esc.
5. **Try a phone.**
   - "Tap to start", the joystick drawing and "Drag to look";
   - tap an exhibit, and long-press for its tooltip;
   - panels open as bottom sheets.
6. **Listen for 5 minutes with headphones.** Engine, screech, impacts and the hover tick: nothing should clip or drone.
7. **Windows Explorer.** Use *Extract All* on the full zip, double-click `Start Pursuit Arena.bat`. Does the browser open by itself, and what does SmartScreen say?
8. **If you have them:**
   - a physical gamepad (drive, menu);
   - Firefox and Safari (a lap each);
   - the 2020 integrated-GPU laptop: fps on High, Medium and Low.
