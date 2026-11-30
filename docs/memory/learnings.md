# Learnings

- The Zoomforth export embeds all page data in `window.serverData` inside index.html (double-encoded JSON). Copy is in
  `tile_caption`, not `caption`; asset filenames and upload dates are in `assetsByIdent`. Section membership is NOT
  in the export (subpages loaded at runtime): only the home page is pre-rendered.
- Each person on the Our team page = a bio-PDF tile (its thumbnail is the "photo") + a text card. Bio thumbnails show
  personal details, so never use them as profile images.
- "CoP Profile | A&A / Tax / Advisory / Deloitte Private" in bio PDFs is the most reliable function signal. Shift 1/2
  tags mark the follow-the-sun Pursuits Design Studio. PACE = the agile, cross-functional pursuit team.
- In the linked-computer shell, files in connected folders cannot be deleted; write temp files to the system temp dir.
  The Windows node_modules cannot run vite in the Linux shell: build from a copy with its own `npm ci`.
- The iso camera has a fixed bearing (`settings.isoCamera.azimuth`), so floor text and standing plates should be
  oriented to it (`labels.js viewYaw`), not to the district frame, or they read sideways on screen.
- Pillar gateways sit right on the Outer Loop road: anything "in front of the gate" lands on the road. Place
  exhibits inside the plaza or check with `showcase.checkPlacement()` / a raycast sweep.
- Prop batches (`dynamicProps`) are never frustum-culled: keep per-prop triangle counts small when adding many.
- A hidden Browser pane pauses requestAnimationFrame: debug tests that await frames hang until the pane is shown.
- Shelf-packed atlases overflow fast when mixing wide headers and small tiles: pack headers first.
- Zoomforth: every section numbers its tiles 0..N; the cards created in one batch with (or just after) a team
  heading, filling that section's free positions, are that team. Several headings can share one section.
- Coplanar label quads z-fight at the iso camera distance: use polygonOffset on overlay materials, never mm lifts.
- Judge smoothness with synthetic uneven frames through `__proto.loop.step(dt)` (headless GPU is too slow for
  real-time tests); exclude camera-zone transitions from the measurement.
- Dev bundle with `__proto`: `NODE_ENV=development npx vite build --mode development`.
- Label lifts (12-40 mm) only z-fight at distance: sweep for flicker at max zoom as well as the default, and always
  run a control (depth offsets off) to prove the sweep can see fighting at all.
- A CV over a window still settling (the camera look-ahead, rate 3/s) measures the trend, not judder: use
  frame-to-frame differences for the camera.
- Synthetic `PointerEvent`s with `pointerId: 1, pointerType: 'mouse'` and `KeyboardEvent`s on `window` drive the
  real pan and key paths; with `post.render` stubbed the whole nav test runs in about 4 s.
- Rapier shape queries do not see colliders added since the last `world.step`: step before searching for clear
  spots right after districts stream in.
- A flicker "control" must plant a known coplanar pair; removing depth offsets proves nothing once depth
  precision is good. Identical coplanar quads do not fight: turn one so its depth rounds differently.
- Overlapping boxes of the same material still flicker: their AO bakes differ on the shared faces (HQ "1").
- Shell heredocs fail in this environment when the text has an odd number of apostrophes: write patch scripts
  with the Write tool instead.
- A key in `KEY_MAP` that should fire once must also be in `EDGE_ACTIONS`, or `input.consume` never sees it.
- The drive force is constant up to the speed cap, so forward acceleration cannot tell a launch from throttle
  re-applied at 50% speed (both about 21.7 m/s²): gate launch effects on speed as well.
- Handbrake slides at the normal cap only reach about 2.2 m/s sideways (6 to 8 at boost): thresholds for slide
  effects must be measured, not guessed.
- A requestAnimationFrame timestamp can be earlier than a `performance.now()` taken in an event handler just
  before it: clamp frame deltas at 0.
