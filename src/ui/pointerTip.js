/**
 * The hover tooltip for things in the world (doc 16 V7, `world/pointer.js`): one line beside the cursor, or above
 * the object for a touch long-press or keyboard focus. Visual only (`pointer-events: none`); what it says is
 * also the hovered button's name in the keyboard list and the HUD hint once the car is there.
 *
 * It is moved every frame, so it never reads layout then: its size is measured once per new text, and the
 * transform is written only when the rounded position changes.
 */
export function createPointerTip(root) {
  root.setAttribute('role', 'tooltip')
  root.hidden = true
  let text = ''
  let w = 0
  let h = 0
  let placed = ''
  const OFFSET = 16

  return {
    show(next, x, y, { cursor = true } = {}) {
      const wasHidden = root.hidden
      if (wasHidden) root.hidden = false
      if (next !== text || wasHidden) {
        if (next !== text) {
          text = next
          root.textContent = next
        }
        w = root.offsetWidth
        h = root.offsetHeight
      }
      // Beside the cursor (below-right), or centred above a point; always kept on screen.
      let left = cursor ? x + OFFSET : x - w / 2
      let top = cursor ? y + OFFSET : y - h - 10
      left = Math.round(Math.min(Math.max(left, 8), window.innerWidth - w - 8))
      top = Math.round(Math.min(Math.max(top, 8), window.innerHeight - h - 8))
      const at = `translate(${left}px, ${top}px)`
      if (at !== placed) {
        placed = at
        root.style.transform = at
      }
    },
    hide() {
      if (root.hidden) return
      root.hidden = true
    },
    get text() {
      return root.hidden ? '' : text
    },
  }
}
