# Pursuit Arena

A drive-around 3D world celebrating **10 years of the Deloitte USI Pursuits
COE**. You drive a small anniversary cart around a stylised arena: the
Pursuits HQ, six team territories and five pillar districts. Driving into a
glowing square opens a station about that team or programme. A Passport,
collectibles, the Deadline Dash time trial, mini-games and badges sit on top.

Driving feel, camera and world interaction follow Bruno Simon's 2019 folio,
reimplemented from scratch. The map, story, content, models, effects and
sounds are this project's own. Three.js renders, Rapier (wasm) does the
physics, Vite builds. Everything is self-contained: no CDN, no runtime
network calls, and it runs offline from a zip (**Sharing without hosting**).

- Team content is edited without touching code: **Updating the content**.
- Release status and open items: **[docs/pursuit-arena/QA-checklist.md](docs/pursuit-arena/QA-checklist.md)**.
- What is still a stand-in until the team supplies it (content, brand
  assets, audio): **What's placeholder**.

## Running it

```bash
npm install
npm run dev        # dev server at http://localhost:5173
npm run build      # static output in dist/
npm run preview    # serve the built dist/ at http://localhost:4173
npm run serve:dist # same thing, spelled out for anyone just here to demo it
npm run probe:feel # arcade car vs docs/pursuit-arena/07-feel-targets.md (Node, no browser)
npm run probe:colliders # headless Chrome: car into every landmark, roads, arena edge, prop drops, area edges (--quick for a smoke run)
npm run content:check # validate content/*.json against their schemas
npm run verify        # the whole gate: checks, build, browser tests, budgets -> one pass/fail table (--quick: pre-push)
npm run docs:check    # docs: relative links, numbered-doc H1s, the docs index, CLAUDE.md = GEMINI.md
npm run assets:manifest # regenerate the asset table in docs/memory/assets.md (after art:build)
npm run content:exhibits # rebuild the seed's `exhibits` from docs/content-backup/data (after a site re-import)
npm run test:serve # both offline servers' self-tests, and that they answer identically
npm run privacy:scan # emails, phone numbers and listed names in dist/ vs tools/privacy/allowlist.json (needs pdftotext)
npm run test:privacy # the scan against synthetic fixtures
```

On Windows the dev server **polls** for file changes (`vite.config.js`):
the native watcher there could miss the second of two quick saves and keep
serving a half-edited module. Polling picks up every edit in ~0.2 s at about
0.3% of a core while idle. Force it with `VITE_WATCH_POLL=1` (or off with
`VITE_WATCH_POLL=0`) on any platform; restart `npm run dev` after changing it.

`dist/` is a fully static, self-contained bundle — no CDN scripts, no fonts,
no analytics, no calls out to the internet at all, so it runs the same with
the network off. It still has to be **served over HTTP**, not opened as a
`file://` path — ES modules are blocked on `file://`. Any static file server
works, e.g. `npx serve dist`; `vite.config.js` sets `base: './'`, so it can
live under any sub-path. To hand `dist/` to someone else as a self-contained,
double-click-to-run folder instead of hosting it, see **Sharing without
hosting** below.

## Sharing without hosting

```bash
npm run package:share        # -> pursuit-arena-share-<yyyymmdd>-<shortsha>.zip (every document)
npm run package:share:lite   # -> pursuit-arena-share-lite-<yyyymmdd>-<shortsha>.zip (no PDFs)
npm run package:clean        # removes share/ and every pursuit-arena-share*.zip
```