- Debug tests that respawn the car "where it was" must flatten y, or back-to-back runs stack the drop height.
- A trusted click (the browser tool's own click, not `element.click()`) is what unlocks the AudioContext;
  OfflineAudioContext renders the mixer chain with no gesture at all, which is how clipping is measured.
- Share servers (2026-11-28): Chrome shows `.webp` served as `application/octet-stream` because it sniffs images,
  and it still does with `nosniff` (S3 test: a planted wrong webp type left all 14 gallery images loading; `nosniff`
  only blocks scripts and styles). So a wrong image type is invisible by eye: only the smoke test's own expected-type
  table catches it, and a server's `--selftest` can't (it checks against its own table). Python's
  `SimpleHTTPRequestHandler` falls back to the OS registry on Windows (pdf right, webp wrong on 3.11), so its answers
  differ per machine: the servers now use only their own table. Headless Chrome downloads a PDF served as
  octet-stream instead of opening it, and its PDF viewer always asks for `/favicon.ico`.
- PDF privacy scans: `pdftotext` misses addresses that live only in link annotations (`mailto:`); 16 of 19 packaged
  PDFs have them. Decompress the streams (or read annotations) too. MSYS `pdftotext` can't open non-ASCII paths.
- Share package v2 (2026-11-28): a zip whose entries have no top folder scatters files on "Extract here", so every
  entry is under `PursuitArena/`. Python's `zipfile` is the independent reader (`testzip()` re-inflates and checks
  every CRC; `external_attr >> 16` is the Unix mode; `create_system == 3` means Unix). Node 22+ has `zlib.crc32`, so
  the packager no longer needs its own CRC table. A smoke test must treat a folder URL (`/`) as its index.html, or it
  reports a type for "no extension". JS written through a shell heredoc turned `'\n'` into a real newline inside
  a string; the packager's build gate caught it. Edits to code go through a file or the Edit tool, not a heredoc.
- Share packager (2026-11-28): one lite run hung for over 10 minutes inside `tools/privacy-scan.mjs` on the assembled
  folder; the same scan run by hand on the same folder took 1.8 s, and the rerun of the whole package took 60 s. Not
  reproduced, cause unknown. Every child step of the packager now has a 5-minute limit and fails with "stopped: no
  result after 300 s" instead of waiting forever.
- Launcher rehearsal (F0, 2026-11-28): to fake the Microsoft Store `python` stub, use an **.exe** (a 3-line C# file
  built with the .NET Framework `csc.exe` that prints the Store message and exits 9009). A `python.cmd` stand-in is
  wrong: a batch file that calls another `.cmd` without `call` never returns, so the launcher just stops. Running the
  `.bat` through `cmd /c` with PATH cut down per case covers the runtime matrix; it can't see the default browser
  open or SmartScreen, so those stay a human double-click.
- Timing a page from the in-app browser: `performance.now()` after a navigate includes the tool round-trip (it read
  5.9 s for a page that is ready in 0.8 s). Load the page in a same-origin iframe and poll from the parent instead.
  Wiping the running app's DOM to host that iframe throws a `null.style` TypeError from the old app: ignore it, and
  check console errors on a clean load only.
- Measuring in the desktop app (F1, 2026-11-28): when the session window is not on screen, the Browser pane runs as a
  background page and requestAnimationFrame fires about 2 times a second. Anything that waits a fixed time for the
  camera to follow (the QA draw-call sweep waits 250 ms) then renders the previous position's view. Wait until the
  camera has stopped moving instead, or measure in headless Chrome (`--use-angle=d3d11 --ignore-gpu-blocklist` gives
  the real GPU, the timer-query extension and ~85 fps).
- Per-object draw-call attribution: wrap `renderer.renderBufferDirect` on the instance, record `object` during one
  `renderer.render`, and group by the top two scene-graph names. It counts exactly what `renderer.info.render.calls`
  counts, including instanced batches.
- Bundle attribution without a dependency: build once with `--sourcemap --outDir <scratch>`, decode the VLQ mappings
  and sum generated bytes per source. Rapier's compat build is one 2.7 MB base64 string inside `rapier.mjs`.
- Three's FXAA pass prints ANGLE D3D11 warning X3595 at compile time (gradient in a loop); SMAA does not. So a
  "no console warnings" check must load every quality tier, not only the default.
- Canvas text metrics (V0, 2026-11-28): inside a `fillText` hook, `measureText('H').actualBoundingBoxAscent` came back
  at 0.43 × the font size for the atlas labels (real glyphs are 0.7 ×, checked by dumping the atlas). Use the parsed
  font size × 0.7 for cap height, or measure ink in the canvas, not the hook's metrics.
- Auditing the world at runtime (V0): districts are hidden until the car comes near and then scale in, so a script
  that teleports the car reads half-scaled or hidden geometry. Emulate `prefers-reduced-motion: reduce`
  (`Emulation.setEmulatedMedia`) and everything is shown at full size from the start.
- Rapier contact depth during an impact (V0): the car reaches 6 cm median, 37 cm max into a fixed collider for a step
  or two at 8–15.5 m/s before the solver pushes it out. A "penetration > 5 cm" check must look at sustained depth.
- `world.intersectionWithShape` with the car's own collider shape at y 0.9 always hits the 600 m ground box; pass a
  filter predicate that skips it (the ground collider sits at (0, -0.5, 0)).
- The live 2019 site runs headless (Chrome 158, `--autoplay-policy=no-user-gesture-required`); click the START label
  at its screen position, a click elsewhere does nothing. Howler throws a stack overflow without the autoplay flag.
