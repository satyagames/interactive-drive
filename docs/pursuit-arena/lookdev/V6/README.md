# V6: The grand entry at the RFP Gate

Doc 16 V6, branch `arena/phase-11`, base `c5a78a4` (V5). Storyboard approved by the owner on 2026-11-29 (`storyboard.md`), with three choices:
- the loading label goes on the floor;
- a `localStorage` flag decides "returning" visitors;
- a one-off `npx lighthouse` is allowed.

Harness: `scripts/` holds V5's copies (served from `BASE`, default `:5174`, measured after the opening has finished) plus `opening.mjs`. Raw data is in `data/`, page frames in `frames/` and canvas recordings in `video/`.

## 1. What was built

| Piece | What it does | Where |
|---|---|---|
| **Loading in the world** | The world is held out of sight; only the sky and the floor label are drawn before Start. The sky paints the warm floor.<br>• **Loading:** "Loading…" with a thin green progress line, on the floor at the gate.<br>• **Ready:** it becomes "Press Enter / Tap to start" ("Tap to start" on touch), pulsing 0.8–1.0 at 0.8 Hz (static under reduced motion).<br>The camera waits at the start pose: 16° steeper and 1.5× further out. | `world/openingSigns.js`, `main.js` (boot render, `drawCurtained`) |
| Start screen | A light layer over the floor: the title card at the top; at the bottom the progress bar (`role="progressbar"`), status (`aria-live`), the focused Start button and help. The black card and its filling "10" are gone. | `index.html`, `ui/startScreen.js`, `styles.css` |
| **Timeline** | Full version, times from Start:<br>• **0 s:** the ring raises the world from the gate, with a whoosh.<br>• **0.4 s:** the gold "10" falls 14 m (gravity-like) and lands with a dust ring, a small shake and a low thump.<br>• **0.8 s:** PURSUIT then ARENA fall 10 m letter by letter, 0.09 s apart, in reading order (back row first, left to right on screen), with a soft knock each.<br>• **1.5–3.5 s:** the camera cranes down to the gameplay pose (ease in-out). Only pitch and distance change, never the azimuth.<br>• **1.3 s:** the cart is released from 12 u; it lands about 3.0 s, blinks its headlamps twice, then honks (sound only, no hop).<br>• **3.0 s:** control is live. The controls are painted beside the car (key caps or a joystick, then "Drag to look") and the caption appears. | `world/opening.js`, `world/reveal.js` `playOpening`, `camera/isoFollowCamera.js` `holdIntro`/`crane`/`endIntro`, `settings.opening` |
| **Skip / cancel** | **Skip:** any key, click or tap before control is live jumps to the end state. The ring finishes, drops land asleep at home, the crane ends and the cart is placed at rest. The skipping key drives only after it is released.<br>**Cancel:** driving after live ends whatever still moves. | `opening.js` `skip`, `main.js` (`openingHold`) |
| **Versions** | **Full:** first visit.<br>**Short (1.5 s):** a browser that has seen it (`pursuit-arena/opening-seen`); the ring at 2×, the title already standing, the cart dropping 4 m, live at 0.6 s.<br>**Reduced:** a 0.6 s fade from the floor colour to the finished world, a blip, live at 0.6 s.<br>`?opening=full\|short\|reduced` forces one. | `opening.js` `openingMode` |
| End | The caption fades at 7.5 s. The painted controls fade once the car has driven 12 m (or at 15 s) and are removed, leaving nothing of the opening to draw. Then a `done` beat lets the mascots speak; Percy's bubble used to cover the title for the whole opening. | `opening.js`, `showcase/mascots.js` |
| Sound / VFX | `opening` events on the game bus: whoosh, ten-land, letter-land, horn, blip. Synthesised, and listed in `public/audio/MANIFEST.md`. Mute (M) works at any time. | `audio/sounds.js`, `vfx/index.js` |
| Small APIs | • `dynamicProps.dropIn({ ease: 'fall', onLand })` and `finishDrops()`<br>• `shading.reveal.play({ speed })`; `hide()` now works under reduced motion too, which the fade needs<br>• `vehicle.respawn(point, { drop })` and `setHeadlights(on)` | |
| Copy | `start.loadingFloor`, `pressStart`, `pressStartTouch`, `caption`, `controlsKeys`, `controlsTouch`, `controlsLook` in `content/ui.json` + schema + content guide | |

