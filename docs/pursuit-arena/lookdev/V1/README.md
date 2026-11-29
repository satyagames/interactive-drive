# V1 — Reference render stack (lighting, shadows, post)

Doc 16 V1. Branch `arena/phase-11`, base `407b131` (V0). The owner chose **"source values"**, so where doc 16 and the
folio-2019 source disagreed (see V0 §6), V1 follows the source's mechanics and numbers. Colours stay in our palette
(CLAUDE.md rule 4) and keep the source's relationships: the bounce and shadow colours come from the floor family, and
the floor and background are one surface.

## 1. What changed

| Topic | Before (V0) | V1 | Where |
|---|---|---|---|
| Shading module | Spread over `materials.js`, `floorGradient.js`, `sky.js` | One module: GLSL chunks plus a TSL port list, shared uniforms, reveal runtime | `src/render/shading/` |
| Warm bounce | None | Low surfaces facing down or sideways mix toward `#c88a4e`. Source numbers × 1.6 m: distance 2.8 m, power 2, strength 0.5, angle 1.5 / 0.6 | `settings.shading.bounce` |
| Floor | World-space map NW `#0b3d2e` / NE `#0d5b5f` / SE `#e9e2d0` / SW `#dadfe3`, plus an outer plane | **Screen-space** four corners TL `#d8b98e`, TR `#e2c49a`, BR `#f4e6cb`, BL `#e6cca3` (warm sand, same structure as the reference). The sky dome paints the same colour, and matcap fog fades toward it. Outer plane removed | `settings.floor`, `render/floorGradient.js`, `render/sky.js` |
| Shadows | AO multiplies grey; blob and car shadow alpha-blend `#2b1d14` | **One multiplier** `#9c6a45`: AO goes to `mix(shadow, 1, ao)`, and blobs and the car multiply the floor toward it. One sun (0.667, −0.707) for prop blobs **and** the car blob | `settings.shading.shadowColor`, `.sun` |
| Reveal | District scale-in only | The source mechanic, reimplemented. A front expands from the RFP Gate (3 s, curve 1.6, width 24 m) and geometry rises 5.1 m out of the floor; anything below is discarded. Then shadows fade in (0.5 s delay, 3 s). Hidden before Start; instant under reduced motion. The district scale-in on approach is unchanged | `settings.shading.reveal`, `main.js`, Debug → Shading → Play reveal |
| Matcaps | 13; ember, lagoon, plum, brown stone | Same 13 file names (no GLB re-export), re-tuned to families: white, cream, warm grey, green ×2, gold, orange, brown, dark, plus glass, red and the sim car's blue. Shared warm bounce and cool sky rim in the rig | `tools/generate-matcaps.mjs` |
| Tilt-shift | Strength 1.2, off on touch | Strength 1 (source), **on for touch**, still off on low and in board zones | `settings.post.tiltShift` |
| Glow | `#fff0d9` at (0, 0.85), r 0.85, a 0.35, linear mix | Source position and numbers (0, 0.25), r 0.7, a 0.55, colour `#ffe6da`, mixed in display gamma like the source | `settings.post.glow`, `render/post.js` |
| Bloom / vignette | 0.85 / on (1.05) | 0.25, emissive-only (threshold 1.15) / **off** | `settings.post` |
| FXAA | three's FXAA: X3595 and X4000 on medium and low | Patched copy: LOD-0 samples in the edge loop, one exit point. **Warnings gone** | `render/fxaa.js` |
| DPR | high 1.5, medium 1, low 1 | high **2**, medium **1.5**, low 1 | `qualityTiers` |

## 2. Measurements (1280 × 720, headless Chrome on the real GPU, reduced motion so every district is in place)

**Draw calls / triangles, 14 views:**
- V0 → V1, high: rfp_gate 175→173 · hq_plaza 173→171 · decade_drive 166→165 · audit 156→155 · tax 166→164 · consulting 188→186 · pace **209→207** · studio 201→199 · catalyst 160→158 · innovation 142→140 · rnr 155→153 · lnd 189→186 · toolkit 158→156 · culture 138→136.
- Medium: −1 to −3 in every view (worst 207→204).
- Low: −1 to −3 (worst 191→190).
- Triangles: −737 to −741 in every view (outer plane gone, sky dome 32×16 → 16×8).
- **Nothing rose.**
- These are this harness's camera poses, so the worst view (209) is not F1's 101-position sweep (182). Both runs used the same method. Data: `data/measure-v0.json`, `data/measure-v1.json`.

