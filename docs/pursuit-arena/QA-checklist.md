# Pursuit Arena — QA checklist

Run before every hand-over. Status as of **2026-11-30, commit `afc4f45`** (V8 of
`docs/pursuit-arena/16-visual-polish-prompt.md`; raw output in `docs/pursuit-arena/lookdev/V8/data/`). Re-measured that
day: §1, the badge, nav and audio tests (§3, §4), the input modes (§4, §6), Lighthouse (§6), §7 and both share packages
(§8). Earlier runs: 2026-11-28 `08dbea9` (S5 of doc 14) and F0 of doc 15. Every other row says when its evidence is from.
Statuses:
✅ passed · ⚠️ passed with a caveat · ❌ open, with an owner · ⏳ not testable here, with an owner.

Owners are roles, not people: **Dev** (whoever maintains this repo), **Owner** (the release owner),
**COE content** (the USI Pursuits COE content owner), **Brand** (Deloitte brand
approval), **QA-Mac** (anyone with a Mac + iPhone), **QA-Android** (anyone
with an Android phone), **QA-laptop** (anyone with a 2020-era
integrated-graphics laptop).

How to re-run the automated parts: see "Re-running" at the end.

## 1. Build and tooling

| Check | Status | Evidence |
|---|---|---|
| `npm run verify` (the whole gate, doc 15 F3) | ✅ | 2026-11-30: full gate **PASS**, 21 rows in 3 min 54 s; quick gate (pre-push) PASS in 54 s. Table and report: `docs/pursuit-arena/lookdev/F3/`. The collider probe failed one run in three (a wedge at `landmark_audit_ledger_2`, 90°, 8 m/s; see the open items); verify retries it once and shows a WARN |
| `npm run build` | ✅ | 2026-11-30 (V8): passes; JS bundle 3,980 kB (gzip 1,440 kB), CSS 24.5 kB |
| `npm run content:check` | ✅ | 2026-11-30: 43 content nodes valid; 23 still placeholder (expected until content arrives) |
| `npm run probe:feel` (car feel vs the reference) | ✅ | 2026-11-30: all feel targets within tolerance; nose-first and steer-left checks pass |
| `npm run probe:colliders` (doc 16 V3) | ✅ | 2026-11-30: passes (penetration, stuck, props, arena edge, areas; `lookdev/V8/data/probe-colliders.log`) |
| `npm run privacy:scan` | ✅ | 2026-11-30: 70 approved, 0 proposed, 0 not on the allow-list |
| `npm run test:serve` (both offline servers, parity) | ✅ | 2026-11-30: 56/56 on each, identical answers |
| `npm run test:privacy` (the privacy scan on synthetic data) | ✅ | 2026-11-30: OK |
| `npm run art:build` (gen → polish → validate → export → cart) | ✅ | V5 (2026-11-29): validate passes (names, budgets, fit, layout rules); not re-run in V8 (no art change since; GLBs 3,001,060 B, identical) |
| Schema rejects bad content | ✅ | Wrong feed name, a birthday with a year, non-integer award years and an impossible event date each fail with a precise message |

## 2. Content and IA (doc 05 §6)

| Check | Status | Evidence |
|---|---|---|
| Every content node opens by driving into its area | ✅ | 43/43: car dropped in each `area_`, panel opened by dwell with the right title |
| Every content node is in Explore | ✅ | 43 Explore entries = 43 content ids |
| Placeholder content visibly marked | ✅ | "Content coming soon" on panels; "sample" on placeholder feed entries; "coming soon" on team credits |
| Feeds render (birthdays, service awards, events) | ✅ | Birthdays: this month's sample entry, tagged "sample"; awards / events: friendly empty states |
| Real content supplied | ❌ | **COE content**: station text, images, timeline years, leader welcome + photo, birthdays / awards / events (docs/content-editing-guide.md) |
| Brand assets and palette confirmed | ❌ | **Brand**: approved logo in `public/brand/`, self-hosted font files, confirm #86BC25 and the five arena matcap colours |

## 3. Gameplay

