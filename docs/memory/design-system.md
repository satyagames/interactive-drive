# Design system

The visual and interaction language as built (doc 15 F2, 2026-11-30). Every value here comes from the code: the source
is named on each line, and that source wins if they ever disagree. Brand decisions still open: the logo, the typeface
(Inter is a placeholder) and the palette, all awaiting Deloitte Brand.

## 1. Colour

**HTML tokens** (`src/styles.css` `:root`):

| Token | Value | Use |
|---|---|---|
| `--brand` | `#86bc25` (Deloitte Green, CLAUDE.md rule 4) | accents, active states, the opening's progress line |
| `--focus` | `#86bc25` | the 3 px focus ring (`:focus-visible`, offset 2 px) |
| `--panel-bg` | `rgba(14, 16, 22, 0.94)` | station panel, menus: near-opaque so text holds WCAG 2.2 AA over the bright floor |
| `--ui-bg` / `--ui-border` / `--ui-fg` | `rgba(16, 18, 24, 0.55)` / `rgba(255, 255, 255, 0.18)` / `#f2f4f8` | HUD corners and chips |
| page background | `#10121a` | behind the canvas |
| light cards | `#fbf7f0` with dark text | the start screen (V6); "Things in view" is white with `#1a1a1a` text (V7) |
| tooltip | `#1a1a1a` on white text | hover tooltip (V7) |

**The arena** (`src/config.js` `settings.floor`, `settings.shading`; doc 16 V1). A warm, calm miniature world:
- **Floor:** a screen-space gradient over four corners: TL `#D8B98E`, TR `#E2C49A`, BR `#F4E6CB`, BL `#E6CCA3`. The sky dome repeats it, so there is no horizon.
- **Warm bounce:** `#C88A4E`, strength 0.5, over 2.8 m.
- **Shadows:** every shadow (AO bakes and blobs) multiplies toward one umber, `#9C6A45`, never grey.
- **Matcaps:** 13 generated (`public/textures/matcaps`, `tools/generate-matcaps.mjs`): ivory, paper, stone, neutral, dark, glass, gold, brand-green, accent-warm, accent-cool, accent-deep, red-tape, vehicle. District tints are vertex colours (V2). Each district keeps ≤ 4 colour families, which `art:validate` checks.
- **Post:** glow `#ffe6da` at UV (0, 0.25), radius 0.7, alpha 0.55; tilt-shift; bloom 0.25 for HDR emissive only. Matcap output stays ≤ 1, so nothing blooms by accident.
- The brightest, most saturated thing in view should be where to go next.

## 2. Type

- **Family:** Inter (SIL OFL 1.1), self-hosted as a Latin subset with weights 100–900 (`src/assets/fonts/inter-latin.woff2`, built by `tools/make-fonts.py`, `font-display: swap`). The stack is `Inter, ui-sans-serif, system-ui, …`. Canvas text waits for the font (`showcase/labels.js` `fontsReady`), and extruded 3D titles use the ExtraBold cut (`blender/fonts/`).
- **HTML scale in use** (`src/styles.css`):
  - 26 px: big figures;
  - 21 px: panel titles;
  - 18 px: section heads;
  - 15 px: panel body (line-height 1.6);
  - 14 px: secondary and tooltips;
  - 12–13 px: kickers, upper-case with tracking;
  - 11 px: the smallest labels.
- **In-world readability rule** (`settings.signs`, doc 16 V5), at default zoom on 1280 × 720:
  - sign titles ≥ 18 px cap height (`titleCap` 0.74 m standing, `floorTitleCap` 1.25 m on the floor);
  - secondary text ≥ 14 px (`secondaryCap` 0.56 m);
  - contrast ≥ 4.5:1;
  - canvas text at `density` 128 px per metre.

  Long text never goes in 3D; it lives in the HTML panel. Every in-world word has an HTML or aria mirror.

## 3. Components

| Component | Where | Notes |
|---|---|---|
| Start screen | `src/ui/startScreen.js`, `index.html` | Light cards over the warm floor. The floor label at the gate is the in-world mirror (`world/openingSigns.js`). The progress bar is `role="progressbar"` and Start is focused |
| HUD corners | `src/ui/hud.js`, `gameHud.js` | Rank/XP ring top-left, counters and Menu top-right, hint bottom-centre, minimap bottom-right. They fade after `settings.hud.idleHide` s (4) of driving and return on any stop, pointer or focus |
| Hint | `#hint` | "Enter: open …" for the active station or exhibit; the visual twin of the announcer |
| Back to car chip | `src/ui/panChip.js` | Shown while the view is panned away |
| Minimap / compass | `src/ui/minimap.js` | Click or tap pans the view there |
| Esc menu | `src/ui/menu.js` | Modal; pauses the game; views Controls, Graphics, Reset, Credits |
| Station panel | `src/content/panel.js` | Right-hand drawer, non-modal (driving continues); a bottom sheet at ≤ 640 px |
| Explore, Passport, Sound | `src/content/explore.js`, `src/ui/passportScreen.js`, `soundPanel.js` | Launched from the menu (or P / M) |
| Toasts | `#toasts` | `aria-live`; stamps, badges, Dash results |
| Speech bubble | `#speech`, `showcase/mascots.js` | White, bordered in the speaker's district colour; positioned by projection |
| Area fence + key label | `src/world/areaMarkers.js` | A gradient fence pops up (back-out); a standing ENTER / TAP board sits on the camera side; a reset pad's RESET plate gives way to it |
| Hover tooltip | `src/ui/pointerTip.js` | "Click to open …" by the cursor; "Tap to …" above the object on a long press |
| Things in view | `src/ui/pointables.js` | Tab from the game; a button per object on screen |

## 4. Motion

Every value is in `src/config.js`; under reduced motion each is instant or a fade.

| What | Timing |
|---|---|
| World reveal (shading) | radial ring from the RFP Gate, 3 s (`shading.reveal`); shadows fade in after 0.5 s over 3 s |
| District reveal | landmarks scale in over 0.9 s with overshoot; props drop 8 m over 0.7 s, staggered (`settings.reveal`) |
| Opening | full: live at 3 s; short: 0.6 s; reduced: a 0.6 s fade (`settings.opening`, `world/opening.js`) |
| Area fence | rises in 0.25 s (back-out ×2), drops in 0.18 s; key label fade rate 12/s (`settings.areas`) |
| Pan glide home | 0.7 s + 0.008 s per metre, at most 1.3 s, ease-out cubic (`isoCamera.pan`) |
| Hover brighten | 0.12 s to 0.14 lift (`settings.pointer`) |
| Board pictures | fade in over 1 s, power4 in/out, within 24 m (`settings.showcase`) |

**Reduced motion** follows `prefers-reduced-motion`, or is forced through `settings.vfx.reducedMotion`. It removes:
- camera kick and shake;
- the crane and the staggered drops;
- speed lines, and some of the confetti;
- the label pulse.

## 5. Interaction and accessibility rules

- **Keys:**
  - Esc peels back one layer at a time (the chain in `src/main.js`);
  - focus returns to the game canvas when a launcher is gone;
  - controls that use arrows or Space carry `data-captures-keys`.
- **Clicks** in the world (V7): a press under 6 px and 250 ms is a click; nothing reacts through the HUD, minimap or panels.
- **Layout:** check every screen at 360 px wide, with no sideways scroll.
- **Lighthouse accessibility:** 100 on all menu screens as of V8; the rule is ≥ 95.
- **Copy:** all of it comes from `content/ui.json` (validated by its schema); placeholder content stays visibly marked.
