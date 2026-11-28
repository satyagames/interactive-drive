# Pursuit Arena — QA checklist

Run before every hand-over. Status as of **2026-11-28, commit `08dbea9`** (S5 of
`docs/pursuit-arena/14-share-handover-prompt.md`). Re-measured that day: §1 (build, content:check, probe:feel, the two
test scripts), the badge, nav and audio tests (§3, §4), §7 and §8. F0 of doc 15 (same day, HEAD `3ad0f0f`, app code
unchanged since `08dbea9`) re-ran probe:feel, content:check and the nav test (67/68) and added the S6 Windows rows and the
human checks in §8. Every other row says when its evidence is from.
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
| `npm run build` | ✅ | 2026-11-28: passes; JS bundle 3,943 kB (gzip 1,427 kB) |
| `npm run content:check` | ✅ | 2026-11-28: 43 content nodes valid; 23 still placeholder (expected until content arrives) |
| `npm run probe:feel` (car feel vs the reference) | ✅ | 2026-11-28: all feel targets within tolerance |
| `npm run test:serve` (both offline servers, parity) | ✅ | 2026-11-28: 56/56 on each, identical answers |
| `npm run test:privacy` (the privacy scan on synthetic data) | ✅ | 2026-11-28: 12/12 |
| `npm run art:build` (gen → polish → validate → export → cart) | ✅ | LD-C (2026-11-13): all budgets pass; 43/43 content areas |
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
| All 22 badges earnable through the real detection paths | ✅ | `runGameTest` (dev build, 2026-11-28): 22/22 (17 + 5 exhibit badges), 11 stamps, 5,950 XP, rank Pursuit Legend |
| Progress persists; two-step reset | ✅ | Verified in Phase 6; this run backed up and restored a store across reloads |
| Deadline Dash start → finish | ✅ | Covered by the badge test (Deadline Hero) |
| Props settle and sleep, nothing falls through the floor | ✅ | Phase 7: every district visited, all props asleep within 3 s, none below the floor |

## 4. Inputs

| Check | Status | Evidence |
|---|---|---|
| Keyboard driving: W/↑, S, A/D, Shift, Space, Ctrl | ✅ | Held keys: forward 13.7 m/s, reverse −14.1, steer ±0.53, boost, brake |
| Keyboard actions: C, H, R, P, M, Esc, Enter | ✅ | Real key presses: camera toggles, horn hop (5.9 m/s up), respawn to nearest spawn, Passport opens, mute toggles, menu opens, Enter on Start starts |
| Map look: drag, `Alt` + arrows, minimap click, `O` overview, `F` / double-click / Back to car chip | ✅ | Nav test (dev build, **Debug → Run nav test**, 2026-11-28): every B and E row passes through synthetic pointer and key events; a hand check with a real mouse, trackpad and phone is still owed (doc 11 playtest list) |
| Nav test, all rows | ❌ | 2026-11-28: 67 of 68 pass. **F7:toolkit** fails twice in a row: after Enter on the Toolkit reset pad, all 24 props scatter, drop in and sleep, but one ends 2.217 m from home (limit < 0.05 m; F7:rnr passes, 10 props, 0 m). **Dev** |
| Map look never starts on the HUD, the minimap or the joystick; joystick thumb is not a pinch finger | ✅ | Nav test E1–E5 (touch pad forced on, synthetic touch pointers). Real-device pass **QA-Android / QA-Mac** |
| Sound rules: engine progress, screech limit, impact table, 12-voice clipping, `M`, hidden-tab mute | ✅ | Audio test (dev build, **Debug → Run audio test**, 2026-11-28): 22 of 22 (R2: offline render peak 0.81). A listening pass by a person is still owed |
| Gamepad (standard mapping) | ⚠️ | Software stand-in only (no physical pad here): RT drives, stick steers, X boost, B brake, Y camera, D-pad up Passport, Menu opens menu. Physical-pad pass **QA-Mac / QA-Android** (any pad) |
| Gamepad can navigate the menu | ❌ | The menu opens, but focus can't be moved with the pad. **Dev** (focus-navigation layer) |
| Touch: joystick, buttons, menu, panels at phone size | ✅ | 375 × 812 emulation: the joystick drags the car forward, respawn tap works, the Menu button opens the menu; Phase 9 checked 360 px |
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
| Lighthouse accessibility ≥ 95 on the menu screens | ✅ | 100 on all ten steps (load, Start, menu + 4 views, Passport, Sound, a station panel with a feed) at 1280 px; Phase 9: 100 at 360 px |
| Full keyboard operation | ✅ | Phase 9 keyboard paths; focus returns to the game canvas after closing menu screens |
| Reduced motion | ✅ | Edge with `prefers-reduced-motion: reduce`: boots, no errors; Phase 7 checks (no camera kick, no speed lines, less confetti) |
| `aria-live` announcements (stamps, badges, mute) | ✅ | Toasts region + announcer (Phases 6, 8) |
| Screen-reader pass (NVDA / VoiceOver) | ⏳ | **QA-Mac** (VoiceOver), **Dev** (NVDA) |

