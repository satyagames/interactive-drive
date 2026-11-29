# Assets

Generated and authored runtime assets, where they come from and how to rebuild them. Started in V1 (doc 16). V2 adds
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
AGENTS.md). Inventory to follow in V2.
