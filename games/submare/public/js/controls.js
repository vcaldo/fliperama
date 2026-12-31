import { LEFT, RIGHT, UP, DOWN, FIRE } from './dive.js'

const buttons = {
  ArrowLeft: LEFT, KeyA: LEFT, ArrowRight: RIGHT, KeyD: RIGHT,
  ArrowUp: UP, KeyW: UP, ArrowDown: DOWN, KeyS: DOWN, Space: FIRE,
}

export function direction(dx, dy) {
  const size = Math.hypot(dx, dy)
  if (size <= .3) return 0
  return (Math.abs(dx) <= size * .5 ? 0 : dx < 0 ? LEFT : RIGHT) |
    (Math.abs(dy) <= size * .5 ? 0 : dy < 0 ? UP : DOWN)
}

export function controls({ active, pause, beforeChange }) {
  const stick = document.querySelector('#stick')
  const knob = document.querySelector('#knob')
  const fire = document.querySelector('#fire')
  const keys = new Set()
  let steering, firing, axis = 0, trigger = false

  function clear() {
    keys.clear()
    steering = firing = undefined
    axis = 0
    trigger = false
    knob.style.transform = ''
    fire.classList.remove('pressed')
  }
  window.addEventListener('keydown', e => {
    if (!active() || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) pause()
      return
    }
    if (!buttons[e.code]) return
    e.preventDefault()
    if (e.repeat) return
    beforeChange()
    keys.add(e.code)
    if (e.code === 'Space') trigger = true
  })
  window.addEventListener('keyup', e => {
    if (!active() || !keys.has(e.code)) return
    // A tap on the speaker can move focus while Space is held for firing.
    // Releasing the trigger must not activate that button a second time.
    if (e.code === 'Space') e.preventDefault()
    beforeChange()
    keys.delete(e.code)
  })

  function steer(e) {
    if (e.pointerId !== steering?.id) return
    const dx = (e.clientX - steering.x) / steering.range
    const dy = (e.clientY - steering.y) / steering.range
    const length = Math.max(1, Math.hypot(dx, dy))
    const next = direction(dx, dy)
    if (axis !== next) beforeChange()
    axis = next
    knob.style.transform = 'translate(' + 65 * dx / length + '%, ' + 65 * dy / length + '%)'
  }
  for (const target of [stick, document.querySelector('canvas'), fire]) {
    target.addEventListener('pointerdown', e => {
      if (!active() || e.button !== 0) return
      e.preventDefault()
      if (target === fire ? firing !== undefined : steering !== undefined) return
      target.setPointerCapture(e.pointerId)
      if (target === fire) {
        beforeChange()
        firing = e.pointerId
        trigger = true
        fire.classList.add('pressed')
      } else {
        const rect = stick.getBoundingClientRect()
        steering = {
          id: e.pointerId,
          x: target === stick ? rect.x + rect.width / 2 : e.clientX,
          y: target === stick ? rect.y + rect.height / 2 : e.clientY,
          range: rect.width / 2 || 55,
        }
        steer(e)
      }
    })
    target.addEventListener('pointermove', steer)
    function release(e) {
      if (e.pointerId === steering?.id) {
        beforeChange()
        steering = undefined
        axis = 0
        knob.style.transform = ''
      }
      if (e.pointerId === firing) {
        beforeChange()
        firing = undefined
        fire.classList.remove('pressed')
      }
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) target.addEventListener(type, release)
    target.addEventListener('contextmenu', e => e.preventDefault())
  }

  return {
    clear,
    // Preserve taps shorter than a frame until a simulation step sees them.
    consumed() { trigger = false },
    read() {
      let value = axis | (trigger || firing !== undefined ? FIRE : 0)
      for (const key of keys) value |= buttons[key]
      if ((value & 3) === 3) value &= ~3
      if ((value & 12) === 12) value &= ~12
      return value
    },
  }
}
