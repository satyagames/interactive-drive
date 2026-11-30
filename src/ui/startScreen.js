import { t } from '../content/ui.js'

/**
 * Loading and Start (doc 05 §5, doc 16 V6): a light layer over the warm floor
 * -- the title and "USI Pursuits COE · 10 Years" at the top, a thin progress
 * line, then a Start button -- while the floor label at the gate
 * (`world/openingSigns.js`) says the same in the world. Pressing Start is the
 * visitor's first gesture, so it is also what unlocks the sound (src/audio/
 * listens for it).
 *
 * The progress bar is a real `role="progressbar"`; "Ready" is announced
 * when Start appears, and Start takes focus so Enter or Space begins.
 */
export function createStartScreen({ root }) {
  const bar = root.querySelector('.start__bar')
  const progressbar = root.querySelector('[role="progressbar"]')
  const status = root.querySelector('.start__status')
  const button = root.querySelector('.start__button')
  let shown = 0

  /** 0..1. Never goes backwards (stages report independently). */
  function setProgress(fraction) {
    shown = Math.max(shown, Math.min(Math.max(fraction, 0), 1))
    const percent = Math.round(shown * 100)
    bar.style.transform = `scaleX(${shown})`
    progressbar.setAttribute('aria-valuenow', String(percent))
  }

  /** Loading finished: show Start; `onStart` runs once, on the click. */
  function ready(onStart) {
    setProgress(1)
    root.classList.add('is-ready')
    status.textContent = t('start.ready')
    button.hidden = false
    button.focus()
    button.addEventListener('click', () => {
      root.classList.add('is-leaving')
      // Fade out, then take it out of the accessibility tree entirely.
      setTimeout(() => {
        root.hidden = true
      }, 450)
      onStart()
    }, { once: true })
  }

  function fail(message) {
    status.textContent = message
    root.classList.add('is-failed')
  }

  return {
    setProgress,
    ready,
    fail,
    /** 0..1, as shown. */
    get progress() {
      return shown
    },
  }
}