This builds fresh, then packages the build so a non-technical recipient can
run it on their own computer with one double-click. A zip is only written if
every gate passes, in this order: a clean git tree (or `-- --allow-dirty`,
which stamps the package DIRTY), `content:check`, `probe:feel`, the
allow-list's audience being `internal`, the build, `privacy:scan` of exactly
what ships, a read-back of the zip with Python's `zipfile` (CRC, size, mode,
one top folder), and a smoke test on a copy unzipped into a temp folder whose
path has a space: both servers' `--selftest`, then headless Chrome (or Edge;
`CHROME_BIN` to choose) through each server with every off-machine request
blocked (boot, Start, drive 10 s, the Credits stamp, five station panels, one
PDF), failing on any console error, HTTP error, off-machine request or wrong
Content-Type ([`scripts/share-smoke.mjs`](scripts/share-smoke.mjs)). The first
failure stops it with a one-line reason and no zip. The report (sizes, the
zip's SHA-256, every gate and check) is printed and kept in
`share/<variant>/package-report.txt`. It takes about 70 s and needs Python 3,
Chrome or Edge, and `pdftotext` (for the privacy scan) on this machine. No hosting, no internet,
no terminal. `dist/` alone isn't enough: the page loads ES modules and
fetches its 3D files, which browsers refuse from a bare `file://` page, so a
*local* server is still needed. The package brings its own:

- **`share/<variant>/PursuitArena/`**: the built site plus
  [`Start Pursuit Arena.bat`](scripts/launchers/Start%20Pursuit%20Arena.bat)
  (Windows) and
  [`Start Pursuit Arena.command`](scripts/launchers/Start%20Pursuit%20Arena.command)
  (macOS). Each starts one of two tiny bundled servers,
  [`serve.py`](scripts/launchers/serve.py) (Python 3) or
  [`serve.mjs`](scripts/launchers/serve.mjs) (Node.js). Neither needs any
  packages; both serve the folder on `127.0.0.1` (this computer only) on a
  free port and open the browser. Nothing is downloaded and nothing is
  exposed to the network. They behave identically: the same fixed MIME table
  (including `.webp`, `.pdf`, fonts, `.ktx2` and audio), `nosniff` and
  `no-cache` on every answer (a reload never shows an old build), GET/HEAD
  and single byte ranges, 400 for malformed URLs, 403 for anything that tries
  to leave the folder, and no folder listings. If the browser can't be opened
  the window prints the address to open. `--selftest` on either checks it
  against sample files; `npm run test:serve` runs both and diffs them.
- **Stamps**: `READ ME FIRST.txt` for the recipient (one screen, from
  [`scripts/launchers/READ ME FIRST.txt`](scripts/launchers/READ%20ME%20FIRST.txt)),
  `BUILD-INFO.txt` (INTERNAL, version, date, commit, dirty flag, file count,
  size, left-out files), `MANIFEST.sha256` (every file; `sha256sum -c`), and
  `build-info.json`, which the app reads to show "Build <commit> · <date>" on
  the Credits screen and, in a lite copy, to turn links to left-out documents
  into "not included in this copy, ask the Pursuits team".
- **`pursuit-arena-share-<yyyymmdd>-<shortsha>.zip`**: that folder zipped
  with one top-level folder, `PursuitArena/`, ready to attach or drop in
  a shared folder. The name says which build it is: the date and the commit,
  plus `-dirty` if there were uncommitted changes (e.g.
  `pursuit-arena-share-20261128-56a4ad1.zip`; `-lite-` for the lite one).
  Each run removes the older zip of its variant first, so there is only ever
  one of each. It's written by the script itself, so it works on Windows
  too, and records the Mac launcher as executable.

**What to tell the recipient:**

It's for internal review only (`docs/memory/privacy-status.md`); the READ ME and
BUILD-INFO say so.

1. Unzip the `pursuit-arena-share-….zip` anywhere and open `PursuitArena/`
   (`READ ME FIRST.txt` repeats these steps).
2. Double-click **Start Pursuit Arena** (`.bat` on Windows, `.command` on
   Mac). A small window opens and the arena opens in the browser a moment
   later.
3. To stop it, close that window.

The launchers *try* Python 3 (then, on Windows, the `py` launcher) and then
Node.js, rather than just looking for them. On Windows, `python` is often a
Microsoft Store placeholder that can't run anything, and on a fresh Mac
`python3` only offers to install developer tools. If neither works, the
window says so in plain English, with links to install one.

**macOS Gatekeeper**: a downloaded `.command` may be refused the first time
("unidentified developer"). Right-click it, choose **Open** once, and
double-clicking works from then on.

## Updating the content

The Pursuits team edits the arena's content (station text, pictures, links,
the timeline, birthdays, service awards, events, "What's new") in
`content/arena.seed.json`, without touching code. Interface wording is in
`content/ui.json`. See **[docs/content-editing-guide.md](docs/content-editing-guide.md)**;
then `npm run content:check` and `npm run package:share`.

Release QA is in **[docs/pursuit-arena/QA-checklist.md](docs/pursuit-arena/QA-checklist.md)**:
what was tested, how, and what's still open, with owners.

## Controls

| | Keyboard | Gamepad (standard layout) | Touch |
|---|---|---|---|
| Accelerate | `W` / `↑` | RT / R2 | push the joystick where you want to go |
| Steer | `A` `D` / `←` `→` | left stick | (the joystick steers towards its direction) |
| Reverse | `S` / `↓` | LT / L2 | ▼ |
| Brake | `Space` / `Ctrl` | B / ○ | ■ |
| Boost | `Shift` | X / □ (hold) | » |
| Handbrake drift | `Q` | RB / R1 | — |
| Horn (the car hops) | `H` | LB / L1 | — |
| Interact | `Enter` / `E` | A / ✕ | ↵ |
| Open what you point at | click it (hover shows what it is) · `Tab` to **Things in view**, then `Enter` | — | tap it · press and hold to see what it is |
| Switch camera (iso / chase) | `C` | Y / △ | — |
| Respawn at the nearest spawn | `R` | View / Share | ⟲ |
| Zoom | mouse wheel | — | pinch |
| Look around the map | drag with the mouse · `Alt` + arrow keys · click the minimap | — | drag one finger · tap the minimap |
| Back to the car | `F` · double-click the floor · the **Back to car** chip · just drive | drive | double-tap the floor · **Back to car** |
| Overview of the whole arena | `O` (again to return) | — | pinch out |
| Mute · Passport · Menu | `M` · `P` · `Esc` | — · D-pad up · Menu | Menu button |

**Hover and click** (doc 16 V7, `src/world/pointer.js`): station pads, exhibits
(boards, frames, covers, signpost arms, team walls, reset pads), the floor arrows
at the Deadline Loop and the mascots light up under the mouse, with a tooltip and
a soft tick; a click does what driving there and pressing Enter does (a floor
arrow looks down its spoke; a mascot waves and speaks). A click is a press under
6 px and 250 ms; anything longer is a drag. Nothing reacts through the HUD,
minimap or panels, during the opening or with the menu open. Tunables in
`settings.pointer` (`#debug` → Iso camera → Hover & click, where the optional
click-to-nudge for light props lives, off by default).

