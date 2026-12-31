import { BOAT_WIDTH, CREW, HZ, SURFACE, sharkOffset } from './dive.js'
import { interpolate as lerp } from './clock.js'
import { sprites } from './sprites.js'

const WIDTH = 960, HEIGHT = 540, WATER = 82
const skies = [
  ['#288bff', '#72e1ff', '#fff8ba', '#e7fcff', '#408ab6', '#18507b', '#106674'],
  ['#9f66db', '#ff9072', '#ffde8e', '#ffc397', '#ae649b', '#653571', '#482451'],
  ['#20145c', '#214597', '#568fe1', '#7664bd', '#393e88', '#1d2161', '#13194d'],
]

function backdrop(region, reef) {
  const bg = document.createElement('canvas')
  bg.width = WIDTH * 1.5
  bg.height = HEIGHT * 1.5
  const g = bg.getContext('2d', { alpha: false })
  const colors = skies[region]
  g.scale(3, 3)
  const water = WATER / 2
  const gradient = g.createLinearGradient(0, 0, 0, water)
  gradient.addColorStop(0, colors[0])
  gradient.addColorStop(.62, colors[1])
  gradient.addColorStop(1, colors[2])
  g.fillStyle = gradient
  g.fillRect(0, 0, 480, water + 1)
  const rect = (color, x, y, w, h) => {
    g.fillStyle = color
    g.fillRect(Math.round(x), Math.round(y), w, h)
  }
  if (region === 2) {
    for (let i = 1; i < 80; i++) rect('#eafaff', (i * 181) % 480, (i * i * 7) % 32, 1, 1)
  }
  for (const [x, y] of [[43, 9], [136, 19], [303, 8], [424, 16]]) {
    for (const [u, v, w, h] of [[-5, 6, 55, 2], [4, 3, 35, 3], [11, 0, 12, 4], [25, 2, 6, 1], [51, 7, 7, 1]]) {
      rect(colors[3], x + u, y + v, w, h)
    }
  }
  // Three receding strips of headlands leave a clear silhouette for the boat.
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < 480; x++) {
      const coast = Math.min(x, 480 - x)
      const hill = 13 - coast * 0.077 + 4 * Math.cos(x * .09 + layer) + 2 * Math.sin(x * .23 - layer)
      const h = Math.ceil(Math.max(0, hill - layer * 4.7 + Math.sin(x * 13 + layer)))
      if (h) rect(colors[4 + layer], x, water - h, 1, h)
    }
  }
  g.drawImage(reef, 0, water, 480, 270 - water)
  if (region) rect(region === 1 ? '#62087044' : '#09053c88', 0, water, 480, 270 - water)
  return bg
}

function scenery(g, time, surface, height, night) {
  // Distant shoals and suspended plankton move independently of the hazards.
  g.fillStyle = night ? '#81ffe746' : '#041d7644'
  for (let i = 0; i < 16; i++) {
    const x = ((time * 16 + i * 21 + 610 * (i % 2)) % 1170) - 100
    const y = surface + (height - surface) * (i % 2 ? .72 : .34) + Math.sin(time + i * 1.7) * 17
    g.fillRect(x, y, 10, 4)
    g.fillRect(x - 3, y - 1, 3, 6)
    g.fillRect(x + 10, y + 1, 2, 2)
  }
  for (let i = 0; i < 66; i++) {
    const x = (i * 89.2 + 8 * Math.sin(time * .65 + i)) % WIDTH
    const y = height - (time * (7 + i % 9) + i * i * 13.77) % (height - surface)
    const size = i % 4 ? 1.8 : 3.2
    g.fillStyle = i % 4 ? '#b9ffff58' : '#9df8ff8a'
    g.fillRect(x, y, size, size)
  }
  g.fillStyle = '#eaffff'
  for (let i = 0; i < 64; i++) {
    const x = i * 15
    const y = surface + Math.sin(i * .6 + time * 3) * 2
    g.fillRect(x, y - 1, 16, 3.2)
    if (i % 3 === 0) g.fillRect(x + 9 * Math.sin(i + time * 2), y + 5, 10 + Math.sin(i + time) * 8, 1.7)
  }
}

