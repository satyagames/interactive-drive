# V6 storyboard: the grand entry at the RFP Gate

This is the storyboard doc 16 V6 asked for before anything was built. **Status: approved by the owner 2026-11-29 and built; see README.md for what changed in the building (cart released at 1.3 s, letters re-settled, Percy waits).**

The opening reuses what is already there and re-times it. Additions:
- an in-world loading label;
- a whoosh;
- a settle check for the letters;
- painted controls beside the car;
- an HTML caption;
- one skip path.

The car's physics is not touched (`probe:feel` must not move).

## What exists today (measured in code, V5)

| Piece | Today | Where |
|---|---|---|
| Loading | A black HTML card: the green "10" fills as the arena loads, a progress bar (`role="progressbar"`), then a focused Start button | `src/ui/startScreen.js`, `index.html` |
| World reveal | Everything sunk under the warm floor until Start; a ring rises out from the gate over 3 s (radius 260 m, curve 1.6) | `shading.reveal`, `settings.shading.reveal` |
| Letters | The RFP Gate's props drop in on kinematic paths from 18 m, 0.12 s apart. The sort still puts the *southern* row first, which after V5's reorder is ARENA, not PURSUIT | `src/world/reveal.js` `revealDistrict(…, { intro })` |
| Camera | Starts 0.45 closer and eases out to the default zoom over 2.6 s; azimuth fixed | `isoFollowCamera.playIntro`, `settings.isoCamera.introZoom/introDuration` |
| Cart | `respawn()` places it 12 m up (`arcade.respawnDrop`, the reference's 12 u); it falls and the suspension takes the landing (landing thud from `engine.js`) | `arcadeVehicle.respawn` |
| Sound | Horn ("dot-dot"), landing thud, impact families (wood for the letters), all synthesised; no whoosh yet | `src/audio/sounds.js`, `engine.js` |
| Reduced motion | Nothing hidden, nothing animates | `reveal.js`, `shading.reveal` |

## Full version (first visit), t = 0 at Start

| t (s) | Beat | Picture | Camera | Sound |
|---|---|---|---|---|
| **Loading** | The world is under the warm floor colour (as today). At the gate, a floor label reads "Loading…" with a thin green line under it that grows with progress. The HTML progress bar stays, visually small, as the screen-reader mirror. | Title and tagline as HTML over the floor. | Held at the **start pose**: the gameplay azimuth, pitch +16° and 1.5× the default distance (higher and wider). | — (no AudioContext before a gesture) |
| **Ready** | The label becomes "Press Enter / Tap to start" and pulses gently (opacity 0.65 ↔ 1, 0.8 Hz). The HTML Start button keeps focus; "Ready" is announced. | | Held. | — |
| **0.0** Start | The reveal ring expands from the gate and colours the world in (existing, 3 s). The label fades out over 0.3 s and is removed. | | Held. | **Whoosh**: new synth, band-passed noise sweeping up then down over 0.7 s, panned from the gate. |
| **0.4** | The golden **"10"** drops from 14 m and lands at about 0.95 s. Dust puff from the existing impact VFX, strength forced to "heavy". | | Held. | **Low thump**: the landing thud at full strength, pitched down a fifth. |
| **0.8** | **PURSUIT** falls letter by letter, left to right as read, 0.09 s apart, then **ARENA**. Each falls 10 m over 0.45 s. The last lands at about 2.4 s. **Settle check**: 0.6 s after landing, a letter tilted more than 3° or still moving eases to its home pose over 0.2 s and is put to sleep. None is left crooked. | | Held. | Wood impacts per landing (existing path, inside the 12-voice limit). |
| **1.5** | | | **Crane**: one move from the start pose down to the gameplay iso pose over **2.0 s**, ease in-out (cubic), pitch and distance only. The azimuth never changes. | — |
| **2.5** | The **cart drops in** from 12 m (`respawnDrop`, unchanged), lands about 0.45 s later and bounces on its own suspension. The headlights blink twice (2 × 0.12 s on the `light_*` nodes) at landing + 0.1 s. | | Still craning; it ends at 3.5 s. | Landing thud (existing). **Short horn** at landing + 0.25 s: the sound only, not the horn hop. |
| **3.0** | **Control is live.** Floor-painted controls fade in beside the car over 0.4 s: a key-cap drawing of W A S D / arrows and "drag to look", or on touch devices a joystick drawing and "drag to look". The caption "Celebrating 10 years of the USI Pursuits COE" fades in at the bottom as HTML (`aria-live="polite"`). | | | — |
| **≤ 8.0** | The caption fades out at 7.5 s. The painted controls fade out once the car has driven 12 m or at 15 s, whichever comes first, and are then **removed** (no draw after the intro). | | Gameplay camera. | — |

**Input during the opening:**
- Driving input from 3.0 s cancels whatever is left (the crane jumps to its end pose, unlanded letters snap home and sleep). The caption and controls stay.
- **Any key, click or tap before 3.0 s skips** to the end state:
  - the ring completes;
  - the "10" and the letters are home and asleep;
  - the cart is at rest on the floor;
  - the camera is at the gameplay pose;
  - controls and caption are shown.

  The press that skips does not also drive.
- Nothing blocks input: the HTML layer has `pointer-events: none` once Start is pressed.

## Short version (returning visitor): 1.5 s

| t (s) | Beat |
|---|---|
| 0.0 | Ring at 2× speed (1.5 s). The letters and the "10" are already standing (no drop). The camera starts at the gameplay pose (no crane). Whoosh at half volume. |
| 0.3 | The cart drops from 4 m, with headlight blink and horn. |
| 0.6 | Control is live; painted controls and the caption as in the full version. |

"Returning" means the browser has seen the full version before (a `localStorage` flag in `game/store.js`, try/catch-wrapped). A reload in the same session also gets the short version.

## Reduced motion (`prefers-reduced-motion` or `settings.vfx.reducedMotion`)

- No ring, no stagger, no drops, no crane, no pulse.
- At Start: a 0.6 s fade (`ui/screenFade.js`) from the warm floor colour to the end state.
- The cart is at rest, and control is live at 0.6 s.
- The whoosh is replaced by the soft UI blip; there is no horn.
- The "Press Enter / Tap to start" label is static.

## Copy (all from `content/ui.json`)

New keys under `start`:

| Key | Text |
|---|---|
| `loadingFloor` | "Loading…" |
| `pressStart` | "Press Enter / Tap to start" |
| `pressStartTouch` | "Tap to start" |
| `caption` | "Celebrating 10 years of the USI Pursuits COE" (the brief's wording) |
| `controlsKeys` | "W A S D / arrows" |
| `controlsTouch` | "Joystick to drive" |
| `controlsLook` | "Drag to look" |

The schema and `docs/content-editing-guide.md` will be updated to match.

## Budgets and how each acceptance point is shown

| Acceptance | How |
|---|---|
| Video of the full, short and reduced-motion versions | `lookdev/V6/video/`: the canvas recorded in-page with `MediaRecorder` (WebM, no new tools; ffmpeg isn't installed), plus a CDP screencast strip of PNGs that includes the HTML layer |
| First frame of control ≤ 3.5 s after Start | Logged by the harness: the first frame `input` reaches the car after Start (full 3.0 s, short 0.6 s, reduced 0.6 s) |
| No draw-call increase after the intro | The loading label and painted controls are removed when they finish. `measure.mjs` and the sweep against V5 |
| Lighthouse a11y 100 on the start screen | Needs Lighthouse, which isn't installed (see question 3) |
| Feel probe unchanged | `probe:feel`. The car's physics is not touched (`respawnDrop` stays 12) |
| Plus the usual gates | nav 68/68, audio 22/22, console clean, content:check, privacy:scan, test:serve, build, first load < 10 MB |

## Questions for the owner

1. **Loading look.** The brief puts "Loading…" on the floor at the gate. That replaces today's black card with the filling green "10".
   - **Recommended:** the brief's way, with the title and tagline kept as light HTML over the warm floor.
   - The alternative: keep the black card for loading and start the floor label at Ready.
2. **Returning visitors.** Is a `localStorage` flag right for "returning" (full once per browser, short afterwards, including reloads)? Or should the full version play once per browser *session*?
3. **Lighthouse.** It isn't installed. May I run `npx lighthouse` once against the local preview? It would fetch the tool from npm as a dev-only, one-off check, not a project dependency. Otherwise I'll report axe-style checks from the harness instead of a Lighthouse score.