Nothing moves until **Start** (which also turns the sound on). `M` mutes
everything; Esc closes the topmost panel, and with nothing open it opens the
**menu** (Resume · Explore mode · Passport & badges · Controls · Audio ·
Graphics · Reset progress · Credits), which pauses the game. In the `sim`
preset (`?vehicle=sim`) `Space` keeps its old handbrake role.

The touch joystick works like the 2019 reference: point it in a screen
direction and the car turns and drives that way, whatever the camera. The touch
pad appears automatically on coarse-pointer devices, and can be forced on for
desktop testing from **Debug → force touch pad** (with `#debug`).

The default **iso** camera is the reference's: fixed south-east view, 32° down,
40° FOV, easing after the car without ever rotating; it opens with a short
dolly-out while the car drops in (skipped under reduced motion).

## Layout

```
index.html            markup for the canvas, HUD and touch pad
vite.config.js
content/
  arena.seed.json     all arena content (see Content)
  ui.json             all interface copy
  *.schema.json       rules for both (npm run content:check)
blender/
  scripts/              arena + cart generators, polish (bevel/LOD/AO), validate, export (npm run art:*)
  kit/, districts/      generated arena .blend files (edit the generators)
  vehicle/cart.blend    the generated anniversary cart (npm run art:cart)
  characters/mascots.blend  Percy and the blob family (npm run art:mascots)
  scene.blend           the prototype car (?vehicle=sim); "World" is the retired prototype lot
  vehicle_details.py    adds the car's lamps + tail lip (idempotent)
  bevel.py              rounds every visible edge, destructively (idempotent)
  bake_ao.py            headless Cycles bake -> public/textures/bake/*.png
  export.py             headless re-export -> public/models/*.glb
                        (those four run in that order -- see Art pipeline)
tools/
  generate-matcaps.mjs  the colour palette + the matcaps it bakes it into
  feel-probe.mjs        npm run probe:feel -- runs src/debug/feelProbe.js in Node
  collider-probe.mjs    npm run probe:colliders -- Vite + headless Chrome, runs src/debug/colliderProbe.js
  lib/cdp.mjs           minimal DevTools-protocol client for the headless probes
  blender.mjs           npm run art:* -- the headless arena pipeline
  content-check.mjs     npm run content:check -- schema + image-path checks
  site-export/          the 2D-site importer (Python) + build-exhibits.mjs (npm run content:exhibits)
scripts/
  package-share.mjs    npm run package:share[:lite] -> gates, stamps, pursuit-arena-share[-lite]-<date>-<sha>.zip (own zip writer)
  share-smoke.mjs      the package's smoke test (servers' self-tests + headless browser through each)
  launchers/           the double-click launchers + serve.py / serve.mjs it
                        copies into share/ -- see Sharing without hosting
docs/
  blender-conventions.md   naming convention, axis notes, export settings
public/
  models/             cart.glb, mascots.glb, kit.glb, district_*.glb, arena.manifest.json (vehicle.glb: sim preset)
  textures/
    matcaps/          generated matcap spheres (tools/generate-matcaps.mjs)
    bake/             AO bakes: district_*.jpg (art:polish), cart-ao.jpg (art:cart)
  draco/              Draco decoder, copied from three's examples/jsm/libs
  content/
    placeholder.svg   stand-in image for every content entry still marked placeholder
src/
  boot.js             the page's entry (3 kB): stylesheet, then main.js and Rapier
                      once the start screen has painted
  main.js             bootstrap + the per-frame loop; the only file that
                      knows about every other module
  config.js           ALL tunables (see below)
  styles.css
  core/
    renderer.js       WebGLRenderer, scene, camera, resize handling
    physics.js        Rapier wasm init + fixed-timestep accumulator
    rapierLoader.js   fetches Rapier's chunk (started early by boot.js)
    loop.js           requestAnimationFrame with a clamped delta
    gltf.js           shared GLTFLoader + DRACOLoader
  render/
    materials.js      matcap material library + the baked-AO shader patch
    sky.js            vertical-gradient sky dome + the scene's distance fog
    shadowBlob.js     raycast contact shadow under the car
    blobShadows.js    instanced floor blobs for props (sun offset, height fade)
    floorGradient.js  world-space 4-corner floor colour + fade into the fog
    post.js           EffectComposer chain (bloom, vignette, output)
  audio/
    index.js          sound: the AudioContext (first gesture only), levels, mute, prefs
    mixer.js          Music / SFX / Ambience -> Master -> limiter -> meter
    synth.js          placeholder synthesis helpers + the 12-voice limiter
    carSoundModel.js  the rules, no AudioContext: engine progress, screech trigger, impact table
    engine.js         engine layers (driven by the progress value), turbo, road, skid, thud, screech
    sounds.js         event one-shots: impacts by class (settings.audio.impacts), chimes, stamp, Dash, horn
    ambience.js       positional ambiences on the sfx_ empties
    music.js          the theme's four stems, unlocked by passport stamps
  vfx/
    index.js          every doc 05 §2 effect, wired to game.events and the car
    particles.js      pooled instanced particles (one draw call per pool)
    atlas.js          the sprite atlas, drawn on a canvas at boot
    ribbon.js         skid marks + paint trail (ring buffer, shader fade)
    speedLines.js     boost streaks in clip space
    fireworks.js      GPU firework shells ("10" and dots)
    stamp.js          passport stamp slam, ink splash, light pillar
    portal.js         Submission Portal energy disc
    floaters.js       "+N XP" labels over pickups (DOM, aria-hidden)
  world/
    world.js          loads the arena manifest + district GLBs, sorts nodes
                      by prefix, merges statics, streams the outer ring
    colliders.js      collision_ proxy -> Rapier collider (box/_cyl/_sph)
    kitInstances.js   kit.glb pieces as InstancedMesh (+ their colliders)
    dynamicProps.js   dyn_ props: sleeping Rapier compounds, instanced
    areas.js          Enter areas: border fill, ENTER hint, hold-to-open
    reveal.js         district reveals + the opening's drops (the "10", then the title in reading order)
    opening.js        the opening's timeline: full / short / reduced versions, skip, control-live (doc 16 V6)
    openingSigns.js   the opening's floor label at the gate and the painted controls
    pointer.js        hover and click things in the world: analytic target boxes, one pick a
                      frame at most, the shared hover brighten, tap / long press (doc 16 V7)
    floorArrows.js    the Deadline Loop floor arrows as "look there" click targets
    impacts.js        Rapier contact-force events -> `impact` events (VFX, SFX)
  game/
    index.js          composes the game layer; main.js feeds it world events
    events.js         the event bus VFX/SFX/UI subscribe to
    store.js          localStorage progress (versioned, try/catch, Reset)
    progression.js    XP, ranks, the 11-stamp passport, badges, skins
    collectibles.js   dots / golden dots / shuriken: bob, magnet, combo
    dash.js           Deadline Dash: chain, countdown, penalties, medals
    minigames.js      the 8 district mini-games
    achievements.js   driving badges + easter eggs
    exhibitBadges.js  the exhibit badges (rules: gamification.exhibitBadges)
  showcase/           Layer 2: exhibits shaped by the content (seed `exhibits`)
    index.js          builds each exhibit as its district loads; hotspots; checkPlacement()
    hotspots.js       "drive up, press Enter" for exhibits (station areas keep priority)
    labels.js         canvas atlases + the aRect label material
    builder.js        merged static pieces + colliders per exhibit
    frame.js          a district's local layout frame (twin of _common.py Frame)
    mascots.js        Percy + blob buddies (models/mascots.glb), speech bubble
    winsBoard.js, peopleWalls.js, rnr.js, memoryLane.js, newsstand.js,
    learningGarden.js, signposts.js, champions.js   one exhibit each
    morse.js          the beacon's Morse "10", shared by its light and its beeps
    triggers.js       enter/exit watcher for area_ and trigger_ volumes
    lighting.js       a single fallback ambient; matcaps need no lights
  content/
    model.js          arena seed -> one content tree (triggers, Explore, Passport)
    schema.js         small JSON Schema validator (dev + content:check only)
    ui.js             t() / applyUiStrings() for content/ui.json
    panel.js          station panel: drawer / bottom sheet
    explore.js        Explore mode list with camera fly-to
    progress.js       "N of 4 found" tracker behind the HUD indicator
  vehicle/
    vehicle.js        picks the preset (rebuild.vehicle.preset / ?vehicle=)
    arcadePhysics.js  'arcade2019' (default): Rapier vehicle controller + the
                      2019 reference control model, no rendering
    arcadeVehicle.js  its visuals: body, wheels, antenna, brake/reverse lights
    simVehicle.js     'sim': the original force-based raycast vehicle
  ui/
    screenFade.js     full-screen fade that hides respawn teleports
    startScreen.js    loading + Start over the warm floor (the audio unlock)
    hud.js            HUD corners: auto-hide after 4 s of driving, contextual hint
    minimap.js        compass / minimap, the next objective in words
    menu.js           the Esc menu: modal, pauses; Controls, Graphics, Reset, Credits
    gameHud.js        rank/XP/passport ring, counters, dash panel, toasts
    passportScreen.js the Passport (P): stamps, badges, records, skins, Reset
    soundPanel.js     Sound (Menu → Audio): mute + Master/Music/Effects/Ambience sliders
    pointerTip.js     the hover tooltip ("Click to open …")
    pointables.js     Things in view: Tab from the game to a button per object on screen
  camera/
    cameraRig.js      owns both cameras, routes to settings.cameraMode (C)
    isoFollowCamera.js  default: the reference's fixed-angle follow + zoom + intro
    chaseCamera.js    alternative: smoothed follow behind the car
  input/
    index.js          merges keyboard, gamepad and touch; per-frame actions
    keyboard.js
    gamepad.js        Gamepad API, standard mapping
    touch.js          joystick + hold/one-shot buttons
  debug/
    gui.js            lil-gui panel bound to config.js
    benchmark.js      GPU timing: post chain (benchmark.run) and VFX (benchmark.vfx)
    feelProbe.js      scripted feel test of the arcade car (#debug button)
    gameTest.js       #debug: earn every badge via the real detection paths
    navTest.js        #debug, dev builds only: interpolation, pan, zone angles, flicker sweep
    propStress.js     #debug: drop 300 physics props to check the blob budget
    physicsDebug.js   collider wireframe overlay
    fps.js            frame-rate readout in the HUD
```

