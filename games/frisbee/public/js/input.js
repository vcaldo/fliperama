import { LEFT, RIGHT, HIGH, DIVE } from './flight.js'

const buttons = { left: LEFT, right: RIGHT, high: HIGH, dive: DIVE }
const keys = {
  ArrowLeft: LEFT, KeyA: LEFT, ArrowRight: RIGHT, KeyD: RIGHT,
  ArrowUp: HIGH, KeyW: HIGH, ArrowDown: DIVE, KeyS: DIVE,
}

export function controls(phase, confirm, pause) {
  const sources = new Map()
  const pad = document.querySelectorAll('[data-action]')
  let held = 0, tapped = 0

  function update() {
    held = 0
    for (const value of sources.values()) held |= value
    for (const button of pad) button.classList.toggle('held', Boolean(held & buttons[button.dataset.action]))
  }
  function down(source, action) {
    sources.set(source, action)
    tapped |= action
    update()
  }
  function up(source) {
    if (sources.delete(source)) update()
  }
  function clear() {
    sources.clear()
    tapped = 0
    update()
  }

  for (const button of pad) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || phase() !== 'flight') return
      event.preventDefault()
      button.setPointerCapture(event.pointerId)
      down(event.pointerId, buttons[button.dataset.action])
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => up(event.pointerId))
    }
    button.addEventListener('click', event => {
      if (event.detail === 0 && phase() === 'flight') tapped |= buttons[button.dataset.action]
    })
  }
  for (const id of ['speed', 'angle']) {
    const button = document.getElementById(id)
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || phase() !== id) return
      event.preventDefault()
      confirm()
    })
    button.addEventListener('click', event => {
      if (event.detail === 0 && phase() === id) confirm()
    })
  }

  document.addEventListener('keydown', event => {
    const current = phase()
    if (!current || event.altKey || event.ctrlKey || event.metaKey) return
    const code = event.code
    if (code === 'Escape' || code === 'KeyP') {
      event.preventDefault()
      if (!event.repeat) pause()
    } else if (['Space', 'Enter'].includes(code) && ['speed', 'angle', 'outcome'].includes(current)) {
      event.preventDefault()
      if (!event.repeat) confirm()
    } else if (current === 'flight' && keys[code]) {
      event.preventDefault()
      if (!event.repeat) down(code, keys[code])
    }
  })
  document.addEventListener('keyup', event => up(event.code))
  document.querySelector('#controls').addEventListener('contextmenu', event => event.preventDefault())
  window.addEventListener('blur', clear)
  return {
    clear,
    read() {
      const input = held | tapped
      tapped = 0
      return input
    },
  }
}