**GPU time:** `EXT_disjoint_timer_query_webgl2` around `post.render`, median of 15 × 40 frames, V0 and V1 servers run alternately. Data: `data/gpu-ab-*.json`.

| Case | V0 | V1 | Δ |
|---|---|---|---|
| High, DPR 1 (same pixels), 3 views × 3 runs | 0.427 ms | 0.415 ms | **−0.012 ms** (dropping the vignette pays for bounce, tint and reveal) |
| Low, DPR 1, 3 views × 3 runs | 0.343 ms | 0.339 ms | **−0.004 ms** (equal) |
| Low with the reveal's `discard` removed (experiment) | 0.329 ms | 0.340 ms | within noise; `discard` kept |
| High on a 2× display (V0 DPR 1.5 → V1 DPR 2) | 0.467 ms | 0.741 ms | **+0.27 ms**: the DPR change itself, 1.78× the pixels |

The GPU changed clock state between sessions: an earlier run read about 2× higher for both builds. Only alternating
A/B pairs are compared. The DPR-2 cost scales with pixels × AA. On the target 2020 integrated-GPU laptop it will be
several times larger, which is why it needs a human check (§4).

## 3. Gates (2026-11-29)
- `npm run probe:feel`: all 19 targets within tolerance, nose-first and steer checks pass.
- `npm run content:check`: OK (43 nodes, 23 placeholder). `privacy:scan`: 70 approved, 0 proposed. `test:privacy` OK. `test:serve` parity OK.
- `npm run build`: OK.
- Audio test: 22/22. Nav test: 67/68. The one fail is **F7:toolkit**, the known Red Tape Wall brick at 2.217 m. V0 fails it identically (re-run against `407b131` here), so it is not a V1 regression.
- Console on high, medium and low: **clean**. FXAA X3595/X4000 are gone.
- Horizon: zoomed fully out at the south edge and the NE edge, the floor runs past the hedge ring with no edge (`after/edge-*`).
- Reduced motion: world in place at 0.3 s after Start (`after/rm-0.3s-high.jpg`).

## 4. Frames
- `after/`: the 3 bookmarks on high and low; the intro at 0 / 0.4 / 1 / 2 / 3.5 / 6 s (the floor is empty at 0.4 s, the gate rises by 1 s, shadows are in by 6 s); the edge zoom-outs; the reduced-motion boot.
- `compare/`: V0 | V1 side by side per bookmark and tier.
- The reference frames stay outside the repo (`../_reference/lookdev-V0/`, CLAUDE.md rule 1).

## 5. Not done / deviations
- **Matcap aliases (plan §1) dropped.** Foliage and hedges multiply `accent-cool` by their own `__RRGGBB` tint (`gen_kit.py`, `gen_base.py`), so folding matcaps together would recolour tinted meshes. Material and colour consolidation moves to V4, where the colour count is the target.
- Labels (canvas quads) and VFX keep three's flat fog and do not take part in the reveal; they sit in place while the world rises. V6 owns the opening's choreography.
- The stretch shadow map (V1.7) was not attempted; it needs your OK.
- `src/debug/benchmark.js` still builds three's stock FXAA and the vignette (dev-only tool).

## 6. For you to check by hand
1. Compare `compare/*.jpg` and the reference frames: same family?
2. The lower-left glow at the source's alpha 0.55 noticeably lightens trees in that corner. Keep it, or lower the alpha?
3. DPR 2 on the high tier: try it on a 2020 integrated-GPU laptop with a hi-DPI screen. If it drops below 60 fps, high should go back to 1.5.
4. The bounce shows as an orange fringe at the foot of dark objects (the hedge ring). Is the strength right?
5. Tilt-shift on a phone (now on for touch).

Scripts (throwaway, not in package.json): `scripts/`. They reuse `../V0/scripts/hook.js` and `audit-page.js`, and
`cdp.mjs` now takes `dsf` (device scale factor).
