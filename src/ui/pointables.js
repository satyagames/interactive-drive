import { settings } from '../config.js'
import { t } from '../content/ui.js'

/**
 * "Things in view" (doc 16 V7): the keyboard way to what the mouse can hover and click. Tab from the game moves
 * into a short list of native buttons, one per interactive object on screen now (`pointer.inView()`), left to
 * right. Focusing one lights the object and shows its tooltip above it; Enter or Space acts on it, exactly as a
 * click would; Esc (main.js) or Tab past the end goes back to the game.
 *
 * The list is out of sight until focus enters it, then shows as a small panel. It is rebuilt every
 * `pointer.listInterval` s while it has focus (and once when focus arrives), reusing each target's button, so
 * the focused one is never pulled out from under the visitor unless its object has left the screen.
 */
const LIST_KEYS = {
  open: ['pointer.listOpen', 'label'],
  act: ['pointer.listAct', 'action'],
  go: ['pointer.listGo', 'place'],
  greet: ['pointer.listGreet', 'name'],
}

export function createPointables({ root, pointer, gameFocus }) {
  root.dataset.capturesKeys = '' // arrows and Space belong to the list, not the car
  root.classList.add('pointables')
  const title = document.createElement('h2')
  title.id = 'pointables-title'
  title.className = 'pointables__title'
  title.textContent = t('pointer.listTitle')
  const list = document.createElement('ul')
  list.className = 'pointables__list'
  const empty = document.createElement('p')
  empty.className = 'pointables__empty'
  empty.textContent = t('pointer.listEmpty')
  root.setAttribute('aria-labelledby', title.id)
  root.replaceChildren(title, list, empty)

  /** target -> its <li> */
  const items = new Map()
  let clock = 0
  let within = false

  const labelOf = (target) => {
    const [key, field] = LIST_KEYS[target.kind] ?? LIST_KEYS.open
    return t(key, { [field]: target.name() })
  }

  function itemFor(target) {
    let li = items.get(target)
    if (!li) {
      li = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      button.addEventListener('focus', () => pointer.focus(target))
      button.addEventListener('click', () => pointer.activate(target))
      li.append(button)
      items.set(target, li)
    }
    const button = li.firstChild
    const text = labelOf(target)
    if (button.textContent !== text) button.textContent = text
    return li
  }

  function rebuild() {
    const view = pointer.inView()
    const keep = new Set(view.map((v) => v.target))
    const active = document.activeElement
    let lostFocus = false
    for (const [target, li] of items) {
      if (keep.has(target)) continue
      if (li.contains(active)) lostFocus = true
      li.remove()
      items.delete(target)
    }
    view.forEach((entry, i) => {
      const li = itemFor(entry.target)
      if (list.children[i] !== li) list.insertBefore(li, list.children[i] ?? null)
    })
    empty.hidden = view.length > 0
    // The focused object left the screen: the next one takes focus (or the list's title, when it is empty).
    if (lostFocus) {
      const next = list.querySelector('button')
      if (next) next.focus()
      else {
        pointer.focus(null)
        title.tabIndex = -1
        title.focus()
      }
    }
  }

  // A tab stop that is always there, so Tab from the game can reach the list even before it has buttons.
  const entry = document.createElement('button')
  entry.type = 'button'
  entry.className = 'pointables__entry'
  entry.textContent = t('pointer.listTitle')
  const enter = () => {
    rebuild()
    list.querySelector('button')?.focus()
  }
  entry.addEventListener('focus', (event) => {
    // Shift+Tab back out of the list: on to the game, not round again.
    if (root.contains(event.relatedTarget)) gameFocus.focus()
    else enter()
  })
  entry.addEventListener('click', enter)
  root.prepend(entry)

  root.addEventListener('focusin', () => {
    within = true
    root.classList.add('is-open')
  })
  root.addEventListener('focusout', (event) => {
    if (root.contains(event.relatedTarget)) return
    within = false
    root.classList.remove('is-open')
    pointer.focus(null)
  })

  return {
    update(dt) {
      if (!within) return
      clock += dt
      if (clock < settings.pointer.listInterval) return
      clock = 0
      rebuild()
    },
    /** Focus is in the list (Esc then goes back to the game rather than opening the menu). */
    get hasFocus() {
      return within
    },
    leave() {
      within = false
      root.classList.remove('is-open')
      pointer.focus(null)
      gameFocus.focus()
    },
    /** Buttons now listed (the nav test). */
    get buttons() {
      return [...list.querySelectorAll('button')]
    },
  }
}
