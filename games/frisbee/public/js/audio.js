// Stream the MP3 conversions of the two supplied tracks. Effects use Web Audio.
const MUSIC_VOLUME = .1
function music(name) {
  const track = new Audio('assets/audio/' + name + '.mp3')
  track.volume = MUSIC_VOLUME
  track.loop = true
  return track
}
const intro = music('louie-louie')
const match = music('flying-disk')
let enabled = true
let home = true
let paused = false
let context
let whoosh
const effects = new Map()
const playing = new Set()
try { enabled = localStorage.getItem('frisbee:som') !== 'off' } catch {}

function update() {
  for (const track of [intro, match]) {
    if (enabled && (home ? intro : match) === track && !paused && !document.hidden) {
      // Some mobile WebViews ignore element.volume. Wait for the gain node.
      if (track.paused && (track.volume === MUSIC_VOLUME || context)) track.play().catch(() => {})
    } else track.pause()
  }
  if (!context) return
  if (enabled && !paused && !document.hidden) context.resume().catch(() => {})
  else context.suspend().catch(() => {})
}

function unlock() {
  if (!enabled) return
  if (!context && window.AudioContext) {
    context = new AudioContext()
    for (const track of [intro, match]) {
      if (track.volume === MUSIC_VOLUME) continue
      const gain = context.createGain()
      gain.gain.value = MUSIC_VOLUME
      context.createMediaElementSource(track).connect(gain).connect(context.destination)
    }
    for (const name of ['voo', 'pegada', 'queda', 'aterrissagem', 'acerto', 'erro']) {
      fetch('assets/audio/' + name + '.mp3').then(response => response.arrayBuffer())
        .then(data => context.decodeAudioData(data))
        .then(buffer => effects.set(name, buffer))
        .catch(() => {}) // A failed download should not block the match.
    }
  }
  update()
}

function play(name, delay = 0) {
  if (!effects.has(name) || !enabled || paused) return
  const source = context.createBufferSource()
  source.buffer = effects.get(name)
  const gain = context.createGain()
  gain.gain.value = name === 'voo' ? 1.65 : .45
  source.connect(gain).connect(context.destination)
  source.onended = () => playing.delete(source)
  playing.add(source)
  source.start(context.currentTime + delay)
  return source
}

function stopFlight() {
  whoosh?.stop()
  whoosh = null
}

export const sound = {
  get enabled() { return enabled },
  toggle() {
    enabled = !enabled
    try { localStorage.setItem('frisbee:som', enabled ? 'on' : 'off') } catch {}
    if (enabled) unlock()
    else update()
  },
  home(value) {
    home = value
    // Cancel scheduled effects too, e.g. when leaving a paused dive.
    for (const source of playing) source.stop()
    whoosh = null
    const previous = home ? match : intro
    previous.currentTime = 0
    update()
  },
  pause(value) {
    paused = value
    update()
  },
  flight() {
    stopFlight()
    whoosh = play('voo')
  },
  land() {
    play('queda')
    play('aterrissagem', .1)
  },
  finish(caught, diving) {
    stopFlight()
    if (caught) {
      play('pegada')
      if (diving) play('aterrissagem', .1)
    }
    play(caught ? 'acerto' : 'erro', caught ? .22 : 0)
  },
}

document.addEventListener('pointerdown', unlock)
document.addEventListener('keydown', unlock)
document.addEventListener('visibilitychange', update)
update()