## 2. Acceptance

| Check | Result |
|---|---|
| Video: full, short, reduced | `video/full.webm` (3.3 MB), `short.webm`, `reduced.webm`. These record the canvas only, via in-page `MediaRecorder`; ffmpeg isn't installed. The HTML caption and cards are in the page frames `frames/<version>-<t>s.png` |
| First frame of control ≤ 3.5 s after Start (wall clock, headless, 1280 × 720) | **full 3.08 s**, short 0.73 s, reduced 0.82 s, skip 0.62 s |
| Letters settle, none left tilted | full: 14 asleep, worst tilt **0.02°**; short 0.25°, reduced 0.11°, after a skip 0.16°. The gold "0" rests 4.8 cm above its authored home: its round bottom dips below the floor as modelled |
| Skip: the press doesn't drive | Holding W from 0.5 s: skipped, cart speed 0.17 m/s while held (settling), 15.6 m/s after release and press |
| Cancel: input ends remaining beats | Throttle at 3.05 s: crane over, nothing dropping |
| Nothing left after the intro | After driving off: 0 floor signs, caption hidden |
| **No draw-call increase after the intro** | 14 views × 3 tiers against V5 (`data/measure-v6.json`, measured once the opening's signs are gone). Per-object attribution (`data/attrib-v6-*.json`): with the `vfx:glow` transient excluded, **no view rises on any tier** |
| Sweep (101 positions) | worst 114, median 76, **p90 99** (V5 100), 0 ≥ 150; see §3 |
| **Lighthouse a11y, start screen** | **100** (`data/lighthouse-start.json`, Lighthouse 12, production preview) |
| First load (production, decoded) | 9.65 MB (V5 9.63) |
| Feel probe | **All feel targets within tolerance.** The car's physics is untouched; `respawnDrop` stays 12 |
| Gates | nav **68/68**, audio **22/22**, console clean (all tiers); probe:colliders passes; content:check, privacy:scan, test:privacy, test:serve, build OK |

## 3. Notes and deviations from the storyboard

- **Cart release at 1.3 s, not 2.5 s.** Under the arcade's gravity a 12 u drop takes about 1.7 s to the wheels' rest; the storyboard's 0.45 s was wrong. Released at 1.3 s, it falls into frame around 2.5 s and lands at about 3.0 s, as control goes live. In the short version it drops from 4 m at 0.05 s, so it is down before 0.6 s.
- **Letters re-settled.** A sleeping prop has no ground contact until the first physics step after it wakes, so for a few steps it falls, lands and can lean (5–10° measured). In the short and reduced versions and after a skip, the title and the "10" are put back asleep at home 0.3 s later, unless something has really moved them. The full version doesn't need this: its drops end asleep at home.
- **Pulse** 0.8–1.0, not 0.65–1: at the low end the label was too pale on the floor.
- **Percy waits.** The speech bubble covered the title through the whole opening. Mascots now wait for the opening's `done` beat.
- **Sweep**: 3 of 101 positions read +1 / +2 "props" draws, in both runs. A per-object diff at those spots against V5 served from a temporary worktree (`data/sweepattrib-v{5,6}.json`):
  - the two gate spots show no difference at all;
  - (110, 22) adds the R&R "outstanding" trophy batch, whose trophies are asleep at home (it sits on the frustum edge).

  No opening object remains, and the sweep summary is unchanged (p90 −1).
- Before Start the floor label is shown in every version, the reduced one included (the world is held out of sight the same way). At Start the reduced version fades from the floor colour.

## 4. Hand checks for the owner

1. Play it at full speed on a real laptop. Does the crane feel calm, and does the "10" land with enough weight?
2. The whoosh, thump, knocks and horn: their levels with music on and off.
3. On a phone: "Tap to start", the joystick drawing and "Drag to look" beside the car.
4. Reload: the short version should play, with the title already standing.
