import { AIR } from './dive.js'

// The volume reduction is baked into the MP3s. Play each at its native level.
const effects = {
  fire: 'fireTorpedo', pickup: 'rescueDiver', land: 'deliverDiver',
  crash: 'destroyPlayer', air: 'destroyPlayer', empty: 'destroyPlayer',
}
const shark = 'destroyShark', submarine = 'destroyEnemySub'
const fill = 'refitOxygen', warning = 'lowOxygen', bonus = 'dropOxygen'
export const clips = [...new Set([...Object.values(effects), shark, submarine, fill, warning, bonus])]
const file = name => new URL('../sounds/' + name + '.mp3?v=2', import.meta.url)

async function decode(ctx, name) {
  const response = await fetch(file(name))
  if (!response.ok) throw new Error('Efeito sonoro indisponível.')
  return ctx.decodeAudioData(await response.arrayBuffer())
}

// Only create and resume the audio context in response to a user gesture.
// Decode each file once. As in the supplied script, the same sample cannot
// overlap itself. Other effects can still sound during an oxygen cue.
export function mixer(open = () => new AudioContext({ latencyHint: 'interactive' }), load = decode) {
  let ctx, cue
  const buffers = new Map()
  const elements = new Map()
  const voices = new Map()

  function unlock() {
    if (ctx === undefined) {
      try { ctx = open() } catch { ctx = null }
    }
    try {
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
      for (const name of clips) {
        if (buffers.has(name) || elements.has(name)) continue
        if (!ctx) {
          // Embedded browsers can offer MP3 playback without Web Audio.
          const element = new Audio(file(name).href)
          element.preload = 'auto'
          elements.set(name, element)
          continue
        }
        buffers.set(name, load(ctx, name).catch(() => {
          buffers.delete(name) // retry on the next gesture, never block the game
        }))
      }
    } catch { /* Audio is optional in embedded browsers. */ }
  }

  function stop(name) {
    const voice = voices.get(name)
    voices.delete(name)
    voice?.stop?.()
  }

  async function play(name, loop = false, offset = 0) {
    if (voices.has(name) || (!buffers.has(name) && !elements.has(name))) return
    const voice = {}
    voices.set(name, voice)
    const ended = () => {
      if (voices.get(name) === voice) voices.delete(name)
    }
    try {
      const element = elements.get(name)
      if (element) {
        element.loop = loop
        element.onended = element.onerror = ended
        const seek = () => { if (Number.isFinite(element.duration)) element.currentTime = element.duration * offset }
        element.onloadedmetadata = seek
        seek()
        voice.stop = () => {
          element.pause()
          element.onloadedmetadata = element.onended = element.onerror = null
        }
        await element.play()
        return
      }
      const buffer = await buffers.get(name)
      if (voices.get(name) !== voice) return // paused, muted or changed phase while decoding
      if (!buffer) return ended()
      const source = ctx.createBufferSource()
      voice.stop = () => source.stop()
      source.buffer = buffer
      source.loop = loop
      source.onended = ended
      source.connect(ctx.destination)
      source.start(0, buffer.duration * offset)
    } catch { ended() }
  }

  return {
    unlock,
    effect(kind, target) {
      const name = kind === 'hit' ? (target.armed ? submarine : shark) : effects[kind]
      if (name) play(name)
    },
    sync(s) {
      const next = s.phase === 'fill' && s.air < AIR ? fill :
        s.phase === 'deliver' && s.air > 0 ? bonus :
        s.phase === 'active' && s.air <= AIR / 4 ? warning : undefined
      if (cue === next) return
      if (cue) stop(cue)
      cue = next
      // At a partial refill (or after a pause), start at the remaining part of the sound.
      if (cue) play(cue, cue !== fill, cue === fill ? s.air / AIR : 0)
    },
    silence() {
      cue = undefined
      for (const name of voices.keys()) stop(name)
    },
  }
}

export function soundButtons() {
  const audio = mixer()
  let enabled = true
  try { enabled = localStorage.getItem('submare-sound') !== 'off' } catch {}
  const buttons = document.querySelectorAll('.sound')
  function reflect() {
    const label = enabled ? 'Desligar som' : 'Ligar som'
    for (const button of buttons) {
      button.setAttribute('aria-label', label)
      button.setAttribute('aria-pressed', String(enabled))
      button.title = label
      button.querySelector('use').setAttribute('href', enabled ? '#volume' : '#mute')
      const span = button.querySelector('span')
      if (span) span.textContent = label
    }
  }
  for (const button of buttons) button.onclick = () => {
    enabled = !enabled
    if (enabled) audio.unlock()
    else audio.silence()
    try { localStorage.setItem('submare-sound', enabled ? 'on' : 'off') } catch {}
    reflect()
  }
  reflect()
  return {
    unlock() { if (enabled) audio.unlock() },
    effect(kind, target) { if (enabled) audio.effect(kind, target) },
    sync(state) { if (enabled) audio.sync(state) },
    silence: audio.silence,
  }
}
