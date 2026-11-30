# Agent Instructions

## Project shape

This is a browser-based 3D driving portfolio built with Vite, Three.js, and Rapier. The runtime entry point is [`src/main.js`](src/main.js); it composes the renderer, physics, world, vehicle, camera, input, content overlays, post-processing, and debug tools. Keep those systems separated and follow the existing factory-style module APIs.

The project is intentionally self-contained after building: do not add CDN assets, runtime network calls, analytics, or external font dependencies without an explicit requirement.

## Where things stand and how to resume

- **Branch** `arena/phase-11` (local; the owner pushes, agents never do). Every phase is one local commit.
- **Done:**
  - Phases 0–11 (doc 06);
  - the 2D-site content import;
  - reference features R0–R3 (doc 11);
  - the share package (doc 14);
  - doc 15 F0–F3;
  - the whole visual polish pack, doc 16 V0–V8;
  - the mobile start-screen split (Lighthouse mobile 97).
- **Next:** doc 15 **F4** (KTX2 / meshopt, unload disposal, the JS aim), then F5 onwards. The docs index [`docs/pursuit-arena/README.md`](docs/pursuit-arena/README.md) lists every doc with its status and the reading order.
- **Memory:**
  - [`docs/memory/progress.md`](docs/memory/progress.md) (what's done; "Next" at the end);
  - [`decisions.md`](docs/memory/decisions.md);
  - [`learnings.md`](docs/memory/learnings.md);
  - [`privacy-status.md`](docs/memory/privacy-status.md);
  - [`assets.md`](docs/memory/assets.md);
  - [`design-system.md`](docs/memory/design-system.md).

  Read them, then the newest [`CHANGELOG.md`](CHANGELOG.md) entry, before starting.
- **Open, owned by people:**
  - the human checklist in [`lookdev/V8`](docs/pursuit-arena/lookdev/V8/README.md) and the QA checklist's hand checks;
  - Brand: logo, typeface (Inter is a placeholder), palette;
  - COE content: 23 of 43 panels are placeholders;
  - the 2020-laptop frame rate.

**How every prompt pack runs** (docs 11, 14, 15, 16):
- Plan first (plan mode or a storyboard), with the owner's questions asked, and wait for approval.
- Do one phase per session and one local commit, with the Co-Authored-By trailer.
- Never push, upload or email anything.
- Put evidence in `docs/pursuit-arena/lookdev/<phase>/`: frames, `data/`, `scripts/` and a README with numbers and hand checks.
- At the end of each phase:
  - update CHANGELOG, `docs/memory/*`, doc 08 parity and the QA checklist;
  - report what changed, before/after measurements, and what the owner must check by hand.
- Driving feel is frozen (`npm run probe:feel`). Budgets are CLAUDE.md rule 5.

## Commands

Run these from the repository root:

```bash
npm install
npm run verify           # EVERYTHING below plus the browser tests and budgets: one pass/fail table (~4 min)
npm run verify -- --quick   # the pre-push gate (~1 min): no badge test, soak or collider probe
npm run dev              # local development server (content is validated on start)
npm run build            # production build into dist/
npm run preview          # serve the production build
npm run content:check    # content/*.json against their schemas, images present
npm run privacy:scan     # names, emails and PDFs in dist/ against the allow-list (needs the local people list)
npm run test:privacy     # the privacy scan on synthetic data
npm run test:serve       # both offline servers' --selftest, diffed
npm run probe:feel       # driving feel against doc 07 (headless)
npm run probe:colliders  # car, props, arena edge, areas against the colliders (headless; starts its own Vite)
npm run docs:check       # relative links, numbered-doc H1s, the docs index, CLAUDE.md = GEMINI.md, AGENTS.md < 150 lines
npm run assets:manifest  # rewrites the generated table in docs/memory/assets.md
npm run art:build        # regenerate the whole arena in Blender (gen, polish, validate, export, cart, mascots)
npm run package:share    # gated offline zip (:lite without PDFs; package:clean removes it)
```

**Browser tests** need a dev build (`npm run dev`, then `#debug` or `window.__proto`). Under **Debug**:
- **Run nav test** (`__proto.navTest()`, 86 rows incl. hover/click and the flicker sweep);
- **Run audio test** (23 rows);
- **Run badge test** (22 badges through their real paths; it wipes progress).

The headless harness that drives all of them, plus the draw-call sweep, the 14-view measure, GPU timing, Lighthouse and the input modes, is in [`docs/pursuit-arena/lookdev/V8/scripts/`](docs/pursuit-arena/lookdev/V8/scripts/). Its scripts serve from `BASE`, default `:5174`. Each script's first comment line gives its exact invocation. Copy the harness into the next phase's lookdev folder rather than editing V8's.

**Before a hand-over**:
- Run [`docs/pursuit-arena/QA-checklist.md`](docs/pursuit-arena/QA-checklist.md) and update its statuses.
- Content changes by the Pursuits team follow [`docs/content-editing-guide.md`](docs/content-editing-guide.md); keep that guide true when the content schema changes.
- `npm run package:share` writes `pursuit-arena-share[-lite]-<yyyymmdd>-<shortsha>.zip` only after its gates and an unzipped-copy smoke test pass (clean tree, content:check, probe:feel, build, privacy:scan, zip read-back, `scripts/share-smoke.mjs`). Nothing generated is committed.
- The bundled servers (`scripts/launchers/serve.py`, `serve.mjs`) stay dependency-free and bound to 127.0.0.1. Change both together and run `npm run test:serve`.

There is no lint configuration or CI workflow. For runtime changes, validate the narrowest affected path, then `npm run build`, then exercise the workflow through a served page (never `file://`: ES modules and GLTF fetches need HTTP). After changing colliders, props, areas or hotspots, run `npm run probe:colliders`; it fails on:
- a penetration over 5 cm held for more than 6 steps;
- a stuck car;
- a prop below the floor or awake;
- a breached arena edge;
- an area entered off its drawn edge.

You can see the colliders under `#debug` → Physics → Show colliders.

## Runtime conventions

- Put tunable gameplay and rendering values in [`src/config.js`](src/config.js). Values under `settings` are live-tunable; values under `rebuild` require recreating or reloading the affected system.
- Preserve the local vehicle axis convention: `-Z` forward, `+X` right, `+Y` up. Physics forces belong in the fixed-timestep update, not directly in the render loop.
- Keep arena content in [`content/arena.seed.json`](content/arena.seed.json) and interface copy in [`content/ui.json`](content/ui.json), each validated against its `*.schema.json`. A Blender `area_<id>` / `trigger_<id>` maps directly to the content id `<id>` (see `src/content/model.js`); there is no separate mapping table.
- Gameplay lives in [`src/game/`](src/game/): systems talk through the event bus (`game.events`); VFX, SFX and UI subscribe rather than being called directly. Progress persists in `localStorage` (`src/game/store.js`, try/catch-wrapped, no network).
- Visual effects live in [`src/vfx/`](src/vfx/) and subscribe to `game.events` (collisions arrive as `impact` events from `src/world/impacts.js`).
  - Keep them pooled (no per-frame allocation).
  - Honour `prefers-reduced-motion` / `settings.vfx.reducedMotion`.
  - Draw anything that should bloom in HDR above `settings.post.bloom.threshold`. Matcap surfaces never exceed 1.0, so the threshold is the bloom layer.
  - The shared shading model (bounce, reveal, hover) is [`src/render/shading/`](src/render/shading/).
- Sound lives in [`src/audio/`](src/audio/) and also subscribes to `game.events`. Never create or resume an AudioContext before a user gesture; route one-shots through `sounds.play` so the 12-voice limit holds. Every sound is synthesised until real files arrive: list any new sound in [`public/audio/MANIFEST.md`](public/audio/MANIFEST.md), and log any file you add in [`CREDITS.md`](CREDITS.md).
- Screens and HUD live in [`src/ui/`](src/ui/). New panels need:
  - native controls, with copy from `content/ui.json`;
  - `data-captures-keys` on anything that uses arrows/Space itself;
  - focus moved in on open and returned on close (to the game canvas when the opener is gone);
  - Esc wired through the chain in `main.js`.

  Check new screens at 360 px wide, and keep Lighthouse accessibility at or above 95 on the menu screens. The visual language is in [`docs/memory/design-system.md`](docs/memory/design-system.md).
- World objects that can be hovered and clicked register a box with `world/pointer.js` (V7); in-world text follows the readability rule in `settings.signs`.
- Preserve relative asset paths and the `base: './'` setting in [`vite.config.js`](vite.config.js), which allows `dist/` to work from a sub-path.
- Keep user-facing HTML behavior accessible: preserve labels, `aria-live`, keyboard controls, and touch controls when changing the HUD or exhibit panel.

## Blender and generated assets

Read [`docs/blender-conventions.md`](docs/blender-conventions.md) before editing Blender content or loader assumptions. In particular:

- Keep visual meshes separate from `collision_` proxy meshes.
- Keep metric 1:1 units and apply object scales before export.
- **Arena** (everything the car drives in) is generated, not hand-modelled.
  - **Build:** `npm run art:build` (or `art:gen` → `art:polish` → `art:validate` → `art:export`) drives Blender 5.x headless through `blender/scripts/`: `gen_kit.py`, `gen_base.py`, `gen_district.py --id <id>`, `polish.py`, `validate.py`, `export_arena.py`.
  - **Output:** `blender/{kit,districts}/*.blend`, `public/models/{kit,district_*}.glb`, `public/models/arena.manifest.json` and the AO bakes in `public/textures/bake/`.
  - **Polish:** `polish.py` bevels, adds `landmark_*_LOD1` twins and bakes AO. Polish the base last, because its ground bake links every district in.
  - **Blender** is found via `BLENDER_BIN` (environment or `.env.local`) or the default install path.
  - **Edits:** change layouts and art in the generators, never in the `.blend` files, which are rebuilt from scratch.
  - **`art:validate` must pass:**
    - names and budgets;
    - every content id has exactly one `area_`;
    - no dynamic prop starts inside static geometry or another prop;
    - collider fit (`blender/scripts/fit_check.py`): every visual in the car's height band within 5 cm of a `collision_` proxy, and no proxy standing clear of its visual;
    - the layout rules in `docs/blender-conventions.md` (`blender/scripts/layout_check.py`): grid, 15° yaw, ground contact, spacing, rows and ≤ 4 colour families.
- **Car**: the anniversary cart is generated by `npm run art:cart` (`blender/scripts/gen_cart.py` → `public/models/cart.glb` + `cart-ao.jpg`), in the physics body's space and size; `arcadeVehicle.js` reads its `cart_*`, `wheel_*`, `antenna` and `light_*` nodes by name. Keep the cart ≤ 4k triangles. The prototype car in `blender/scene.blend` is only for `?vehicle=sim`.
- Do not reorder or rename the `bake` UV layer; runtime AO reads it from texture coordinate channel 1.
- Set asymmetric trigger half-extents using the documented Blender Y/Z swap, and verify them by driving to an edge rather than only checking the trigger center.
- After vehicle re-exports, visually verify that forward input moves the vehicle nose-first; the model yaw correction is intentional.

Generated GLB, bake, and matcap outputs are runtime inputs. When their source or generation scripts change, rebuild the relevant outputs, run `npm run assets:manifest`, and check that the production build still contains the expected files.

## Change and validation guidance

Prefer small, focused edits that preserve public module APIs and existing visual conventions. Update README or relevant docs when a workflow or command changes, then run `npm run docs:check`. Before a commit run `npm run verify -- --quick`; the pre-push hook (`.githooks/pre-push`, via `core.hooksPath`) runs it anyway, and the full `npm run verify` runs before a hand-over. Thresholds live only in `verify.config.json`: never loosen one to pass; record a failing row under `debt` there. For gameplay, rendering, or asset changes, validate the narrowest affected path first, then run `npm run build`; report manual checks that could not be automated.

Useful detailed references:

- [`README.md`](README.md) for setup, controls, sharing, and the full architecture map.
- [`docs/pursuit-arena/README.md`](docs/pursuit-arena/README.md) for every design doc and prompt pack, with status.
- [`docs/blender-conventions.md`](docs/blender-conventions.md) for scene naming, transforms, UVs, and export details.
- [`src/config.js`](src/config.js) for tunable values and the rationale behind rendering and physics defaults.