## Where the tunables live

`src/config.js` holds three objects:

- **`settings`** — read live every step, so every value is safe to change from
  the lil-gui panel while driving. Grouped into `vehicle`, `arcade`,
  `suspension`, `body`, `camera` (chase), `cameraMode`, `isoCamera`, `floor`,
  `blobShadows`, `touch`, `gamepad`, `shadow` (car blob), `post`, `render`,
  `debug`.
- **`rebuild`** — structural values (chassis size, wheel positions, mass,
  spawn point, gravity, timestep). Changing these needs a respawn or a reload.
- **`rendering`** — which matcap and which AO bake each object gets, matched
  by object-name prefix. Changing these needs a reload.

The debug panel writes straight into `settings`. **Tuning I/O** can save the
current tune to `localStorage` (restored on the next load), reset to defaults,
or copy the whole thing as JSON to paste back into `config.js` once a feel is
worth keeping.

The panel (lil-gui) only exists with `#debug` in the URL (e.g.
`http://localhost:5173/#debug`), as in the reference; visitors never see it,
and a tune saved from it is only restored in `#debug` too. It opens in the
top-right corner on desktop —
click its **Tuning** title bar to collapse or expand it, or a folder's own
header to fold just that section. On a coarse-pointer (touch) device it
starts collapsed instead, since it would otherwise cover most of the screen;
tap the title bar to open it there too.

