# 08 — Reference deep dive: every small feature of the 2019 site (plus what the 2025 site adds)

Source: `brunosimon/folio-2019` (MIT, three 0.164, cannon 0.6, Howler, GSAP) and `brunosimon/folio-2025`
(MIT, three 0.183 WebGPU + TSL, Rapier 0.17), both read in full on 2026-10-28.
This doc describes **techniques and tuning numbers**, not code. Never copy code or assets from either repo (CLAUDE.md rule 1).
"Ours" shows the status in this repo, re-audited in R0 (2026-11-13, commit `56875d8`, doc 11): ✅ done, 🟡 partial, ❌ missing.
**Verified 2026-11-30 (doc 15 F2, at `897258b`):** §A has 40 done, 3 partial, 2 missing, 1 n/a. Partial: #2 contact materials, #10 car-hit sound, #17 lens (far plane). Missing: #15 shooting ball (optional), #35 paving tiles (doc 15 F5). Row 13 was stale and is corrected. Each row cites the file that implements it.
R0 tally for §A: 22 done, 17 partial, 5 missing, 1 n/a. After R1 (#19, #22, #28): 25 done, 14 partial, 5 missing, 1 n/a. After R2 (#43, #44, and the tyre screech): see the rows; the audio checks are **Debug → Run audio test** (`src/debug/audioTest.js`). Measured evidence comes from `npm run probe:feel` and **Debug → Run nav test** (`src/debug/navTest.js`).

## A. 2019: the micro-feature catalogue

### A1. Vehicle and physics (Z-up, reference units)
| # | Feature | Detail | Ours |
|---|---|---|---|
| 1 | World | gravity −13; sleep allowed; default contact friction 0, restitution 0.2 | ✅ `vehicle/arcadePhysics.js` (`arcadeGravity`), `core/physics.js` |
| 2 | Contact materials | floor↔prop friction 0.05 / rest 0.3; prop↔prop 0.5 / 0.3; floor↔wheel 0.3 / 0 (props *slide* on the floor and *grip* each other, which is why piles collapse so satisfyingly) | 🟡 one friction/restitution per collider from the Blender data (`world/dynamicProps.js:125`), chassis friction 0 (`config.js` `rebuild.arcade.chassis`); no per-pair table. V3: every collider fits its visual within 5 cm (`art:validate` fit gate, `npm run probe:colliders`); prop masses audited and kept, friction/restitution still per collider |
| 3 | Chassis | box 1.02 × 1.16 × 2.03, shape offset +0.41 up, **mass 40**; never sleeps; spawns 12 u high, asleep, and **drops in when you press Start** | ✅ `config.js` `rebuild.arcade.chassis`; drop on Start, from 12 u at 1.3 s into the V6 opening (`world/opening.js`) |
| 4 | Wheels | r 0.25, stiffness 50, rest 0.1, travel 0.3, relax 1.8, compress 1.5, slip 10, roll 0.01; **rear-wheel drive** | ✅ doc 07 (`probe:feel` V11–V16) |
| 5 | Throttle | gated by a speed cap (≈ 9.7 u/s, boost ≈ 19.4 u/s); reverse uses the same gate | ✅ with a deliberate change: the gate tapers over the top 4% (`arcade.capSoftness`, `vehicle/arcadePhysics.js`) |
| 6 | Coast drag | with no throttle input, an impulse opposite to travel of 0.1·|v| per step, which gives the long silky roll-out | ✅ `probe:feel` V8 |
| 7 | Steering | rate-limited (≈ 3 frames to full lock), max π·0.17, self-centres at the same rate | ✅ `vehicle/arcadePhysics.js` (`steerRate`, `maxSteer`) |
| 8 | Touch steering | the joystick gives a **world direction**, and the car steers toward that heading (not left/right) | ✅ `input/index.js` `joystickSteer` (screen direction → heading on the ground) |
| 9 | Hop / flip | impulse up, applied 0.1 u off-centre so it also rights the car; auto-flip after 1 s past 60° tilt, 1 s cooldown | ✅ `probe:feel` V14; flip settings in `config.js` `arcade.flip*` |
| 10 | Car-hit sound | only on impact with **static** bodies, scaled by normal impact velocity | 🟡 `world/impacts.js`: the car against anything without a prop plays `metal`, scaled by Δv (not normal velocity); no static-only rule |

### A2. Car presentation
| # | Feature | Detail | Ours |
|---|---|---|---|
| 11 | Antenna | spring driven by the car's **local acceleration** (lags on launch, whips on braking) | ✅ `vehicle/arcadeVehicle.js` (antenna spring) |
| 12 | Back lights | separate brake and reverse meshes toggled by input | ✅ `vehicle/arcadeVehicle.js` `sync` (brake and reverse lamps) |
| 13 | Screech | plays when local forward acceleration spikes, with a 5 s cooldown so it stays special | ✅ R2: a one-shot on a forward-acceleration spike or a handbrake slide, with a cooldown (`audio/carSoundModel.js` screech, `settings.audio.screech`); audio test S1–S7 pass (V8, 23/23). The continuous skid layer from side slip stays (`audio/engine.js`) |
| 14 | Horn ("klaxon") | sound plus hop | ✅ `main.js` (`horn`), `audio/sounds.js` |
| 15 | Shooting ball | debug toy: fire a ball from the car | ❌ (optional) |
| 16 | Alternate body | config swap to a second vehicle model | ✅ skins (`vehicle/arcadeVehicle.js` `setTint`) |

### A3. Camera
| # | Feature | Detail | Ours |
|---|---|---|---|
| 17 | Lens | FOV 40, near 1, **far 80** (a short far plane keeps depth precision high) | 🟡 FOV 40 ✅; near 1 ✅ (`isoCamera.near`); V4: far 1000 → **240 m** (`isoCamera.far`, the fog's end). The reference's 80 u (128 m) visibly clipped districts at the top of the frame when zoomed out, so it isn't matched (`lookdev/V4/farplane/`) |
| 18 | Angle | fixed direction vector, never rotates with the car | ✅ `camera/isoFollowCamera.js` |
| 19 | **Zone angles** | entering the projects zone tweens the camera to a steeper, more top-down angle over 2 s (power1.inOut), so boards on the floor read better; leaving restores it | ✅ R1: pitch eases in and out and the tilt-shift blur eases to 0 with it in the board zones (Decade Drive, Memory Lane, the newsstand): navTest C, 11 rows. The dead `zoom` field is gone (zoom stays the visitor's) |
| 20 | Follow | exponential easing 0.15 per frame; follows x/y only (not jumps) | ✅ exact integration for a moving target (`camera/isoFollowCamera.js`; navTest A2 0.0003) |
| 21 | Zoom | wheel/pinch over a range, eased 0.1 | ✅ wheel and pinch, `isoCamera.maxZoom` 1.8. V5: sign sizes are set for the default zoom (`settings.signs`), so zooming in only makes text larger |
| 22 | **Pan** | drag on the floor (raycast) to look around; any drive key snaps back | ✅ R1 (navTest B1–B9, E1–E11): drag, pinch (two fingers on the floor only), `F`, double-click, the Back to car chip, minimap click, `Alt` + arrows and Overview (`O`); the return is a timed glide (82 m in 1.11 s); never starts on the HUD, minimap or joystick. Gamepad pan is R6 |
| 22b | **Hover and click** | areas react to the mouse; a click on one acts on it | ✅ V7 (2026-11-30): station pads, exhibit boards / frames / covers / signpost arms / team walls / reset pads, the floor arrows and the mascots hover (pointer cursor, a shared-uniform brighten under the bloom threshold, a tick, an HTML tooltip) and click (the Enter path; a floor arrow pans the view there, a mascot waves and speaks). Analytic boxes, at most one pick a frame, a fixed-collider ray against hovering through buildings; 0.04 ms mean per frame at 1080p with 145 targets; no draw call added. Click = < 6 px and < 250 ms; touch tap = click, long press = tooltip; Tab → "Things in view". navTest G1–G16 |

### A4. Rendering and look (the "secret sauce")
| # | Feature | Detail | Ours |
|---|---|---|---|
| 23 | Floor | not a lit plane: a **screen-space background** with 4 corner colours (warm oranges), so the ground colour is always perfectly even | ✅ V1 (2026-11-29): screen-space four corners, warm sand TL `#d8b98e` TR `#e2c49a` BR `#f4e6cb` BL `#e6cca3` (`settings.floor`), shared by the ground and the sky dome, so no horizon at any zoom (`render/floorGradient.js`, `render/sky.js`). Was:  (deliberate, `render/floorGradient.js`). V0 (2026-11-28): reference corners are TL `#f5883c` TR `#ff9043` BR `#fccf92` BL `#f5aa58` (`World/Floor.js`); ours are cold (NW `#0b3d2e`, NE `#0d5b5f`, SE `#e9e2d0`, SW `#dadfe3`). V8 (2026-11-30, `afc4f45`): re-checked at the 3 bookmarks on high and low (`lookdev/V8/frames`): no horizon or plane edge |
| 24 | Matcaps | 8 hand-made matcaps (white, orange, green, brown, grey, beige, red, black) plus "pure" unlit colours. **V0 correction:** the source has 13 shades (adds emeraldGreen, purple, blue, yellow, metal) and 3 pures (`World/Materials.js`) | ✅ V1: 13 generated, re-tuned into families with one shared warm-bounce / cool-sky rig (`tools/generate-matcaps.mjs`, `docs/memory/assets.md`). V2: per-district tints moved from material names into vertex colours. They no longer cost materials, but are still many colours (V4 owns the count). Was: 13 generated (`render/materials.js`); V0: districts use 5–13 `ivory` tints each (Studio 13). V8: unchanged since V4 (≤ 4 colour families per district, `art:validate`) |
| 25 | **Indirect bounce** | the matcap shader mixes in a warm floor-bounce colour on down-facing surfaces near the ground (strength by height falloff × facing angle). This is what makes objects feel *sat in* a warm world. V0: colour `#d04500`, distance amplitude 1.75, strength 0.5, power 2; angle strength 1.5, offset 0.6, power 1 (`shaders/matcap/fragment.glsl`) | ✅ V1: `render/shading/chunks.js` BOUNCE, source numbers × 1.6 m (distance 2.8 m, power 2, strength 0.5, angle 1.5 / 0.6), colour `#c88a4e` from our floor family (`settings.shading.bounce`). V8: present in every board frame; the post and shading stack measures 0.5–1.0 ms a frame on this GPU (`lookdev/V8/data/gpu-v8.json`) |
| 26 | Baked floor shadows | per-object contact-shadow textures under static objects, tinted the **same warm colour** (never grey) | ✅ V1: one warm multiplier `#9c6a45` (`settings.shading.shadowColor`) for AO bakes, prop blobs and the car blob (multiply blend), one sun for both blob kinds, all fading in after the reveal. Was: AO bakes; blob and car-shadow tints are warm umber `0x2b1d14` (`config.js` `blobShadows.tint`, `shadow.tint`); the baked AO multiply is untinted. V0: the reference's floor-shadow and blob colour is the saturated `#d04500`, not an umber (`World/Materials.js`, `World/Shadows.js`). V8: unchanged; AO bakes 2.19 MB |
| 27 | Dynamic blob shadows | per prop; offset along a fixed sun vector by height; alpha = ((maxD − h)/maxD)² with maxD 3; extra fade by orientation | ✅ `render/blobShadows.js`. V8: unchanged |
| 28 | **Tilt-shift** | separable 9-tap blur whose strength is 1 − sin(π·y): sharp centre band, soft top and bottom, which makes the world feel miniature. Off on touch; fades to 0 in the projects zone. **V0 correction:** not off on touch, `touchstart` sets both blur strengths to 1 (`Application.js`) | ✅ `render/post.js` (own shader); V1: strength 1 and on for touch as in the source, off on the low tier; R1: scaled by the camera zone (`isoCamera.zones[].tiltShift`, `post.setTiltShiftScale`), both passes skipped at 0. V8: on at desktop and on the 360 px touch frames; its own cost is within this GPU's noise (±0.3 ms) |
| 29 | **Radial glow** | a full-screen pass mixing a pale pink toward the upper-centre of the frame (alpha 0.55, radius 0.7), like a soft sky haze. **V0 correction:** the centre is UV (0, 0.25), the left edge a quarter up, colour `#ffcfe0` | ✅ V1: the source's (0, 0.25), r 0.7, a 0.55, mixed in display gamma like the source, colour `#ffe6da` (`post.glow`). Before V1: V0: ours `#fff0d9` at (0, 0.85), radius 0.85, alpha 0.35. V8: unchanged; cost within noise |
| 30 | Pixel ratio | forced to 2 (desktop crispness over speed) | ✅ V1: high 2, medium 1.5, low 1 (`qualityTiers`); +0.27 ms on this GPU on a 2× display, owner to check on the 2020 iGPU. Was: cap 1.5. V8: measured DPR 2 on high, 1 on low (`measure-v8.json`); the 2020-laptop frame rate is still **QA-laptop** |
| 31 | **Reveal** | the matcap shader has a reveal progress (0 → 1 over 3 s); floor shadows and blob alpha fade in afterwards with staggered delays. **V0 correction:** the reveal moves vertices, it does not colour: geometry rises from up to 3.2 u under the floor in a radial wave (distance / 30), fragments below the floor are discarded; floor shadows 0 → 1 over 3 s after 0.5 s, blobs to alpha 0.5 (`shaders/matcap/vertex.glsl`, `World/index.js`) | ✅ V1: shader reveal from the RFP Gate on Start (`render/shading/`, `settings.shading.reveal`): rise 5.1 m out of the floor over 3 s, discard below it, then shadows fade in (0.5 s, 3 s); instant under reduced motion. District scale-in on approach (`world/reveal.js`) kept; labels and VFX not part of it yet (V6). V8: the opening's ring and the reduced-motion fade both checked (`modes.mjs reduced`: live at 0.61 s, no crane, no shake) |
| 32 | Static merge | all static meshes merged per material at load | ✅ `world/world.js` `mergeStatics`. V2 (2026-11-29): tints are vertex colours (`export_arena.py`), so a district needs one material per matcap, and `dyn_` prop batches frustum-cull (`world/dynamicProps.js`). The worst of the 14 views fell from 207 to 138 draw calls, all under 150 (`lookdev/V2`) |

### A5. World authoring and interaction
| # | Feature | Detail | Ours |
|---|---|---|---|
| 33 | Name-driven parsing | the prefix of a mesh name picks its material (`shade…`, `pure…`, `floor…`); collision shapes come from children | ✅ (our prefixes, `world/world.js`) |
| 34 | Area | a floor border with progress, plus a **vertical gradient "fence"** that pops up (0 → 0.5 u with back.out(2)) when you interact, plus "ENTER" key labels drawn in the world | ✅ R3 (`3282788`): fence pops up 0 → 0.8 m (0.5 u × world scale) with back.out(2) in 0.25 s round every active station area and exhibit hotspot, and ENTER / TAP is drawn on the floor beside it, fading with the area state; one instanced fence batch + one label batch for the whole arena (`world/areaMarkers.js`, driven by `world/areas.js` and `showcase/hotspots.js`; tunables `settings.areas.fence` / `.label`). The HUD hint is the HTML mirror. Nav test F1–F5, F9 pass (2026-11-28). V5: the ENTER / TAP label is a standing board facing the camera in Inter 800 (16 px cap at default zoom). V8: hover and click work on every pad (V7, nav G1). Found at the Toolkit reset pad: the ENTER label overlapped the RESET plate; fixed after V8 (the plate gives way while ENTER shows; nav F6) |
| 35 | **Tiles** | stepping-stone paving along paths, with random model choice and position and rotation jitter, so paths look hand-laid | ❌. V8: still not built |
| 36 | Walls | brick walls with per-brick jitter; a **reset area** rebuilds them | ✅ R3: reset pad (RESET plate in the label batch) in front of the Red Tape Wall rebuilds it bottom row first with the reveal's drop-in tween (`showcase/resetPads.js`, `rebuild.showcase.resetPads`, `world/dynamicProps.js` `dropIn`). V3 (2026-11-29): ✅ the wall is re-laid so no brick overhangs (rows on the brick height, header bricks at the ends); nav test F7:toolkit passes (68/68). V8: nav 86/86 incl. F6/F7 (reset pads rebuild walls and pins at home) |
| 37 | Bowling | pins plus ball with a reset area | ✅ R3: reset pad in front of the pins sets all 10 back up (`showcase/resetPads.js`); nav test F6:rnr, F7:rnr pass (2026-11-28). V8: as row 36 |
| 38 | Project boards | images fade in as you approach (power4.inOut, 1 s); a floor area opens the link | ✅ R3: Memory Lane, the newsstand and the wins board fade their pictures in from a blank colour within `showcase.boardRevealRadius` (24 m) over `boardRevealTime` (1 s, power4 in/out), back out on leaving, instant under reduced motion (`showcase/boardReveal.js`, `createAtlasMaterial({ blank })` in `showcase/labels.js`); the hotspot area opens the panel. Nav test F8 ×3 pass (2026-11-28). V5: each board keeps one title ≥ 18 px (Memory Lane on posts, wins strip, newsstand mastheads); captions, dates and figures are in the panel. V7: a board, frame or cover can also be clicked (each its own target). V8: frames, covers and the wins board are click targets (V7); boards still fade in on approach |
| 39 | In-world labels | instructions are textured quads on the floor that fade in during the reveal | ✅ V5: every in-world text passes the readability rule at default zoom (titles ≥ 18 px cap, secondary ≥ 14 px, ≥ 4.5:1, facing the camera within 20°; `lookdev/V5`, 73 read, 0 fail; V4 453 of 453 failing). Inter (OFL) throughout; district names are floor titles and gate names in extruded type, floor arrows at the Deadline Loop. ENTER / TAP boards fade with the area state; floor titles rise with their district rather than fading after it. V8: readability rule holds (no sign changed since V5). Found: floor titles hidden behind pods or landmarks (PACE 75 %, Toolkit 28 %); fixed after V8: `gen_district.py` places each title by a raycast towards the camera (worst moved now 23 %, Tax) |
| 40 | Start screen | is *in the world*: a "loading" label on the floor becomes "start" | ✅ V6: "Loading…" with a progress line on the floor at the RFP Gate becomes "Press Enter / Tap to start" (pulsing) over the warm floor, the world held out of sight; the HTML title, progress bar, status and focused Start button are a light layer over it (`world/openingSigns.js`, `ui/startScreen.js`). Lighthouse a11y 100. Then the V6 opening (`world/opening.js`, lookdev/V6). V8: Lighthouse accessibility 100 on the start screen (mobile and desktop) and on all 11 menu steps at 1280 and 360 px; mobile performance 35 (start copy painted by JS; QA §7) |
| 41 | Konami | in-world label hint; triggers a rain of objects | ✅ `game/achievements.js` |
| 42 | Promo popup | a Yes/No dialog with playful hover states (for his course) | n/a |

### A6. Audio
| # | Feature | Detail | Ours |
|---|---|---|---|
| 43 | Engine | single sample; "progress" = |speed|·2.5 + max(accel, 0)·0.4, eased up 0.3 and down 0.15; rate 0.4–1.4, volume 0.4–1 | ✅ R2: the layered synth follows the reference progress value (`audio/carSoundModel.js`; audioTest P1–P6) |
| 44 | Impact table | per sound: minimum repeat delay, minimum velocity, velocity multiplier, volume and rate ranges (e.g. brick: 100 ms, v ≥ 1, ×0.75, vol 0.2–0.85, rate 0.5–0.75). **Rate randomisation is what stops repetition** | ✅ R2: `settings.audio.impacts`, seven classes, random rate per hit (audioTest I1–I5) |
| 45 | Mute | `M`; auto-mute when the tab is hidden | ✅ `M` (`main.js`), context suspended while the tab is hidden and resumed after (`audio/index.js:83`) |

## B. What the 2025 site adds (the "AAA" step up, same author)
| Technique | What it does | Why it matters for us |
|---|---|---|
| WebGPURenderer + TSL everywhere | one shader source, WebGPU with WebGL2 fallback | matches our project instructions |
| **Custom lit "default" material** (TSL) | a real directional sun with a shadow map, a **core shadow** (N·L), a **cast shadow**, a **light-bounce** colour from below, and a **tinted shadow colour** (shadow = base × shadowColor, never black) | the single biggest look upgrade over flat matcaps: objects get form *and* stay stylised |
| Palette texture colouring | merged meshes pick colours by UV from a tiny palette strip | 1 material, many colours, about 1 draw call per district |
| Single sun shadow map | 2048 (high) / 512 (low) | fits "≤ 1 shadow light" |
| Bloom on threshold 1, strength 0.25 | only true emissives glow | clean, not hazy |
| Cheap DOF | blur by screen height (tilt-shift successor) | miniature feel |
| Narrower camera | FOV 25 | more "diorama", less distortion |
| Terrain painted in Blender | colour/grass/water masks from textures | no flat floor |
| **Grass** | about 78k single-triangle blades in one mesh, looped around the camera, wind-driven, and **pushed down by the car via a tracks render-target** | life and motion everywhere |
| Foliage | SDF leaf cards on instanced trees; **leaves near the car shrink** so the path stays visible | readable *and* lush |
| Wind | one global uniform field shared by grass, leaves, wind lines | cohesion |
| Day cycle presets | day / dusk / night / dawn: light colour, intensity, shadow colour, reveal colour | mood and anniversary night finale |
| Weather | rain, snow (accumulates), leaves, lightning | optional delight |
| Reveal ring | a coloured ring expands from the start to reveal the world | a signature opening |
| Spatial audio | layered vehicle (springs, hydraulics, engine, tyres, boost, horn), ambient beds, single UI click with rate variation | polish |
| Quality tiers | DOF/water blur off and smaller shadows on mobile | budget safety |

## C. Three.js Journey: which lessons map to our upgrade
Only the curriculum titles are public (87 lessons, 116 h). Treat these as study references for the team, not content to copy.
| Our need | Lessons |
|---|---|
| WebGPU/TSL migration, node materials | WebGPU & TSL 1–8 (Fundamentals), 13 Instances |
| Stylised world look | WebGPU 20 **Stylized Nature Scene**, 21 Snow; Three.js 44 Procedural Terrain |
| Baked Blender scene | 49–52 **Portal Scene** (create, bake, export, import/optimise, details) |
| Realistic/tone mapping/env | 24 Environment map, 25 Realistic render |
| Post-processing | 45 Post-processing; WebGPU 11 Post-processing |
| VFX | 34 Fireworks, 33 Hologram (Submission Portal), WebGPU 14 Magic Explosions, 15 Sprites, 41 GPGPU Flow Field Particles |
| Toon/stylised shading | 35 Lights Shading, 37 Halftone Shading |
| Loading and HTML overlay | 47 Intro and loading progress, 48 Mixing HTML and WebGL |
| Performance | 46 Performance tips |
| Physics and game | 20 Physics, 65 Physics, 66 Create a game |