| Check | Status | Evidence |
|---|---|---|
| All 22 badges earnable through the real detection paths | ✅ | `runGameTest` (dev build, 2026-11-30, `lookdev/V8/scripts/badges.mjs`): 22/22, 11 stamps, 5,925 XP, rank Pursuit Legend. V8 found the test itself at fault for one: since V3 a hotspot's reach is its drawn square, and the test parked 3.5 m out on a diagonal newsstand cover, just outside it (21/22). The test now steps closer until the hotspot is live, as a player does; the game was unchanged |
| Progress persists; two-step reset | ✅ | Verified in Phase 6; this run backed up and restored a store across reloads |
| Deadline Dash start → finish | ✅ | Covered by the badge test (Deadline Hero) |
| Props settle and sleep, nothing falls through the floor | ✅ | Phase 7: every district visited, all props asleep within 3 s, none below the floor |

## 4. Inputs

| Check | Status | Evidence |
|---|---|---|
| Keyboard driving: W/↑, S, A/D, Shift, Space, Ctrl | ✅ | Held keys: forward 13.7 m/s, reverse −14.1, steer ±0.53, boost, brake (2026-11-28). V8: ↑ reaches 15.6 m/s (top speed) through real CDP key events |
| Keyboard actions: C, H, R, P, M, Esc, Enter | ✅ | Real key presses: camera toggles, horn hop (5.9 m/s up), respawn to nearest spawn, Passport opens, mute toggles, menu opens, Enter on Start starts. V8 keyboard-only run (`modes.mjs keyboard`): Start focused, Enter starts, focus goes to the game, Enter opens a pad, Esc closes it, Tab → Things in view, Enter acts, P / Esc, M, Esc menu open and closed, focus back on the game; console clean |
| Map look: drag, `Alt` + arrows, minimap click, `O` overview, `F` / double-click / Back to car chip | ✅ | Nav test (dev build, **Debug → Run nav test**, 2026-11-30): every B and E row passes through synthetic pointer and key events; a hand check with a real mouse, trackpad and phone is still owed (doc 11 playtest list) |
| Nav test, all rows | ✅ | 2026-11-30: **86 of 86** (A, B, E, F, G, C, D incl. the flicker sweep: 0 of 16 views flicker). F7:toolkit passes since V3/V4 |
| Hover and click things in the world (doc 16 V7) | ✅ | Nav test G1–G16: pads, Memory Lane frames, signpost arms, newsstand covers, team walls, reset pads, floor arrows and mascots hover within a frame (≤ 17.6 ms), show the pointer cursor and tooltip, and act on click; misses, 20 px drags, slow presses, the HUD / minimap / menu button / open panels and an open menu never act; touch tap acts, long press shows the tooltip; Things in view. V8 `pointer.mjs`: every kind on high and low, hover adds 0 draw calls. Real mouse and trackpad: **Owner** (§8 human checks) |
| Map look never starts on the HUD, the minimap or the joystick; joystick thumb is not a pinch finger | ✅ | Nav test E1–E5 (touch pad forced on, synthetic touch pointers). Real-device pass **QA-Android / QA-Mac** |
| Sound rules: engine progress, screech limit, impact table, 12-voice clipping, `M`, hidden-tab mute, hover tick | ✅ | Audio test (dev build, **Debug → Run audio test**, 2026-11-30): 23 of 23 (V5: five hovers inside the tick gap play once, quietly). A listening pass by a person is still owed |
| Gamepad (standard mapping) | ⚠️ | Software stand-in only (no physical pad here; V8 `modes.mjs gamepad`, 2026-11-30): RT drives (15.6 m/s), stick steers, X boost, B brakes (15.1 → 0.2 m/s in 1.2 s), Y camera, D-pad up Passport, Menu opens menu; console clean. Physical-pad pass **QA-Mac / QA-Android** (any pad) |
| Gamepad can navigate the menu | ❌ | The menu opens, but focus can't be moved with the pad. **Dev** (focus-navigation layer) |
| Touch: joystick, buttons, menu, panels at phone size | ✅ | V8 (2026-11-30, `modes.mjs touch`, 360 × 780 touch emulation): touch pad shown, no sideways scroll, Start by tap, the joystick drives (15.6 m/s), a tap on a station pad opens its panel as a bottom sheet, the Menu button opens the menu; long press shows "Tap to …" (V7 `pointer.mjs touch`); console clean. Frames `lookdev/V8/frames/mode-touch-*.jpg` |
| Touch on real devices | ⏳ | **QA-Mac** (iPhone Safari), **QA-Android** (Chrome) |

