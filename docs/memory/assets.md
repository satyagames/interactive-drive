# Assets

Generated and authored runtime assets, where they come from and how to rebuild them. Started in V1 (doc 16). V2 added
the Blender model and bevel inventory.

## Matcaps (`public/textures/matcaps/*.png`, 256 × 256, sRGB)
Original, procedurally painted by `node tools/generate-matcaps.mjs`; nothing third-party. One shared rig: warm key
upper-left, a shared warm bounce from below `[0.40, 0.29, 0.18]`, and a shared cool sky rim `[0.36, 0.46, 0.66]`. The
centre texel of each file equals its `hex` (the script checks the round trip).

| File (`mc_<name>` in Blender) | Family (V1) | Centre colour | Main use |
|---|---|---|---|
| paper | white | `#F6F3EC` | RFP Gate arch, binders, forms |
| ivory | cream | `#F1E4C8` | most structures (36 generator materials), lamps, hubs |
| stone | warm grey | `#A89A86` | ramps, plinths |
| brand-green | green | `#86BC25` | cart body, HQ beacon, portal, 10 monument |
| accent-cool | green (leaf) | `#8DBB5A` | foliage and hedges, multiplied by their own tint |
| gold | gold | `#E3B505` | trophies, coins, the golden 10 |
| accent-warm | orange | `#E07A2E` | cart trim, cones |
| accent-deep | brown | `#8A5E3C` | (no arena mesh yet) |
| dark | dark | `#332B29` | tyres, roads, screens |
| neutral | sand | `#E6CDA4` | fallback (the ground draws the screen-space floor) |
| glass | glass | `#A9CFDC` | HQ tower, Innovation dome |
| red-tape | brand red | `#C8102E` | Toolkit toolbox, Red Tape Wall (keeps its own bounce and rim) |
| vehicle | blue | `#2F6FB5` | `?vehicle=sim` prototype car only |

## Shading colours (not textures; `src/config.js`)
- Floor corners `settings.floor`: TL `#d8b98e`, TR `#e2c49a`, BR `#f4e6cb`, BL `#e6cca3`.
- Shadow multiplier `settings.shading.shadowColor` `#9c6a45`; bounce `settings.shading.bounce.color` `#c88a4e`.
- Glow `settings.post.glow.color` `#ffe6da`.

## Bakes and models
`public/models/*.glb`, `public/textures/bake/*.jpg` and `cart-ao.jpg` come from `npm run art:build` / `art:cart` (see
AGENTS.md). Never edit the `.blend` files; they are rebuilt from the generators.

### Model inventory (V2, 2026-11-29; V1 → V2)
Tris are rendered meshes in the `.blend`, colliders excluded, LOD1 twins included in "tris" and listed separately.
Bevel is the range of per-part widths `polish.py` used (`blender/reports/bevel/*.json`, git-ignored). Every district
has LOD1 twins for its `landmark_*` meshes (`<name>_LOD1`, the pre-bevel blockout). AO bakes are 1024 px (HQ and base
2048 px).

