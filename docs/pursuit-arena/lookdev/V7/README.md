# V7: Mouse interactions

Doc 16 V7, branch `arena/phase-11`, base `57b8075` (V6).

The plan was approved by the owner on 2026-11-30, with two choices:
- **Signposts:** a click on a signpost arm opens that link's card. The V5 floor arrows are the "look there" targets.
- **Reach:** a click opens anything on screen within 90 m of the camera, and counts as visited (as Explore does).

Files:
- `scripts/`: V6's harness plus `pointer.mjs`, which records hover frames, draw calls with and without a hover, the keyboard list, a touch long-press, and the 1080p frame cost.
- `data/`: the raw numbers.
- `frames/`: the page frames.

## 1. What was built

| Piece | What it does | Where |
|---|---|---|
| **Targets** | Each system registers boxes for its own objects. These are analytic boxes with a centre, half extents and a yaw; nothing raycasts a mesh. There are 145 targets in all:<br>• station pads (raised 3 m, so the pod on a pad hovers too);<br>• Memory Lane frames, newsstand covers and signpost arms, one box each;<br>• team walls, the wins board, the R&R trophies and stars, and the learning garden;<br>• reset pads;<br>• the 5 floor arrows;<br>• the mascots (their boxes follow them). | `world/pointer.js`; registered from `world/areas.js`, `showcase/hotspots.js` (`targets()` / `box`), `world/floorArrows.js`, `showcase/mascots.js` |
| **Picking** | A pick happens at most once per frame, and only when the mouse or camera has moved, or every 0.1 s for moving targets.<br>The nearest box along the ray wins. A target behind a building does not light: one Rapier ray is cast against fixed colliders.<br>Nothing reacts in these cases:<br>• over the HUD, minimap, chip or a panel (the camera's own blocker list, cached at 4 Hz and on panel changes);<br>• before control is live;<br>• with the menu, Passport, Explore or Sound open;<br>• in the chase camera;<br>• while dragging. | `pointer.js`, `isoFollowCamera.js` `pointerBlocked` / `pointerBlockerRects` |
| **Hover** | The pointer cursor appears.<br>The object brightens toward white by 0.14. This is one shared shading uniform with a box and an amount, eased over 0.12 s. It stays ≤ 1, so nothing new blooms. Floor arrows use 0.45 of that, so the asphalt under them doesn't turn into a grey slab.<br>Signpost arms, Memory Lane frames and covers also use their existing highlight. Pads raise their border.<br>A soft tick plays, at most one per 0.12 s.<br>An HTML tooltip appears: "Click to open How to drive", "Click to look at Innovation Lab", "Click to say hello to Percy". | `render/shading/chunks.js` `HOVER`, `ui/pointerTip.js`, `audio/sounds.js` |
| **Click** | A press and release under 6 px and 250 ms. Anything else is a drag, as before. A click on a target never counts toward the floor double-click.<br>• Pad or exhibit: the same `open` as Enter.<br>• Reset pad: its action.<br>• Floor arrow: the view glides down that spoke, the Back to car chip appears, and "Looking at …" is announced.<br>• Mascot: it waves, hops (not under reduced motion) and speaks for 3.5 s. | `isoFollowCamera.onTap`, `pointer.tap` |
| **Touch** | A tap is a click. A still press of 450 ms shows "Tap to …" above the object; lifting does nothing. | `pointer.js` |
| **Keyboard** | Tab from the game opens **Things in view**: up to 12 buttons for the objects on screen, left to right ("Open How to drive", "Say hello to Percy").<br>Focusing a button lights that object and shows its tooltip. Enter or Space acts. Esc returns to the game. | `ui/pointables.js`, the Esc chain in `main.js` |
| **Prop nudge** | `settings.pointer.nudge`, off by default. When on, a click on a light dynamic prop gives it an impulse along the ray (one ray per click). | `#debug` → Iso camera → Hover & click |
| **Copy** | `pointer.*` in `content/ui.json`, its schema and the content guide, plus a Controls row. A buddy without a name is "the {district} buddy": no names are invented. | |

## 2. Acceptance

| Check | Result |
|---|---|
| Every interactive object reacts within 100 ms | Nav test G1–G6: **17.2–17.6 ms**, one 60 Hz frame plus the handler. Covers the station pad, Memory Lane frame, signpost arm, newsstand cover, team wall, reset pad, floor arrow and mascot. Each showed the pointer cursor and the right tooltip, and the click acted through its real path |
| Nav test with the new cases | **86/86**: the 68 existing checks plus section G (18) |
| Section G: what must not act | • miss (G7)<br>• drag 20 px (G8: pans 0.79 m, nothing opens)<br>• 310 ms still press (G9)<br>• floor double-click still recentres (G10)<br>• HUD, minimap, menu button and open panel, 4/4 blocked (G11)<br>• menu open (G12)<br>• touch tap acts (G13)<br>• long press shows "Tap to …" and does nothing (G14)<br>• keyboard list (G15) |
| **Frame cost ≤ 0.2 ms at 1080p** | `data/pointer-cost.json`, 1920 × 1080, high, 145 targets, the real mouse swept round for 10 s: mean **0.042 ms** per frame (p95 0.1; the timer here is coarsened to 0.1 ms). Still: 0.031 ms. The first version cost 0.10 ms from layout reads; see learnings |
| No draw-call rise | • Hover in the same frame, loop stopped, off then on: **+0** for all 8 kinds on high and low (`data/pointer-frames.json`).<br>• 14 views × 3 tiers against V6: ±1 both ways. Per-object attribution (`data/attrib-v7-*.json`) shows the only differences are the `vfx:glow` transient.<br>• Sweep (101 positions): worst 114, median 76, p90 99, **identical to V6**, 0 positions higher |
| Audio | **23/23**: V5 is new. Five hovers inside the tick gap play once, peak < 0.1 |
| Lighthouse a11y, start screen | **100** (Lighthouse 12.8.2, production preview, `data/lighthouse-start.json`) |
| First load | 9.66 MB (V6 9.65) |
| Gates | • probe:feel: all targets within tolerance<br>• probe:colliders: passes<br>• content:check, privacy:scan, test:privacy, test:serve and build: OK<br>• console clean on high, medium and low (`data/tests-v7.json`) |

## 3. Notes

- **Brighten on white things.** The brighten is barely visible on white objects (Percy, the white walls). There the cursor, tooltip and tick carry the hover. Signpost arms, frames and covers have their own highlight.
- **Floor-arrow box.** It lies on the road, so the asphalt inside it lifts too. At 0.45 strength it reads as a soft highlighted patch (`hover-arrow-*.png`).
- **Coverage is per object, not per letter.** One target covers a whole exhibit: the R&R trophies (all trays), the BrightStar stars, the learning garden and the wins board.
- **Visits from a click.** A station clicked from far away counts as visited, as Explore did before. Passport stamps still need driving through the gateways.

## 4. Hand checks for the owner

1. With a real mouse and a trackpad, hover and click each kind: pad, frame, cover, signpost arm, wall, reset pad, floor arrow, mascot. Is the brighten visible enough, and the tick quiet enough?
2. A click versus a short drag on a trackpad: does 6 px / 250 ms feel right?
3. Keyboard only: Tab from the game into Things in view, then Enter and Esc.
4. On a phone: tap an exhibit, and long-press for the tooltip.