- GPU A/B timing (V1, 2026-11-29): this machine's GPU changes clock state between sessions, and the same build read
  about 2× apart an hour later. Compare builds only as alternating pairs in one session: serve the old commit from a
  `git worktree` on a second port, with its own Vite `cacheDir` (a junctioned `node_modules` otherwise fights over
  `.vite`). Remove the junction with `cmd /c rmdir` before `git worktree remove`, so the real `node_modules` is never
  followed.
- three's FXAA warnings on ANGLE D3D11 (X3595 gradient in a loop, X4000 uninitialized return) go away with
  `textureLod(…, 0.0)` in `Sample()` and a single exit point in `ApplyFXAA`. See `src/render/fxaa.js`, which asserts
  the patch applied.
- Multiply-blended shadows without premultiplied alpha: `CustomBlending` with `DstColorFactor` / `ZeroFactor`, output
  `mix(1, colour, a)` with alpha 1, fog off and `toneMapped: false` (fog or tone mapping would bend the multiplier).
- A post pass that copies a reference's colour mix must mix in display gamma when it runs before `OutputPass`. A
  linear mix toward a pale colour at the same alpha reads much milkier.
- Scripted string edits can turn an escaped newline meant for a JS single-quoted string into a real line break, which
  breaks the module. Vite then serves a 500 for that file and the app never boots. `node --check` a copy of every
  touched file before loading the page.
- Weighted normals on shared mesh data (V2): a modifier can't be applied to multi-user data. Instead:
  1. add the modifier to a temporary object that uses the mesh;
  2. `bpy.data.meshes.new_from_object(tmp.evaluated_get(depsgraph), preserve_all_data_layers=True, depsgraph=depsgraph)`;
  3. `old.user_remap(new)` and remove the old mesh.
  Copy the old mesh's custom properties first, because `new_from_object` drops them.
- Rings built from separate box segments show a dark seam at every joint once bevelled. Sweep one band
  (`MeshBuilder.ring`): seamless, and fewer triangles.
- Two blobs that intersect at a shallow angle depth-fight in stripes from the zoomed-out camera. The nav test's
  section D caught it once in three runs. Overlap blobs so their surfaces meet steeply.
- Blender 5.2's glTF exporter writes vertex colours only with `export_vertex_color='ACTIVE'` (the default 'MATERIAL'
  needs a node that uses them). A flat colour per mesh costs about 5 % of a district file under Draco.
- `export_draco_color_quantization` made no size difference for flat per-mesh colours. Geometry (bevels, rounds and
  the vertex splits from custom normals) is what grows a GLB.
- The Khronos glTF-Validator does not decode Draco: on our GLBs it reports only infos. Check geometry after loading
  as well (finite positions, unit normals, colours in range).
- Rapier (V3): adding a collider to a body created asleep wakes it, so every prop wakes at load. Full-height round
  cylinders stacked edge to edge then wedge into each other and never settle; impacts fire every frame and the dust
  VFX costs a draw call in every view. Prism hulls a few cm in settle.
- `ColliderDesc.convexHull` bodies take their mass from the true hull volume: spread an authored mass with the hull's
  real volume (tetrahedra from the centroid), not a bounding-box estimate (it was 1.57x off).
- A fit check that samples a collider's faces must count samples inside the visual as 0: the end faces between ring
  pieces sit inside the band. Where visuals overlap (interlocking gears), test inside each part, not the union.
- Edge-sample visuals for a height-band check: a post's vertices are all at its foot and top, so vertices alone miss it.
- The props district-sleep rule and Rapier's own sleep can freeze a prop dropped mid-air in a test; drop test props on
  open ground and reuse spots (reset each prop home after its drop).
- Draw-call regressions: attribute per object (`lookdev/V2/scripts/attrib.mjs`) before guessing. V3's "+1 everywhere"
  was impact dust from restless props, not geometry.
