/* Música, bordões, apitos e efeitos gerados por código. */
import { config } from './config.js'
const music = new Audio('assets/musica.mp3')
music.loop = true
music.preload = 'auto'
const clip = src => {
  const a = new Audio(src)
  a.preload = 'auto'
  return a
}
const whistle = { start: clip('assets/apito-inicio.mp3'), end: clip('assets/apito-fim.mp3') }
const goals = Array.from({ length: config.goalSounds }, (_, i) => clip('assets/gol-' + (i + 1) + '.mp3'))
let prefs = { muted: false, music: 0.1, effects: 0.1 }
let ctx = null,
  last = -1,
  voice = null,
  duck = 1,
  unlocked = false,
  fade = 0

const play = a => {
  const p = a.play()
  if (p) p.catch(() => {})
}
function apply() {
  music.muted = prefs.muted
  music.volume = prefs.music * duck
  for (const a of [whistle.start, whistle.end, ...goals]) {
    a.muted = prefs.muted
  }
  whistle.start.volume = whistle.end.volume = prefs.effects * 0.55
  goals.forEach(a => {
    a.volume = prefs.effects
  })
}
function duckTo(target) {
  clearInterval(fade)
  fade = setInterval(() => {
    duck += Math.sign(target - duck) * Math.min(0.08, Math.abs(target - duck))
    music.volume = prefs.music * duck
    if (Math.abs(duck - target) < 0.001) clearInterval(fade)
  }, 30)
}
goals.forEach(a =>
  a.addEventListener('ended', () => {
    if (voice === a) {
      voice = null
      duckTo(1)
    }
  }),
)

function tone(from, to, time, vol, type) {
  if (!ctx || prefs.muted || ctx.state !== 'running') return
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + time)
  g.gain.setValueAtTime(Math.max(0.0002, vol * prefs.effects), t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + time)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + time)
}

export const sound = {
  configure(p) {
    prefs = p
    apply()
  },
  /* o navegador só libera som depois de um clique ou tecla */
  unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (AC) ctx = new AC()
    }
    if (ctx && ctx.state === 'suspended') ctx.resume()
    if (!unlocked || music.paused) {
      unlocked = true
      if (!document.hidden) play(music)
    }
  },
  suspend(off) {
    if (!unlocked) return
    if (off) music.pause()
    else play(music)
  },
  whistle(kind) {
    const a = whistle[kind]
    a.currentTime = 0
    play(a)
  },
  goal() {
    this.stopVoice()
    let i
    do {
      i = Math.floor(Math.random() * goals.length)
    } while (i === last)
    last = i
    voice = goals[i]
    voice.currentTime = 0
    duckTo(0.2)
    play(voice)
  },
  stopVoice() {
    if (voice) {
      voice.pause()
      voice = null
    }
    duckTo(1)
  },
  kick() {
    tone(210, 55, 0.13, 0.55, 'triangle')
  },
  super() {
    tone(900, 60, 0.5, 0.35, 'sawtooth')
    tone(160, 40, 0.4, 0.7, 'sine')
  },
  bounce(p) {
    if (p > 0.15) tone(150, 70, 0.08, 0.35 * p, 'sine')
  },
  post(p) {
    tone(1250, 1130, 0.35, 0.1 + 0.25 * p, 'triangle')
  },
  ready() {
    tone(520, 1040, 0.18, 0.12, 'triangle')
  },
  beep(hi) {
    tone(hi ? 880 : 440, hi ? 880 : 440, 0.12, 0.18, 'square')
  },
}