## How the vehicle works

There are two presets with the same public API, chosen at load
(`rebuild.vehicle.preset`, or `?vehicle=sim` in the URL; the debug panel has a
dropdown).

**`arcade2019` (default)** reproduces the feel of Bruno Simon's 2019 folio car
(numbers verified from its source in `docs/pursuit-arena/01-reference-analysis.md`).
It is Rapier's `DynamicRayCastVehicleController` with the reference's suspension
and tyre values, driven by its control model: constant rear-wheel drive force
that cuts out at a hard speed cap, Shift boost, all-wheel brake, a coast impulse
when no pedal is held, linear-rate steering, an off-centre kick that rights the
car after 1 s on its side, and a horn hop. All values in `settings.arcade` /
`rebuild.arcade` are in reference units and scaled by `rebuild.worldScale`
(1.6) per the rules in `docs/pursuit-arena/07-feel-targets.md` §3, which is also
what `npm run probe:feel` checks against (all within ±5% today).

**`sim`** is the original model, described below.

One dynamic box rigid body for the chassis. Each of the four wheels casts a ray
straight down from its anchor every physics step; a wheel that hits something
contributes three forces at the contact point:

1. **Suspension** — a spring/damper along the chassis up axis.
2. **Lateral grip** — an impulse cancelling sideways slip.
3. **Traction** — engine, brake and rolling drag along the wheel's forward axis.

Both tyre forces are clamped by a friction circle scaled by that wheel's own
suspension load, so an unloaded wheel (airborne, or the inside wheel of a hard
corner) simply stops gripping. An anti-roll bar flattens the car in corners, and
a self-righting torque applies while all four wheels are off the ground.

## Content

All copy lives in `content/`, never in code:

- **`arena.seed.json`** — the whole arena: HQ and its leader block, the RFP
  Gate, the 10-year timeline, six team territories, five pillar districts, their
  stations, feeds and gamification numbers. Anything with
  `"status": "placeholder"` shows a visible **Content coming soon** tag until the
  USI Pursuits COE team supplies it.
- **`ui.json`** — every interface string (HUD, panel, Explore menu, touch
  labels). Markup picks them up through `data-ui*` attributes: the
  `ui-strings-in-html` plugin in `vite.config.js` writes them into `index.html`
  when it is served or built (so the start screen paints before the app has
  loaded), and `applyUiStrings()` sets them again at start-up.
- **`*.schema.json`** — the rules for both. `npm run content:check` validates
  them (and checks that every image exists in `public/`); `npm run dev` does the
  same in the console on start-up. Neither ships in the production build.

`src/content/model.js` turns the seed into one tree, used in three places:
the `area_<id>` **Enter areas** in the world, the **Explore** menu (`Esc` or
the Explore button — every district and station as a keyboard-navigable list
that flies the camera there and opens it), and later the Passport. The station
panel (`src/content/panel.js`) is a right-hand drawer, or a bottom sheet on
narrow screens; it never pauses driving, and closes with its button, with
`Esc`, or a second after you drive out of the area that opened it.

**Enter areas** (`src/world/areas.js`): every station has a faint square on
the floor. Drive in and its border draws itself round in the district colour,
an **ENTER** hint (**TAP ↵** on touch) rises over it and screen readers hear
what's there; press `Enter` / `E` / gamepad A / the touch ↵ button, or just
stop for 1.5 s, and the station opens while a soft brake holds the car for a
moment. Timings live in `settings.areas`.

**Reveals and the opening** (`src/world/reveal.js`): districts appear as you
(or the Explore camera) approach — buildings scale in with a little
overshoot, props drop in as a wave from the centre, on a kinematic path so
walls and stacks land intact. **The opening** (`src/world/opening.js`, doc 16
V6, storyboard in `docs/pursuit-arena/lookdev/V6/`): "Loading…" then "Press
Enter / Tap to start" on the floor at the RFP Gate; on Start the world rises
from the gate, the golden "10" lands, PURSUIT then ARENA fall letter by letter,
the camera cranes down from a higher angle, the cart drops in, blinks and
honks, and at 3 s control is live with the controls painted beside the car and
a caption. Any key, click or tap before then skips to the end. A browser that
has seen it gets a 1.5 s version; reduced motion gets a fade. `?opening=full|
short|reduced` forces one; timings in `settings.opening`. Districts are not
hidden or animated under `prefers-reduced-motion`. Portal and dome rings turn
(`anim_` pieces); Idea Spark's bulbs hang on springs and the Culture balloons
float on tethers; every prop sleeps when idle and each district keeps at most
60 awake (`settings.props.awakeBudget`).