- Two rings modelled in the same plane with the same thickness (Consulting's gears) have coplanar faces where they
  overlap: they z-fight in the zoomed-out view, intermittently (nav D, 2 of 5 runs). Offset one in depth.
- Grid-snapping or re-spacing a layout moves runtime-placed things relative to generated ones: the Toolkit reset pad
  ended up inside a station area (Enter went to the area) and the R&R spot tray left a car-sized slot by the stadium.
  Run `probe:colliders` and the nav test after any layout move; the Blender layout check cannot see `src/config.js`.
- A far-plane change needs a frame diff at max zoom and in the overview, against a same-settings repeat for noise
  (animated collectibles and the portal swirl change ~0.3-4 % of pixels by themselves).
- Rounding in a seed (90.9 for 90.933) turns a computed frame yaw 0.01° off the grid; snap derived yaws.
- Blender's text `size` is not the font's em as a cap height: measure the cap ratio from an 'H' (`_cap_ratio()`), or a
  2.5 m request comes out 1.96 m.
- Text objects inflate the AO bake and the GLB: give flat sign meshes white-corner UVs (`dump_uv`) and put a compound
  collider in one `_hulls` node; V5 went from 11.07 MB to 9.63 MB first load that way.
- A dynamic letter with many convex pieces may never come to rest; `angularDamping` 1.0 settles it.
- Stacked rows of standing letters hide each other from a 32° camera unless the rows are about 2.4× the cap height
  apart; check the frame, not just the readability numbers.
- Sweep regressions can come from new batches' bounding spheres, not new objects: diff per object against the
  previous commit served from a temporary worktree (give it its own Vite `cacheDir`, or it fights the main server's).
- A sleeping Rapier body has no contact pairs until the first step after it wakes: woken on the first physics step
  after Start, props free-fall a few steps, land and can lean (5–10° on the V5 letters). Put them back asleep at home
  once contacts exist (`opening.js` `resettle`), or bring them in on a kinematic path that ends asleep.
- Before Start the main loop used to draw only behind an opaque HTML card; once that card is see-through, anything
  not under the reveal shader (trees' crowns, floor plates, area rings) shows. Hide the scene's top-level groups for
  that render (`drawCurtained`) rather than chasing each material.
- Name tunables the same in `settings` and in the function that takes them (`distanceScale` vs `scale` gave a NaN camera).
- A per-frame DOM read after the HUD has written text forces a layout: V7's pointer first cost 0.10 ms a frame at
  1080p just from `getBoundingClientRect` / `offsetWidth`. Cache the canvas rect on resize, the HUD blocker rects at
  4 Hz (and on panel open/close), the tooltip size per new text: 0.04 ms. Headless Chrome coarsens
  `performance.now()` to 0.1 ms, so report the mean, not the median.
- A page without window focus (the browser pane, a background tab) moves `document.activeElement` on `focus()` but
  fires no focus events; tests of focus-driven UI must send them or run where the page has focus.
- A gallery whose items stand round a pole (signpost arms) hides the far items behind the near ones: pick with the
  nearest box along the ray, and in tests aim at an item that picks itself.
- CDP `Input.dispatchKeyEvent` `rawKeyDown` carries no character: a focused button ignores Enter. Send `keyDown` with
  `text: "\r"` for activation keys.
- From the RFP Gate spawn the car hits the title letters ~1.2 s after a standing start: read the top speed during a
  held key, not the speed after it.
- GPU timer queries on a fast desktop GPU: a whole frame is 0.5–1 ms and the clock state wanders; per-effect costs
  need interleaved on/off pairs and still carry ±0.3 ms noise. Use the 2020 laptop for real costs.
- A test that parks the car "near" an exhibit must follow the reach rule the game uses (V3: the drawn square), or a
  diagonal spot silently misses it.
- Hidden-ness of floor text needs the real geometry, not a footprint model: a simple pod-footprint model flagged 8 of
  11 titles while the real raycast found PACE (its tower) worst and most fine. In Blender, `scene.ray_cast` from the
  plate towards the camera, skipping `collision_` / `area_` / `trigger_` / `decal_` objects, matches the runtime.
- Lighthouse (Lantern) treats a `type="module"` script in `<head>` as render-blocking (it is fetched at High priority),
  and counts every request started before the observed FCP. Deferring the app import behind a rAF is not enough
  (the callback can run before that paint). Wait for the `first-contentful-paint` PerformanceObserver entry instead.
- `renderer.compileAsync` only helps if the program cache key matches the frame's. Compile against the same kind
  of render target (a composer buffer is `srgb-linear`, the screen is `srgb`) and with the same attributes (a
  pass's full-screen triangle has no normals, so a PlaneGeometry stand-in builds a different program). OutputPass
  sets its defines on its first render, so it can't be warmed.
- Parity tables drift: doc 08 row 13 still said "screech missing" months after R2 built it. Re-verify parity
  against the code at every pack's end (F2 stamped doc 08 with the commit it was checked at).
- `docs/memory/assets.md` has two triangle counts: the V-phase tables (Blender's validate, which counts LOD1 twins)
  and the generated manifest (visual meshes in the GLBs, each counted once, proxies left out). Compare like with like.
- Order matters inside one test page: the nav test's flicker control is planted "in the start view", so anything that
  moves the car first (a view sweep) makes the control miss. Run the tests from the spawn, then measure views.
- A probe that starts from a world settled in real time is not fully deterministic: the same collider probe passed
  twice and failed once (a prop-dependent wedge). Gates that run it must say so (retry shown as WARN), not hide it.
- The quick gate takes ~1 min and the full one ~4 min on the dev PC; the 36,000-frame soak takes ~20 s.
- One giant `bash -c` with several heredocs can fail to parse (an unmatched quote somewhere inside): write records
  through a script file instead.