## 5. Browsers and devices

| Check | Status | Evidence |
|---|---|---|
| Chrome (desktop) | ✅ | Chrome 155 headless + the in-app browser: boot, Start, drive, menu, no errors |
| Edge (desktop) | ✅ | Edge 156 headless: same, no errors |
| Firefox | ⏳ | Not installed here. **QA-Mac** or **Dev** |
| Safari (macOS) | ⏳ | Needs a Mac (WebGL2 + the audio fallbacks `webkitAudioContext` / `setPosition` untested). **QA-Mac** |
| iOS Safari, Android Chrome | ⏳ | **QA-Mac**, **QA-Android** (check: touch pad shows, bottom-sheet panels, audio starts on Start, 30+ fps) |
| 60 fps on the 2020 integrated-GPU laptop target | ⏳ | Measured only on an RTX 4080 SUPER (60 fps, p99 16.9 ms). **QA-laptop**: try High, then Medium and Low from Menu → Graphics |

## 6. Accessibility

| Check | Status | Evidence |
|---|---|---|
| Lighthouse accessibility ≥ 95 on the menu screens | ✅ | V8 (2026-11-30, Lighthouse 12 user flow, production preview, `lookdev/V8/data/lighthouse-menus.json`): **100 on all 11 steps at 1280 px and at 360 px** (start, playing, menu + controls / graphics / reset / credits, Passport, Sound, Things in view, a panel opened from it). Start screen navigation: 100 mobile and desktop |
| Full keyboard operation | ✅ | V8 keyboard-only run (§4): every screen and action reachable, focus returns to the game canvas after closing menu screens |
| Reduced motion | ✅ | V8 (`modes.mjs reduced`, Chrome with `prefers-reduced-motion: reduce`): the opening is the 0.6 s fade (live at 0.61 s), no crane, a camera kick and a full shake move nothing, driving works; console clean |
| `aria-live` announcements (stamps, badges, mute) | ✅ | Toasts region + announcer (Phases 6, 8) |
| Screen-reader pass (NVDA / VoiceOver) | ⏳ | **QA-Mac** (VoiceOver), **Dev** (NVDA) |

## 7. Performance budgets (rule 5)