The HUD counter ("N / 43 visited") counts distinct stations opened.

## The game layer

`src/game/` implements doc 03, around one event bus (`game.events`) that
VFX, SFX and UI subscribe to:

- **Pursuit Passport** — one stamp per team territory and pillar (11): drive
  through the district's gateway *and* open one of its stations, in either
  order. All 11 fires the Decade Finale and the **Pursuit Legend** rank.
- **XP and ranks** — from `arena.seed.json → gamification` (stamp 100, first
  open 20, dot 5, golden 50, shuriken 75, badge 150); ranks Bid Rookie →
  Pursuit Legend.
- **Collectibles** — 100 dots, 10 golden Decade Dots, 8 hidden shuriken; they
  bob and spin, fly to the car within 2 m, and dots chain into combos.
- **Deadline Dash** — stop on the RFP Gate's start pad: 3-2-1 (car held),
  then a random Qualify → Write → Review → Submit chain with a compass and
  distance, +2 s per heavy collision, medals and a saved personal best.
- **Mini-games** — Chart Stack, Coin Run, Idea Spark, Pace Lap (with a ghost of
  your best lap), Paint Trail, Bridge Run, Strike a Win, Red Tape Wall; each
  watches the real props and car.
- **17 badges**, **easter eggs** (Konami code, 10 honks at HQ, 10 passes
  through the "0") and **skins** (Ninja, Golden Decade, Studio Paint-splash).
- **Passport screen** (`P` or its button) — stamps, badges, collectibles,
  records, skin choice, and a two-step **Reset progress**.

Progress lives in `localStorage` only (`src/game/store.js`); nothing leaves
the browser. Tunables are in `settings.collectibles` and `settings.game`; all
copy (badge names, toasts, Dash messages) in `content/ui.json`. With `#debug`,
**Debug → Run badge test** earns every badge through the real detection paths
and prints a pass/fail table (then use Reset progress).

## Effects

`src/vfx/` implements doc 05 §2. Effects listen to `game.events` (stamps,
pickups, XP, mini-games, the Dash, easter eggs, the finale) and to the car
(dust, skids, boost, landings); collisions arrive as `impact` events from
`src/world/impacts.js`, which turns Rapier contact forces into
`{ position, sfx, strength }` -- metal sparks, paper flutters, brick and wood
chip.

- **Pooled.** Two instanced particle pools (matte and emissive), one ribbon
  ring buffer, GPU fireworks: every buffer is sized at boot, nothing allocates
  per frame, and the whole lot is about six draw calls.
- **Selective bloom.** Matcap surfaces can't exceed 1.0, so emissives are drawn
  in HDR (`settings.vfx.emissive`) and the bloom threshold sits just above
  1.0 -- only they bloom, with correct occlusion and no second render pass.
- **Quality.** `?quality=medium` or `?quality=low` picks a `qualityTiers`
  preset at load (pixel ratio, AA, post on/off, VFX density); `#debug` has it
  live.
- **Reduced motion.** With `prefers-reduced-motion` (or
  `settings.vfx.reducedMotion = true`): no camera kick or shake, no speed
  lines, less confetti, fireworks without flashes.
- **Measuring.** `await __proto.benchmark.vfx()` (dev server) times the
  effects on the GPU and reports `vfx.update`'s CPU cost.

## Screens and HUD

`src/ui/` implements doc 05 §5:

- **Loading and Start.** Black, with the big "10" filling Deloitte green as
  files load, and "USI Pursuits COE · 10 Years" under it. **Start** takes
  focus; the world holds still until it's pressed, then the opening plays.