function bubble(g, x, y, size) {
  g.strokeStyle = '#c9faff99'
  g.lineWidth = 1
  g.beginPath()
  g.arc(x, y, size, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = '#faffff'
  g.fillRect(x - size * .5, y - size * .8, 1.5, 1.5)
}

function stamp(g, frames, phase, x, y, width, direction = 1, tilt = 0) {
  const img = frames[Math.floor(phase * frames.length) % frames.length]
  const height = width * img.height / img.width
  g.save()
  g.translate(x, y)
  g.scale(direction, 1)
  if (tilt) g.rotate(tilt)
  g.drawImage(img, -width / 2, -height / 2, width, height)
  g.restore()
}

function caption(g, text, x, y, color, size) {
  g.textAlign = 'center'
  g.font = size + 'px Jersey, sans-serif'
  g.lineWidth = size / 5
  g.lineJoin = 'round'
  g.strokeStyle = '#041848'
  g.strokeText(text, x, y)
  g.fillStyle = color
  g.fillText(text, x, y)
}

function arrow(g, x, y, sign, color, k) {
  g.save()
  g.translate(x, y)
  g.scale(k, sign * k)
  for (const dy of [3, 0]) {
    g.fillStyle = dy ? '#062448' : color
    g.fillRect(-10, dy - 4, 5, 5)
    g.fillRect(5, dy - 4, 5, 5)
    g.fillRect(-6, dy, 12, 4)
    g.fillRect(-3, dy + 4, 6, 3)
  }
  g.restore()
}

function projectile(g, x, y, dir, friendly, k) {
  g.fillStyle = friendly ? '#8dfbff90' : '#fd447abe'
  g.fillRect(x, y - 2 * k, dir * -36 * k, 4 * k)
  g.fillStyle = friendly ? '#31f4ff' : '#ff2955'
  g.fillRect(x - 19, y - 4.2 * k, 38, 8.4 * k)
  g.fillStyle = friendly ? '#f0ffff' : '#ffdb8d'
  g.fillRect(x - 15, y - 2.4 * k, 30, 4.8 * k)
}

function burst(g, effect, age, vert, k, quiet) {
  const { kind, x, y, value } = effect
  const good = kind === 'dock' || kind === 'pickup' || kind === 'life'
  const color = good ? '#84ffca' : '#ffeb69'
  const cy = y * vert
  const radius = kind === 'dock' ? 254 : good ? 58 : 88
  const t = Math.min(1, age * 1.45)
  if (t < 1 && !quiet) {
    g.globalAlpha = 1 - t
    g.strokeStyle = color
    g.lineWidth = 5 * (1 - t) + 1
    g.beginPath()
    g.arc(x, cy, radius * (1 - (1 - t) ** 3), 0, 2 * Math.PI)
    g.stroke()
    for (let i = 0; i < 14; i++) {
      const d = (14 + i * 5) * (t + .25)
      const size = 8 * (1 - t) + 1
      g.fillStyle = i % 2 ? color : good ? 'white' : '#ff7946'
      const angle = i * 2.4 + x
      g.fillRect(x + Math.sin(angle) * d, cy + Math.cos(angle) * d - 15 * t, size, size)
    }
  }
  g.globalAlpha = Math.min(1, (1 - age) * 4)
  const label = {
    pickup: '+1', air: 'Sem ar!', crash: '−1 vida', empty: 'Voltou vazio!',
    early: '−1 mergulhadora', life: 'Vida extra!', dock: 'Resgate completo!',
  }[kind] || '+' + value
  const pos = cy < 140 * k ? cy + 74 * k : cy - (18 + 45 * age) * k
  caption(g, label, Math.max(105, Math.min(WIDTH - 105, x)), pos, color, 30 * k)
  g.globalAlpha = 1
}

const toX = x => x * 6
const toY = y => WATER + (y - SURFACE - 5.5) * 4.12
const sharkColors = [0, 1, 2, 3, 4, 1, 0, 3]

export function renderer(canvas, reef) {
  const g = canvas.getContext('2d', { alpha: false })
  const art = sprites()
  const backdrops = skies.map((_, region) => backdrop(region, reef))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const effects = [], wake = []
  const beam = g.createLinearGradient(28, 0, 140, 0)
  beam.addColorStop(0, '#fffcca89')
  beam.addColorStop(.4, '#fffbb639')
  beam.addColorStop(1, '#fffbb600')
  let vert, k, height, pitch, lastTime, lastBubble

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5, 1920 / w, 1280 / h)
    if (height && canvas.width === Math.round(w * ratio) && canvas.height === Math.round(h * ratio)) return
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    const scale = canvas.width / WIDTH
    g.setTransform(scale, 0, 0, scale, 0, 0)
    height = canvas.height / scale
    vert = height / HEIGHT
    k = Math.min(1.34, Math.sqrt(vert))
  }

  function paint(s, fraction) {
    if (!height) return
    const x = (o, offset) => toX(lerp(o.px, o.x, fraction) + offset)
    const y = (o, offset) => toY(lerp(o.py, o.y, fraction) + offset) * vert
    const time = Math.max(0, s.tick - 1 + fraction) / HZ
    const quiet = reduced.matches
    const ambient = quiet ? 0 : time
    const surface = WATER * vert
    const p = s.sub, px = x(p, 8), py = y(p, 5.5)
    const bob = Math.sin(ambient * 2.8)
    const drift = quiet ? 0 : (WIDTH / 2 - px) / WIDTH * 22
    const region = s.level % skies.length
    g.drawImage(backdrops[region], drift - 12, 0, WIDTH + 24, height)
    const sun = [705, 224, 760][region] + drift
    g.fillStyle = region === 2 ? '#f5ffff' : '#fffed8'
    for (let i = -10; i <= 10; i++) {
      const r = Math.round(Math.sqrt(105 - i * i)) * 2 * k
      g.fillRect(sun - r, (region === 1 ? .57 : .43) * surface + i * 2 * k, r * 2, 2 * k + .5)
    }
    if (s.boat) {
      stamp(g, art.boat, ambient * 1.8, x(s.boat, BOAT_WIDTH / 2),
        surface - 14 * k + bob, toX(BOAT_WIDTH) * k)
    }
    scenery(g, ambient, surface, height, region === 2)
    if ((s.aboard === CREW || (s.aboard && s.air <= 16)) && s.phase === 'active') {
      for (const u of [210, 480, 750]) arrow(g, u, surface + 23 * k + bob * 3, -1, '#9dffbd', k)
    }

    for (const lane of s.lanes) {
      const frames = lane.armed ? art.hunter : art.sharks[sharkColors[s.level % 8]]
      const phase = time * (lane.armed ? 3.8 : 1.64) + lane.base / 24
      const v = toY(lane.base + (lane.armed ? 5.5 : 3.5 + sharkOffset(time * HZ))) * vert
      for (let slot = 0; slot < 3; slot++) {
        if (!(lane.copies & (1 << slot))) continue
        const u = x(lane, 4 - slot * lane.dir * 16)
        if (u < -65 || u > WIDTH + 65) continue
        stamp(g, frames, phase + slot / 3, u, v, (lane.armed ? 68 : 70) * k, lane.dir,
          lane.armed ? 0 : Math.cos(time * 5 + lane.base) * .052)
      }
      const b = lane.missile
      if (b) {
        projectile(g, x(b, 4), y(b, .5), b.vx, false, k)
        projectile(g, x(b, 4) + b.vx * 7, y(b, 3.5), b.vx, false, k)
      }
    }
    for (let lane = 0; lane < s.lanes.length; lane++) {
      const { diver: d, dir, vx } = s.lanes[lane]
      if (!d.active) continue
      const u = x(d, 4), v = y(d, 7)
      const phase = time * (d.vx === vx ? 2.2 : 1.38) + d.y / 50
      // Keep the swimmer at 59 units wide and leave room for the flag.
      const frames = art.divers[lane % art.divers.length]
      stamp(g, frames, phase, u, v, 59 * 68 / 52 * k, dir, .095 * Math.sin(phase * 3.14))
      if (s.aboard < CREW) arrow(g, u + dir * 10 * k, v - (28 + 3 * bob) * k, 1, '#63ffb7', k * .83)
      if (!quiet) {
        for (let i = 0; i < 3; i++) {
          const f = (time * .78 + i / 3) % 1
          bubble(g, u + dir * (23 - 14 * f) * k, v - (6 + f * 47) * k, 1.1 + 1.7 * f)
        }
      }
    }
    if (s.shot) projectile(g, x(s.shot, 4), y(s.shot, .5), Math.sign(s.shot.vx), true, k)

    // Leave bubbles behind at their emission point, even when the sub reverses.
    pitch += (p.vy * .16 - pitch) * (1 - Math.exp(-19 * (time - lastTime)))
    lastTime = time
    if (!quiet && time - lastBubble > .043 && py > surface + 5 && s.phase === 'active') {
      lastBubble = time
      wake.push({ x: px - p.dir * 42 * k, y: py / vert, dir: p.dir, born: time, size: s.tick % 3 })
    }
    for (let i = wake.length - 1; i >= 0; i--) {
      const b = wake[i], age = time - b.born, v = b.y * vert - 48 * age
      if (age > .66 || v < surface) wake.splice(i, 1)
      else {
        g.globalAlpha = 1 - age
        bubble(g, b.x - b.dir * 54 * age + 5 * Math.sin(b.born * 33 + age * 10), v, (1.3 + b.size) * k)
      }
    }
    g.globalAlpha = 1
    if (s.phase !== 'explosion') {
      const angle = quiet ? 0 : pitch + bob * .023
      g.save()
      g.translate(px, py)
      g.scale(p.dir * k, k)
      g.rotate(angle)
      g.fillStyle = beam
      g.beginPath()
      g.moveTo(29, 11)
      g.lineTo(140, 3)
      g.lineTo(140, 62)
      g.lineTo(30, 16)
      g.fill()
      g.restore()
      stamp(g, art.sub, time * 3.6, px, py + bob * 1.7, 103 * k, p.dir, angle)
      if (py < surface + 18 * k) {
        g.fillStyle = '#d7ffffcd'
        for (let i = 0; i < 9; i++) g.fillRect(px + (i - 4.5) * 11 * k, surface + 5 + Math.sin(i + ambient * 7) * 2, 10 * k, 3)
      }
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const age = Math.max(0, time - effects[i].time)
      if (age >= 1) effects.splice(i, 1)
      else burst(g, effects[i], age, vert, k, quiet)
    }
    const message = s.phase === 'deliver' ? (s.air ? 'Bônus de ar  +20' : 'Resgate  +' + s.diverScore) :
      s.phase === 'fill' ? 'Enchendo o tanque…' :
      s.phase !== 'active' ? '' : s.aboard === CREW ? 'Suba à superfície!' :
      s.air <= 16 ? (s.aboard ? 'Suba à superfície!' : 'Resgate uma mergulhadora!') :
      p.y === SURFACE ? 'Mergulhe ↓' : ''
    if (message) caption(g, message, WIDTH / 2, height - 19 * k, '#ffef80', 32 * k)
  }

  return {
    paint, resize,
    reset() {
      effects.length = wake.length = 0
      pitch = lastTime = lastBubble = 0
    },
    effect(kind, target, value, tick) {
      if (!['dock', 'pickup', 'hit', 'crash', 'empty', 'early', 'life', 'air'].includes(kind)) return
      const center = kind === 'hit' ? 0 : kind === 'pickup' ? 4 : 8
      const x = toX(target.x + center)
      const y = toY(target.y + (kind === 'hit' ? 0 : kind === 'pickup' ? 7 : 5.5))
      effects.push({ kind, x, y, value, time: tick / HZ })
    },
  }
}