| GLB | Tris | Landmark tris | LOD1 tris | Size | Bevel width (m) |
|---|---|---|---|---|---|
| kit.glb | 776 → 1,360 | — | — | 16.6 → 19.2 KB | 0.020 |
| district_base.glb | 10,962 → 5,202 | — | — | 217.2 → 168.9 KB | 0.020–0.065 |
| district_hq.glb | 9,868 → 10,020 | 5,232 → 5,148 | 1,296 → 1,468 | 163.5 → 162.9 KB | 0.020–0.120 |
| district_rfp_gate.glb | 7,388 → 7,548 | 3,996 → 4,080 | 444 → 520 | 127.3 → 140.5 KB | 0.010–0.090 |
| district_decade_drive.glb | 5,524 → 5,524 | 3,240 → 3,240 | 360 → 360 | 160.2 → 172.4 KB | 0.020–0.025 |
| district_audit.glb | 4,898 → 5,622 | 2,596 → 2,308 | 292 → 404 | 111.5 → 117.5 KB | 0.020–0.090 |
| district_tax.glb | 5,106 → 6,538 | 2,424 → 3,588 | 504 → 556 | 120.9 → 146.5 KB | 0.020–0.080 |
| district_consulting.glb | 6,002 → 6,526 | 3,616 → 3,184 | 400 → 736 | 125.7 → 132.5 KB | 0.020–0.070 |
| district_pace.glb | 3,694 → 4,566 | 620 → 1,132 | 140 → 188 | 78.6 → 92.3 KB | 0.015–0.070 |
| district_studio.glb | 4,194 → 4,966 | 2,108 → 2,584 | 268 → 336 | 107.7 → 122.5 KB | 0.020–0.070 |
| district_catalyst.glb | 4,958 → 5,636 | 3,432 → 3,392 | 632 → 1,172 | 120.1 → 136.6 KB | 0.020–0.070 |
| district_innovation.glb | 8,110 → 7,462 | 648 → 1,484 | 360 → 812 | 100.9 → 110.4 KB | 0.020–0.070 |
| district_rnr.glb | 8,454 → 8,362 | 4,128 → 3,472 | 512 → 752 | 138.4 → 143.1 KB | 0.020–0.085 |
| district_lnd.glb | 2,462 → 3,346 | 864 → 1,376 | 96 → 144 | 73.1 → 88.5 KB | 0.020–0.090 |
| district_toolkit.glb | 3,150 → 4,222 | 648 → 1,240 | 72 → 120 | 94.9 → 112.4 KB | 0.020–0.120 |
| district_culture.glb | 6,406 → 8,702 | 2,900 → 4,444 | 372 → 692 | 148.0 → 181.0 KB | 0.020–0.070 |
| cart.glb | 3,188 (budget 4k) | — | — | 47.4 → 48.2 KB | `gen_cart.py` |
| mascots.glb | 712–980 each (budget 1.5k) | — | — | 43.3 → 42.6 KB | `gen_mascots.py` |
| vehicle.glb | unchanged (`?vehicle=sim` only) | | | 11.3 KB | `blender/scene.blend` |

Totals: arena GLBs 1,950,220 → 2,096,460 B (+7.5 %), all GLBs +7.1 %, bakes 2,274,725 → 2,170,129 B.

**Kit pieces** (tris V1 → V2, one instanced draw per piece per district): tree-a 48 + 20 trunk mesh → 268 (trunk
painted in), tree-b 100 → 188, tree-c 44 → 316, lamp 112 → 136, lamp head 44, dot 108, golden 124, shuriken 176.

**Budgets** (`_common.BUDGETS`, checked by `art:validate`): district 25k, landmarks 6k per district (HQ 9k, the
hero), pod 1.2k, prop 300, letter 400, tree 320, cart 4k, mascot 1.5k.

### How colour reaches a mesh (V2)
- Generators name materials `mc_<matcap>` or `mc_<matcap>__<RRGGBB>`.
- `MeshBuilder.paint(hex)` writes per-part colours (tree trunks).
- At export, `export_arena.py` moves the tint into COLOR_0 (linear, multiplied into any painted colour) and renames the material to `mc_<matcap>`. Every rendered mesh gets COLOR_0, white when untinted.
- At runtime, one material per matcap × bake × effect profile serves all tints, so `mergeStatics` draws one mesh per matcap per district (plus the LOD sets).
- The cart and mascots export themselves and still use tinted material names, which `parseMatcapMaterialName` reads as before.

## Colliders (V3)
Every `collision_` proxy is generated with its visual (`blender/scripts/gen_*.py`); `art:validate` checks the fit
(`fit_check.py`). Shapes: box, `_cyl` (any rotation), `_sph`, `_hull`; rings via `collider_ring()`. Invisible on
purpose: `collision_*_invisible_*` (the Catalyst gap ramp) and the 48 boundary walls. No collider on purpose: the hedge
berm, floor paint, collectibles, Champions posts (pickups), R&R trays (drive-in).