- **HUD corners.**
  - top left: the passport ring and rank
  - top right: collectibles and stations visited, and the **Menu** button
  - bottom centre: a contextual hint (how to drive, how to open the station
    you're in, a nudge to your first station)
  - bottom right: a compass / minimap turned to the camera, with district
    markers and the next objective written underneath
  After 4 s of driving (`settings.hud.idleHide`) the corners fade. A stop,
  any game event, the pointer or keyboard focus brings them back, and they
  stay in the accessibility tree throughout.
- **Menu (Esc).** A modal dialog that pauses the game:
  - Resume, Explore mode, Passport & badges
  - Controls: a table from `content/ui.json`
  - Audio: the Sound panel
  - Graphics: Low / Medium / High, applied live and remembered on this device
    (`?quality=` still overrides for one load)
  - Reset progress, with a confirm step
  - Credits: the team credits are marked "coming soon" until supplied
- **Accessibility.**
  - Every control is a native button, checkbox, radio or range, with a label
  - Focus is moved and returned deliberately, and Tab stays inside the menu
  - Stamps, badges and mute are announced through `aria-live` regions
  - Panels meet AA contrast
  - Reduced motion stops the map's pulse
  - No zoom lock in the viewport meta
  - Lighthouse accessibility scores 100 on the Start screen, the menu and each
    of its views, the Passport and Sound, at 1280 px and at 360 px

## Sound

`src/audio/` implements doc 05 §3 with Web Audio. **Nothing plays, and no
AudioContext exists, until the first click, tap or key press.**

- **Placeholder, all of it.** Every sound is synthesised (oscillators and
  filtered noise) until real files arrive. `public/audio/MANIFEST.md` lists
  each file needed, its format and where its licence should come from;
  `CREDITS.md` logs what is actually shipped. The Sound panel says so too.
- **Engine.** Three layers crossfaded by speed, pitch 0.8 → 1.8, louder and
  brighter with throttle, a turbo whine on boost, a skid from sideways slip,
  and a landing thud.
- **Events.** Impacts by `sfx` class (the same `impact` events the VFX use),
  pentatonic pickup chimes that climb with the combo, the stamp thunk and
  cheer, Dash beeps and the "submitted" fanfare, the two-tone horn, the
  beacon's Morse "10". At most 12 one-shots play at once; a limiter keeps
  the mix out of clipping.
- **Ambience.** Each `sfx_` empty doc 05 names (HQ, Studio, PACE, R&R,
  Culture, Innovation, L&D, plus arena wind) plays through a PannerNode
  when the car is in range.
- **Music.** An 8-bar placeholder theme in four stems. Keys, bass, drums and
  lead join at 0 / 2 / 5 / 8 stamps (`settings.audio.music.unlock`); it
  ducks under the station panel and the Passport.
- **Mixer.** `M` or the Sound button: mute, plus Master / Music / Effects /
  Ambience. The visitor's levels are kept in `localStorage`.

## Art pipeline

**The arena** is generated by Blender 5.x scripts in `blender/scripts/` from
`content/arena.seed.json` and the layout in docs/pursuit-arena/02, then
loaded per district by `src/world/world.js`:

```bash
npm run art:build      # generate -> polish -> validate -> export -> cart (each also on its own: art:gen, ...)
```

That writes `blender/{kit,districts}/*.blend`, `public/models/kit.glb`, one
`public/models/district_<id>.glb` per district (base + 14),
`public/models/arena.manifest.json`, and an AO bake per district in
`public/textures/bake/`. The **polish** pass (Phase 10) rounds every edge,
gives each landmark a cheaper `_LOD1` twin, and bakes ambient occlusion,
plus a soft sun shadow on the ground, so buildings sit on the floor. Validation fails the build on naming
errors, budget overruns, a content id without exactly one `area_`, or a
dynamic prop that would start inside static geometry. Set `BLENDER_BIN` (in
the environment or `.env.local`) if Blender isn't in the default install
location. Full details: `docs/blender-conventions.md`.

At runtime, static meshes merge per material per district, kit pieces (trees,
lamps, collectibles) and dynamic props are instanced, and every `dyn_` prop is
a sleeping Rapier compound body with a blob shadow. The core districts load
before the first frame; the outer ring streams in right after.

**The car** is the anniversary cart, generated like the arena:

```bash
npm run art:cart       # blender/scripts/gen_cart.py -> public/models/cart.glb + its AO
npm run art:mascots    # blender/scripts/gen_mascots.py -> public/models/mascots.glb (Percy + 5 buddies, <= 1.5k tris each)
```

It is a toy-like open-top buggy in Deloitte green with a white roll bar and
a "10" pennant on the spring antenna. It is modelled in the physics body's
own space and size, and the runtime reads its wheels, antenna and lamps by
node name (see `docs/blender-conventions.md`, "The anniversary cart").

**The prototype car** (the `?vehicle=sim` preset only) still comes from
`blender/scene.blend` (Vehicle collection), in four headless passes, in this order:

```bash
blender --background blender/scene.blend --python blender/vehicle_details.py
blender --background blender/scene.blend --python blender/bevel.py
blender --background blender/scene.blend --python blender/bake_ao.py
blender --background blender/scene.blend --python blender/export.py
```

The first two are idempotent and only need re-running when the geometry
changes; the last two always run as a pair (see **Shading**). `bevel.py` is
destructive and tags what it has already rounded so a second run can't round
it twice -- read its docstring before changing the widths.

- Axis convention is three.js-native: local **-Z forward, +X right, +Y up**.
- The glTF spec says assets face **+Z**, so the vehicle model gets a 180° yaw
  on load (`rebuild.model.yawOffset = Math.PI`, applied in both vehicle presets).
- `arcadeVehicle.js` loads `cart.glb` (`rebuild.cart`) and `simVehicle.js`
  loads `vehicle.glb` into the `chassis-visual` child group; nothing else
  about the physics, camera or input paths looks inside them.
- `world.js` loads the arena GLBs and classifies every node by name prefix
  (`collision_`, `dyn_`, `inst_`, `area_`, `trigger_`, `collect_`, `spawn_`,
  `sfx_`, or plain-visual) rather than a hardcoded layout table. See **`docs/blender-conventions.md`** for the full
  naming convention, the Blender <-> game axis conversion, and the export
  settings to keep consistent when new art replaces this blockout.

## Look

The art direction is "toy diorama": moulded-looking objects in flat, saturated
colour, sitting on a warm ground under a soft sky. Three things carry it, and
none of them is a new render pass -- it is all mesh, texture and one cheap
background shader.

**Bevels.** Every visible mesh gets a 3-segment rounded edge, applied into the
geometry by `blender/bevel.py` before the bake (2--8 cm depending on object
size; the table is in that script). This is the single change that stops the
scene reading as a collision blockout: a zero-radius edge is a thing only
software makes, and the bright sliver along a rounded one is most of what the
eye uses to read a solid object.

**Palette.** Eight colours, designed together, defined once in
`tools/generate-matcaps.mjs` and baked into the matcaps it generates:

| | hex | used by |
|---|---|---|
| Dune | `#DDA871` | ground |
| Ember | `#D2543C` | exhibit A, the car's nose bar and tail lip |
| Lagoon | `#2E9E8F` | exhibits B and D |
| Plum | `#8E4F9E` | exhibit C |
| Driftwood | `#9C7E62` | ramps, landing platform |
| Cobalt | `#2F6FB5` | vehicle hull |
| Espresso | `#332B29` | tyres, cabin glass |
| Ivory | `#F3E6CC` | headlamps, wheel hubs, sky horizon |

The arena adds five of its own (Phase 10, doc 04 §3): **brand-green**
`#86BC25` (the cart, the HQ beacon, the portal, the 10 monument), **gold**
`#E3B505` (coins, trophies, golden dots), **glass** `#A9CFDC` (the HQ tower,
the Innovation dome), **paper** `#F4F2EC` (the RFP Gate) and **red-tape**
`#C8102E` (the Toolkit). Confirm the brand values with the Deloitte guidelines
before release (doc 05 §1).

Nothing is fully saturated and nothing is neutral grey, which is what lets
eight hues read as one set. Cobalt is the only strong cool blue in the scene,
so the car never blends into the exhibits. Those hex values are the colour
each matcap renders *head-on* -- the generator inverts its own tone curve to
guarantee it, and prints a round-trip check per texture -- so they can be
verified by sampling the middle of the PNG rather than taken on trust. The
renderer's ACES tone mapping still sits on top at runtime, so on-screen pixels
read a little deeper than the table.

**Background.** A vertical gradient (pale cream at the horizon into apricot
overhead) on an inside-out sphere that follows the camera,
`src/render/sky.js`, with `scene.fog` matched to the horizon colour so the
240 m ground plane's far edge dissolves instead of ending in a line. It is a
dome rather than a CSS or screen-space gradient specifically so the horizon
stays put in the *world* when the car launches off a ramp.

To re-colour the whole prototype: edit the `PALETTE` table in
`tools/generate-matcaps.mjs` and the `rendering.sky` block in
`src/config.js`, then `node tools/generate-matcaps.mjs`. No shader, material
or Blender file is involved.

## Shading

There are no real-time lights. Every surface uses `MeshMatcapMaterial`, which
looks shading up from a pre-lit sphere texture by view-space normal, so the
whole scene costs about what unlit geometry costs. The matcaps are generated,
not vendored:

```bash
node tools/generate-matcaps.mjs     # -> public/textures/matcaps/*.png
```

Static geometry multiplies in a Blender bake on top of that, which is what
stops the boxes looking like they are hovering:

```bash
blender --background blender/scene.blend --python blender/bake_ao.py
blender --background blender/scene.blend --python blender/export.py
```

*(This section describes the prototype lot's bake. Its world is retired and
the arena has no bake yet -- per-district bakes return in the Phase 10 art
pass, built on the same approach.)*

The bake writes two textures (a 2048 for the ground, a 1024 atlas for the
props) and adds the `bake` UV layer that samples them; the export is what
carries that UV layer into the GLB, so the two always run as a pair. The
ground additionally gets a sun cast-shadow pass -- plain AO on a 240 m plane
is almost entirely hidden *under* the object casting it.

Both bakes are then pushed through a contrast curve (`ao ** 1.9`) before being
saved, and the ground's is blurred by ~3 texels. Physically correct AO next to
a box on an open plane is a very gentle ramp that reads as nothing at driving
distance; the curve is what turns it into a shadow you can see, and the blur
both removes the last of the sampling speckle and buys a softer penumbra far
more cheaply than more rays would. The props atlas is not blurred -- it is a
packed atlas, and a blur would drag each island across the gutter into its
neighbours -- so it gets 4x the samples instead. See `blender/bake_ao.py`.

The car gets a shadow blob instead: one ray cast straight down, one soft quad
on whatever it hits, scaled and faded by height. It follows ramps and platform
tops, not just the ground plane.

Post-processing is an `EffectComposer` chain with a vignette (on) and bloom
(off -- the scene has no pixels bright enough to bloom; see the note in
`config.js`). Every pass, and the composer's MSAA level, can be toggled live
from **Rendering** in the debug panel. `settings.post.enabled = false`
bypasses the composer completely, which is the honest baseline to measure
against: the chain costs roughly 2.4 ms per megapixel at 4x MSAA, far more
than the scene itself.

## What's placeholder

The arena, the cart, the game layer, effects and screens are built (Phases
0–10). What's still a stand-in waits on material only the team can supply;
docs/pursuit-arena/QA-checklist.md has the owners:

- **Content**: every station in `content/arena.seed.json` marked
  `"status": "placeholder"` shows a visible *Content coming soon* tag and the
  shared `placeholder.svg` until the USI Pursuits COE team supplies the real
  text and images (docs/content-editing-guide.md). The timeline years are
  `null` until confirmed, and the one birthday entry is a tagged sample.
- **Brand**: no Deloitte logo is shipped (only from an approved file, in
  `public/brand/`). Fonts are the system UI fonts until approved font files
  arrive. The palette (including the five arena matcaps) needs brand sign-off.
- **Audio**: every sound and the music are synthesised placeholders.
  `public/audio/MANIFEST.md` lists the files wanted; `CREDITS.md` logs what's
  shipped.
- **Team credits** in Menu → Credits read "to be supplied".