## 7. Performance budgets (rule 5)

Limits are CLAUDE.md rule 5: first load < 10 MB, < 150 draw calls and < 250k triangles in view. The release owner
confirmed on 2026-11-28 that these are the rule (doc 14's "≤ 5 MB, < 100" is not). Measured 2026-11-28 on commit
`08dbea9`.

| Check | Status | Current vs limit | Evidence |
|---|---|---|---|
| First load (everything fetched before Start can be pressed) | ✅ | **8.74 MB** raw (4.74 MB gzipped, 54 files) vs < 10 MB | Full package served by `serve.mjs`, headless Chrome, cache off, bytes per file from the CDP network log. The outer ring now finishes streaming before Start appears (Phase 10: 7.8 MB, then 1.2 MB after). Station pictures and PDFs load only when opened. The offline servers don't compress, so raw is what a recipient's browser reads. Largest: JS bundle 3.94 MB, HQ AO bake 0.44 MB, Draco decoder 0.29 MB |
| Draw calls in view, worst of 101 positions | ❌ | **175** (median 138) vs < 150; 27 of 101 positions at 150 or more | Dev build, High tier, 1024 × 768, every district revealed, the car placed on a 22 m grid within 125 m of the centre, camera recentred, one `renderer.render(scene, camera)` per position (post-processing passes not counted). Worst at (44, 44): world 129, car 20, exhibits 12, area triggers 7, the rest 7. Phase 11: worst 117; LD-C (13 views): 142. **Dev** |
| Triangles in view, worst of 101 | ✅ | 116k (median 105k) vs < 250k | Same sweep |
| VFX < 1 ms, no GC spikes > 2 ms | ✅ | — | Phase 7 measurements (not re-run) |
| Dynamic bodies sleep when idle | ✅ | — | Phase 7 (not re-run); see the F7:toolkit row in §4 |
| 60 fps on the 2020 integrated-GPU laptop | ⏳ | — | **QA-laptop** (§5) |

## 8. Offline share package

Packages from commit `08dbea9`, 2026-11-28 (S3 of doc 14). Everything below except the last four rows comes from the
packager's own report (`share/<variant>/package-report.txt`), which reruns all of it on every package.

| Check | Status | Evidence |
|---|---|---|
| One command makes a gated package | ✅ | `npm run package:share`: clean tree, content:check, probe:feel, audience `internal`, build, privacy:scan, zip read-back, smoke test all ok. `pursuit-arena-share-20261128-08dbea9.zip`, 16.6 MB (21.7 MB unzipped, 127 files), SHA-256 `3f0b4452256fca77c8133da5023e429b6d908c6769512e2f5db9393c458ca826`, 69 s |
| Lite package | ✅ | `npm run package:share:lite`: every PDF left out (release owner, 2026-11-28). `pursuit-arena-share-lite-20261128-08dbea9.zip`, 6.9 MB (aim < 8 MB), 108 files, SHA-256 `ed3dff68b746405149de5232056bf34cf96d05b5a048198d3fba7a3b5cb935d0`, 60 s. Its PDF links read "not included in this copy" |
| Each gate stops a bad package | ✅ | S3, deliberately broken one at a time: uncommitted changes, a seed station without a title, an email address in a planted PDF's link, `.webp` served as octet-stream. Each printed `FAILED at "<gate>"` with the reason and wrote no zip |
| Zip is intact (independent reader) | ✅ | Python `zipfile`: 129 entries, every CRC and size matches, all under one folder `PursuitArena/`, UTF-8 names, `Start Pursuit Arena.command` mode 755. The unzipped copy matches `MANIFEST.sha256` (127 files) |
| Runs offline from an unzipped copy | ✅ | Unzipped into a temp folder whose path has a space. `serve.py` and `serve.mjs` `--selftest` 56/56 each; headless Chrome through each with every off-machine request blocked: Start button after 844–968 ms, 10 s drive, Credits stamp "Build 08dbea9 · 2026-11-28", five station panels, a PDF opens in the browser (not downloaded). 0 off-machine requests, 0 console errors, 0 HTTP errors, every Content-Type as expected. 30/30 checks per package |
| Privacy | ✅ | `privacy:scan` of exactly what ships: full 70 approved, 0 other; lite 9 approved, 0 other. `READ ME FIRST.txt` and `BUILD-INFO.txt` say INTERNAL, "please don't forward". Decisions: `docs/memory/privacy-status.md` |
| Recipient instructions | ✅ | `READ ME FIRST.txt` (one screen): unzip first, which file to double-click on Windows / Mac, Gatekeeper and SmartScreen, missing Python/Node, how to stop, phones can't open it |
| Windows: extract into a path with spaces, run the `.bat` (S6, 2026-11-28, F0) | ✅ | Both `08dbea9` zips extracted with PowerShell `Expand-Archive` into `…\scratchpad\S6 Test Folder ü\{full,lite}` (full 1.5 s, 129 files; lite 0.8 s, 110 files); the real `Start Pursuit Arena.bat` run through `cmd /c` with PATH limited per case. **(a) Python only** (Python 3.11.7): `Pursuit Arena is running at http://127.0.0.1:54381/` after 703 ms. **(b) Node only** (v24.22.0, lite copy): URL after 263 ms; Start, world renders, 0 console errors. **(c) neither**: the "Could not start Pursuit Arena … neither Python 3 nor Node.js … python.org / nodejs.org" box, then `pause`. **(d) Store stub** (a stand-in `python.exe`/`py.exe` that prints the Store message and exits 9009, as the real stub does): alone → the same clear box as (c); with Node on PATH → falls through to Node, URL after 238 ms. Not covered: Explorer's own Extract All and a real double-click (see the next row) |
| Windows: Explorer *Extract All* + a real double-click; browser opens by itself; SmartScreen box | ⏳ | **Owner** (this PC, 2 min): the automated run can't see the default browser open or the SmartScreen prompt |
| Cold start, launcher to first interactive frame (Start enabled) | ✅ | This PC, warm disk, page timed in a same-origin iframe: launcher → URL 238–703 ms (Node fastest); page → Start enabled, first load per origin **798 ms** (Node, full), 577 ms (Python, full), 319 ms (Node, lite), repeats 263–375 ms. About **1–1.5 s** from launch to a usable Start, plus the browser's own start-up (not measured) |
| Mac launcher and Safari on a real Mac | ⏳ | **QA-Mac**: unzip, double-click `Start Pursuit Arena.command` (first time: right-click → Open, it's unsigned) |
| Firefox | ⏳ | **QA-Mac** or **Dev** (not installed here) |
| Phones and tablets | n/a | By design: the server listens on this computer only. `READ ME FIRST.txt` says so; phone testing uses the dev or hosted route (§4, §5) |

### Human checks owed (F0, 2026-11-28)
Things no script here can prove; each needs a person at a real device.

| Check | Owner | What to do | Status |
|---|---|---|---|
| Mac `.command` launcher + Safari | QA-Mac | Unzip on a Mac, double-click `Start Pursuit Arena.command` (first time: right-click → Open); drive a lap in Safari, open three panels and a PDF | ⏳ |
| Firefox | QA-Mac or Dev | Same lap in Firefox (not installed on the dev PC) | ⏳ |
| Map drag with real hardware | Owner / QA | Drag-to-pan (R1) with a real mouse, a trackpad and a phone finger (dev or hosted route): the grabbed point stays under the pointer, no pan starts on the HUD, minimap, panels or joystick, `F` re-centres | ⏳ |
| Listening pass, R2 audio | Owner | 5 min with headphones: engine rise/fall with speed and boost, tyre screech on hard starts and handbrake (at most once per 5 s), nothing clips or drones | ⏳ |
| Hand playtest, R1 | Owner | 10 min of normal play: respawn, district reveals, prop resets, Deadline Dash countdown, menu pause/resume, tab away and back, chase camera; watch for streaks, jumps or stutter | ⏳ |
| Windows Explorer double-click | Owner | See §8 row above | ⏳ |

## Open items (owners)

1. **COE content**: all station content, images, timeline years, leader welcome + photo, feeds.
2. **Brand**: approved logo, self-hosted fonts, confirmed palette (including the five Phase 10 matcap colours).
3. **QA-laptop**: frame rate on the target laptop, per quality tier.
4. **QA-Mac**: Safari, iOS Safari, VoiceOver, the Mac launcher, real touch.
5. **QA-Android**: Android Chrome, real touch.
6. **Dev**: draw calls over the 150 budget (worst 175, §7); the Toolkit reset pad leaves a prop 2.2 m off home (nav test F7:toolkit, §4); gamepad menu navigation; KTX2 textures once `toktx` is installed (JPEG bakes are within budget meanwhile); Firefox pass; NVDA pass; real audio files (`public/audio/MANIFEST.md`) once supplied.
7. **Dev + COE**: the placeholder theme and sounds are synthesised; replace with commissioned audio (`CREDITS.md` logs each file).
8. ~~**Release owner**: confirm the GitHub repository is private~~: confirmed private, history fine (owner, 2026-11-28; `docs/memory/privacy-status.md`).
9. **Owner**: the human checks under §8 (Explorer double-click, map drag on real hardware, R2 listening pass, R1 playtest); S6's automated Windows rows are done (F0).

## Re-running

- **Content**: `npm run content:check`.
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