| | V2 | V3 |
|---|---:|---:|
| All GLBs | 2,200,900 B | 2,557,384 B (+16 %, proxies) |
| Core GLBs (first load) | 1,538,640 B | 1,812,616 B |
| AO bakes | 2,170,129 B | 2,178,634 B |
| First load, production build | — | 9.58 MB decoded |
| Triangles authored | 87,310 | 88,118 |

## Layout (V4)
- Base lamps 46 → 24 (12 per ring on 30° steps). RFP gate "printed lines" mesh removed.
- Triangles authored 88,118 → 84,982. Every district file carries `layout_frame`, `layout_family` and `layout_accent`
  scene properties (`layout_context()`), read by `layout_check.py`.

## Signs (V5)
| | V4 | V5 |
|---|---:|---:|
| All GLBs | 2,514,424 B | 3,001,060 B |
| AO bakes | 2,146,065 B | 2,189,216 B |
| Web font (Inter subset) | — | 51,988 B |
| First load, production build | 9.58 MB decoded | 9.63 MB decoded |
| Triangles authored | 84,982 | 139,234 |

`blender/fonts/Inter-ExtraBold.ttf` and `src/assets/fonts/inter-latin.woff2` (+ `OFL.txt`) come from
`tools/make-fonts.py`. Sign meshes (`sign_*`, `decal_*_title`, `road_arrows`) are not AO-baked.

## V8 (2026-11-30, `afc4f45`)
No art change since V5: all GLBs 3,001,060 B (core 1,982,096 B), AO bakes 2,189,216 B, Inter subset 51,988 B. First
load (production, decoded) 9.66 MB. Share zips: full 17.1 MB (128 files), lite 7.4 MB (109 files).

## Generated manifest

<!-- assets:manifest:start (generated by `npm run assets:manifest`; do not edit by hand) -->

### Models (`public/models/*.glb`)

| File | Size | Nodes | Meshes | Triangles (visual, authored) | LOD1 twins | Colliders | Images | Draco |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `cart.glb` | 48.2 KB | 21 | 20 | 3,124 | 0 | 0 | 0 | yes |
| `district_audit.glb` | 164.6 KB | 145 | 94 | 5,352 | 7 | 68 | 0 | yes |
| `district_base.glb` | 245.1 KB | 411 | 99 | 14,670 | 0 | 89 | 0 | yes |
| `district_catalyst.glb` | 235.3 KB | 124 | 93 | 12,210 | 14 | 58 | 0 | yes |
| `district_consulting.glb` | 275.9 KB | 198 | 158 | 10,920 | 12 | 126 | 0 | yes |
| `district_culture.glb` | 226.1 KB | 128 | 76 | 11,664 | 10 | 42 | 0 | yes |
| `district_decade_drive.glb` | 171.3 KB | 168 | 119 | 3,756 | 30 | 48 | 0 | yes |
| `district_hq.glb` | 245.9 KB | 162 | 126 | 10,202 | 8 | 100 | 0 | yes |
| `district_innovation.glb` | 153.3 KB | 93 | 50 | 10,184 | 4 | 27 | 0 | yes |
| `district_lnd.glb` | 131.4 KB | 96 | 52 | 6,764 | 7 | 27 | 0 | yes |
| `district_pace.glb` | 112.3 KB | 113 | 61 | 3,524 | 6 | 39 | 0 | yes |
| `district_rfp_gate.glb` | 128.2 KB | 84 | 44 | 5,360 | 2 | 25 | 0 | yes |
| `district_rnr.glb` | 234.8 KB | 154 | 114 | 9,220 | 5 | 93 | 0 | yes |
| `district_studio.glb` | 168.0 KB | 116 | 71 | 7,368 | 14 | 35 | 0 | yes |
| `district_tax.glb` | 170.2 KB | 131 | 79 | 6,180 | 13 | 43 | 0 | yes |
| `district_toolkit.glb` | 147.5 KB | 158 | 71 | 6,220 | 6 | 45 | 0 | yes |
| `kit.glb` | 19.1 KB | 12 | 12 | 1,360 | 0 | 4 | 0 | yes |
| `mascots.glb` | 42.5 KB | 36 | 30 | 4,564 | 0 | 0 | 0 | yes |
| `vehicle.glb` | 11.3 KB | 6 | 6 | 1,256 | 0 | 0 | 0 | yes |
| **All GLBs** | **2930.7 KB** (3,001,004 B) | | | **133,898** | | | | |