Limits are CLAUDE.md rule 5: first load < 10 MB, < 150 draw calls and < 250k triangles in view. The release owner
confirmed on 2026-11-28 that these are the rule (doc 14's "≤ 5 MB, < 100" is not). Measured 2026-11-28 on commit
`08dbea9`.

| Check | Status | Current vs limit | Evidence |
|---|---|---|---|
| First load (everything fetched before Start can be pressed) | ✅ | **9.66 MB** decoded vs < 10 MB | V8 (2026-11-30): production preview, headless Chrome, bytes decoded before Start shows (`firstload.mjs`); the V5 font adds 52 kB. 2026-11-28's 8.74 MB was raw bytes from the package server (different method; V1–V7 used this one: 9.58 → 9.66 MB) |
| Draw calls in view, worst of 101 positions | ✅ | **114** (median 76, p90 99) vs < 150; 0 positions at 150 or more | V8 (2026-11-30), same sweep method (dev, high, 1024 × 768, scene only). Was 175 / 138 on 2026-11-28: V1 −1 to −3 per view, V2 merges, V4 layout. Per-view (14 views × 3 tiers, post included): worst 137 high, 134 medium, 120 low |
| Triangles in view, worst of 101 | ✅ | 146k vs < 250k | Same sweep (V5's extruded titles raised it from 116k) |
| GPU frame cost | ✅ | 0.5–1.0 ms per frame (RTX 4080 SUPER, 1600 × 900) | V8 `gpu.mjs`: timer queries around the real post chain, high and low. Per-effect differences (bloom, tilt-shift, glow, AA) are within this GPU's noise (±0.3 ms, interleaved pairs); V1's alternating A/B found the reference stack cost-neutral (−0.012 ms high). The 2020 laptop is the real test: **QA-laptop** |
| Lighthouse performance (no rule limit) | ✅ | mobile **97** (was 35; two runs), desktop **82** (not re-run) | 2026-11-30 after V8, start screen, production preview, Lighthouse 12.8.2 (`lookdev/V8/data/lighthouse-mobile-after.json`). Mobile (simulated slow 4G, 4× CPU): FCP 1.2 s, LCP 1.2 s, TBT 190 ms, CLS 0.017, a11y 100. Three fixes: start-screen copy written into `index.html` at build time from `content/ui.json` (Vite plugin); a 3 kB entry (`src/boot.js`) that loads the app and Rapier (its own chunk) after first paint; shaders linked ahead of the first composed frame (`post.warmUp()`). Was 35: FCP 8.3 s, LCP 12.4 s, TBT 1.0 s (`lighthouse-mobile.json`) |
| VFX < 1 ms, no GC spikes > 2 ms | ✅ | — | Phase 7 measurements (not re-run) |
| Dynamic bodies sleep when idle | ✅ | — | Phase 7 (not re-run); see the F7:toolkit row in §4 |
| 60 fps on the 2020 integrated-GPU laptop | ⏳ | — | **QA-laptop** (§5) |

## 8. Offline share package

Packages from commit `afc4f45`, 2026-11-30 (V8 of doc 16; earlier: `08dbea9`, 2026-11-28, S3 of doc 14). Everything
below except the Windows and Mac rows comes from the packager's own report (`share/<variant>/package-report.txt`,
copied to `lookdev/V8/data/package-*.log`), which reruns all of it on every package.

| Check | Status | Evidence |
|---|---|---|
| One command makes a gated package | ✅ | `npm run package:share` (2026-11-30): clean tree, content:check, probe:feel, audience `internal`, build, privacy:scan, zip read-back, smoke test all ok. `pursuit-arena-share-20261130-afc4f45.zip`, **17.1 MB** (22.6 MB unzipped, 128 files), SHA-256 `6326f49d28c0aa0dc8f0be7c6c60a1eaed8c52d12625b9e376ff6354397a04df`, 69 s. (2026-11-28: 16.6 MB, 127 files) |
| Lite package | ✅ | `npm run package:share:lite` (2026-11-30): every PDF left out (19 files). `pursuit-arena-share-lite-20261130-afc4f45.zip`, **7.4 MB** (aim < 8 MB, met), 12.4 MB unzipped, 109 files, SHA-256 `794c8ef4122f369371b771478ceb1822dfe2e07fa157210a1f12222e03b93794`. Its PDF links read "not included in this copy". (2026-11-28: 6.9 MB) |
| Each gate stops a bad package | ✅ | S3, deliberately broken one at a time: uncommitted changes, a seed station without a title, an email address in a planted PDF's link, `.webp` served as octet-stream. Each printed `FAILED at "<gate>"` with the reason and wrote no zip |
| Zip is intact (independent reader) | ✅ | 2026-11-30: Python `zipfile`: 130 entries (lite 111), every CRC and size matches, one folder `PursuitArena/`, launcher mode 755. The unzipped copy matches `MANIFEST.sha256` (128 files; lite 109) |
| Runs offline from an unzipped copy | ✅ | 2026-11-30: unzipped into a temp folder whose path has a space; both servers, every off-machine request blocked: Start button after ~0.9 s, 10 s drive, Credits stamp "Build afc4f45 · 2026-11-30", five station panels, a PDF opens in the browser. 0 off-machine requests, 0 console errors, 0 HTTP errors, every Content-Type as expected. **30/30 checks per package** |
| Privacy | ✅ | `privacy:scan` of exactly what ships: full 70 approved, 0 other; lite 9 approved, 0 other. `READ ME FIRST.txt` and `BUILD-INFO.txt` say INTERNAL, "please don't forward". Decisions: `docs/memory/privacy-status.md` |
| Recipient instructions | ✅ | `READ ME FIRST.txt` (one screen): unzip first, which file to double-click on Windows / Mac, Gatekeeper and SmartScreen, missing Python/Node, how to stop, phones can't open it |
| Windows: extract into a path with spaces, run the `.bat` (S6, 2026-11-28, F0) | ✅ | Both `08dbea9` zips extracted with PowerShell `Expand-Archive` into `…\scratchpad\S6 Test Folder ü\{full,lite}` (full 1.5 s, 129 files; lite 0.8 s, 110 files); the real `Start Pursuit Arena.bat` run through `cmd /c` with PATH limited per case. **(a) Python only** (Python 3.11.7): `Pursuit Arena is running at http://127.0.0.1:54381/` after 703 ms. **(b) Node only** (v24.22.0, lite copy): URL after 263 ms; Start, world renders, 0 console errors. **(c) neither**: the "Could not start Pursuit Arena … neither Python 3 nor Node.js … python.org / nodejs.org" box, then `pause`. **(d) Store stub** (a stand-in `python.exe`/`py.exe` that prints the Store message and exits 9009, as the real stub does): alone → the same clear box as (c); with Node on PATH → falls through to Node, URL after 238 ms. Not covered: Explorer's own Extract All and a real double-click (see the next row) |
| Windows: Explorer *Extract All* + a real double-click; browser opens by itself; SmartScreen box | ⏳ | **Owner** (this PC, 2 min): the automated run can't see the default browser open or the SmartScreen prompt |
| Cold start, launcher to first interactive frame (Start enabled) | ✅ | This PC, warm disk, page timed in a same-origin iframe: launcher → URL 238–703 ms (Node fastest); page → Start enabled, first load per origin **798 ms** (Node, full), 577 ms (Python, full), 319 ms (Node, lite), repeats 263–375 ms. About **1–1.5 s** from launch to a usable Start, plus the browser's own start-up (not measured) |
| Mac launcher and Safari on a real Mac | ⏳ | **QA-Mac**: unzip, double-click `Start Pursuit Arena.command` (first time: right-click → Open, it's unsigned) |
| Firefox | ⏳ | **QA-Mac** or **Dev** (not installed here) |
| Phones and tablets | n/a | By design: the server listens on this computer only. `READ ME FIRST.txt` says so; phone testing uses the dev or hosted route (§4, §5) |

### Human checks owed (F0, 2026-11-28; V5–V8 added 2026-11-30)
Things no script here can prove; each needs a person at a real device. The full V8 list, with what to look for, is in
`docs/pursuit-arena/lookdev/V8/README.md` §5.

| Check | Owner | What to do | Status |
|---|---|---|---|
| Mac `.command` launcher + Safari | QA-Mac | Unzip on a Mac, double-click `Start Pursuit Arena.command` (first time: right-click → Open); drive a lap in Safari, open three panels and a PDF | ⏳ |
| Firefox | QA-Mac or Dev | Same lap in Firefox (not installed on the dev PC) | ⏳ |
| Map drag with real hardware | Owner / QA | Drag-to-pan (R1) with a real mouse, a trackpad and a phone finger (dev or hosted route): the grabbed point stays under the pointer, no pan starts on the HUD, minimap, panels or joystick, `F` re-centres | ⏳ |
| Listening pass, R2 audio | Owner | 5 min with headphones: engine rise/fall with speed and boost, tyre screech on hard starts and handbrake (at most once per 5 s), nothing clips or drones | ⏳ |
| Hand playtest, R1 | Owner | 10 min of normal play: respawn, district reveals, prop resets, Deadline Dash countdown, menu pause/resume, tab away and back, chase camera; watch for streaks, jumps or stutter | ⏳ |
| Windows Explorer double-click | Owner | See §8 row above | ⏳ |
| Signs read from default zoom (V5) | Owner | Drive past every district at default zoom: floor titles, gateway plates, floor arrows, exhibit titles readable without zooming; nothing important only in a sign (it is in the panels) | ⏳ |
| The opening, three times (V6) | Owner | Clear site data, load: the full opening (calm crane, the "10" lands with weight); reload: the 1.5 s version with the title already standing; OS reduced motion on: the fade. Sound levels with music on and off | ⏳ |
| Hover and click with a real mouse and trackpad (V7) | Owner | Pads, frames, covers, signpost arms, walls, reset pads, floor arrows, mascots: brighten visible, tick quiet, click vs short drag feels right (6 px / 250 ms); Tab → Things in view, Enter, Esc | ⏳ |
| A phone (V6, V7) | QA-Android / QA-Mac | "Tap to start", the joystick drawing and "Drag to look" beside the car; tap an exhibit, long-press for its tooltip; panels as bottom sheets | ⏳ |

## Open items (owners)

1. **COE content**: all station content, images, timeline years, leader welcome + photo, feeds.
2. **Brand**: approved logo, self-hosted fonts, confirmed palette (including the five Phase 10 matcap colours).
3. **QA-laptop**: frame rate on the target laptop, per quality tier.
4. **QA-Mac**: Safari, iOS Safari, VoiceOver, the Mac launcher, real touch.
5. **QA-Android**: Android Chrome, real touch.
6. **Dev**: ~~draw calls over the 150 budget~~ (worst 114 since doc 16, §7); ~~the Toolkit reset pad prop~~ (F7:toolkit passes); ~~mobile Lighthouse performance 35~~ (97 since the copy is in the HTML and the app loads after first paint, §7); an intermittent wedge in the collider probe at the Audit ledger (`landmark_audit_ledger_2`, 90° approach at 8 m/s: stuck in 1 of 3 runs, depending on where props settled; verify retries it and warns); ~~the Toolkit reset-pad label overlap and floor titles hidden behind pods or landmarks~~ (fixed after V8: the plate gives way to ENTER; titles placed by a raycast in `gen_district.py`); gamepad menu navigation; KTX2 textures once `toktx` is installed (JPEG bakes are within budget meanwhile); Firefox pass; NVDA pass; real audio files (`public/audio/MANIFEST.md`) once supplied.
7. **Dev + COE**: the placeholder theme and sounds are synthesised; replace with commissioned audio (`CREDITS.md` logs each file).
8. ~~**Release owner**: confirm the GitHub repository is private~~: confirmed private, history fine (owner, 2026-11-28; `docs/memory/privacy-status.md`).
9. **Owner**: the human checks under §8 (Explorer double-click, map drag on real hardware, R2 listening pass, R1 playtest, and V5–V7's signs, opening and hover/click checks); S6's automated Windows rows are done (F0).
10. **Brand**: the typeface. Inter (SIL OFL) is a placeholder for every in-world and HTML text until a face is approved (V5).

## Re-running

- **All of it**: `npm run verify` (one table; thresholds only in `verify.config.json`; `--quick` is the pre-push gate). The items below are its parts.
- **Content**: `npm run content:check`.
- **Everything in V8 at once**: the scripts in `docs/pursuit-arena/lookdev/V8/scripts/` against a dev server (`BASE`, default `:5174`): `tests.mjs` (nav, audio, console per tier), `badges.mjs`, `sweep.mjs v8`, `measure.mjs v8 high medium low`, `gpu.mjs`, `modes.mjs` (reduced motion, touch 360 px, keyboard, gamepad stand-in), `pointer.mjs`, `shots.mjs`; on the production preview `firstload.mjs` and `lighthouse-flow.mjs` (needs `lighthouse` + `puppeteer-core` installed outside the repo).
- **Every content node / every badge**: dev server, `#debug`. **Debug → Run badge test** runs the badge path from a clean store (back up first: it wipes progress). **Run nav test** and **Run audio test** sit next to it (also `await __proto.navTest()` / `__proto.audioTest()` in the console).
- **Draw-call sweep** (dev server, after Start; reveals every district first):
  ```js
  const P = __proto, sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  for (const id of P.reveal.pending) P.reveal.revealDistrict(id)
  await sleep(5000)
  const rows = []
  for (let x = -132; x <= 132; x += 22) for (let z = -132; z <= 132; z += 22) {
    if (Math.hypot(x, z) > 125) continue
    P.vehicle.body.setTranslation({ x, y: 0.5, z }, true); P.cameraRig.recenter(); P.cameraRig.reset(); await sleep(250)
    P.renderer.info.autoReset = false; P.renderer.info.reset(); P.renderer.render(P.scene, P.camera)
    rows.push({ x, z, calls: P.renderer.info.render.calls, tris: P.renderer.info.render.triangles }); P.renderer.info.autoReset = true
  }
  rows.sort((a, b) => b.calls - a.calls).slice(0, 5)
  ```
- **Accessibility**: Lighthouse user flow over the menu screens (Chrome DevTools → Lighthouse → "Timespan" / "Snapshot" for each screen, or the Lighthouse Node API).
- **Offline**: `npm run package:share` (and `:lite`) runs every §8 check itself, from an unzipped copy, with off-machine requests blocked. By hand: unzip, turn Wi-Fi off (or unplug), double-click the launcher. (DevTools' "Offline" mode won't do: it blocks the local server too.)