### AO bakes (`public/textures/bake`)

| File | Size | Pixels |
|---|---:|---:|
| `public/textures/bake/cart-ao.jpg` | 147.7 KB | 1024 × 1024 |
| `public/textures/bake/district_audit.jpg` | 123.2 KB | 1024 × 1024 |
| `public/textures/bake/district_base.jpg` | 107.4 KB | 2048 × 2048 |
| `public/textures/bake/district_catalyst.jpg` | 123.8 KB | 1024 × 1024 |
| `public/textures/bake/district_consulting.jpg` | 116.0 KB | 1024 × 1024 |
| `public/textures/bake/district_culture.jpg` | 136.5 KB | 1024 × 1024 |
| `public/textures/bake/district_decade_drive.jpg` | 67.1 KB | 1024 × 1024 |
| `public/textures/bake/district_hq.jpg` | 401.2 KB | 2048 × 2048 |
| `public/textures/bake/district_innovation.jpg` | 114.0 KB | 1024 × 1024 |
| `public/textures/bake/district_lnd.jpg` | 126.8 KB | 1024 × 1024 |
| `public/textures/bake/district_pace.jpg` | 98.2 KB | 1024 × 1024 |
| `public/textures/bake/district_rfp_gate.jpg` | 60.5 KB | 1024 × 1024 |
| `public/textures/bake/district_rnr.jpg` | 133.9 KB | 1024 × 1024 |
| `public/textures/bake/district_studio.jpg` | 109.7 KB | 1024 × 1024 |
| `public/textures/bake/district_tax.jpg` | 155.9 KB | 1024 × 1024 |
| `public/textures/bake/district_toolkit.jpg` | 115.1 KB | 1024 × 1024 |
| **Total** | **2136.9 KB** (2,188,217 B) | |

### Matcaps (`public/textures/matcaps`)

| File | Size | Pixels |
|---|---:|---:|
| `public/textures/matcaps/accent-cool.png` | 43.1 KB | 256 × 256 |
| `public/textures/matcaps/accent-deep.png` | 44.9 KB | 256 × 256 |
| `public/textures/matcaps/accent-warm.png` | 53.0 KB | 256 × 256 |
| `public/textures/matcaps/brand-green.png` | 58.1 KB | 256 × 256 |
| `public/textures/matcaps/dark.png` | 29.4 KB | 256 × 256 |
| `public/textures/matcaps/glass.png` | 28.9 KB | 256 × 256 |
| `public/textures/matcaps/gold.png` | 72.5 KB | 256 × 256 |
| `public/textures/matcaps/ivory.png` | 25.4 KB | 256 × 256 |
| `public/textures/matcaps/neutral.png` | 27.9 KB | 256 × 256 |
| `public/textures/matcaps/paper.png` | 22.2 KB | 256 × 256 |
| `public/textures/matcaps/red-tape.png` | 45.7 KB | 256 × 256 |
| `public/textures/matcaps/stone.png` | 28.4 KB | 256 × 256 |
| `public/textures/matcaps/vehicle.png` | 48.2 KB | 256 × 256 |
| **Total** | **527.8 KB** (540,483 B) | |

### Fonts

| File | Size |
|---|---:|
| `src/assets/fonts/inter-latin.woff2` | 50.8 KB |

<!-- assets:manifest:end -->
