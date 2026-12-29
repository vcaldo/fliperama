import { FIELD, CEILING, HZ, GRAVITY } from './flight.js'
import { speech } from './match.js'
import { drawHome, drawLayer, layers } from './scenery.js'

const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
const round = Math.round

function resize(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.max(1, round(canvas.clientWidth * ratio))
  const height = Math.max(1, round(canvas.clientHeight * ratio))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  return ctx
}

export function framing(field, width, height) {
  const scale = Math.min(height / 305, width / 235, Math.max(height / 385, width / 1080))
  const view = width / scale
  const start = field.launcher.x - .27 * view
  const end = field.receiver.x - .63 * view
  const t = clamp(((field.tick || 0) / HZ - 1.35) / 1.05, 0, 1)
  const left = start + (end - start) * t * t * (3 - 2 * t)
  const ground = round(height * .927)
  return {
    scale, left, ground,
    x: value => (value - left) * scale,
    y: altitude => ground - altitude * scale,
  }
}

export function drawPlayer(ctx, art, camera, player) {
  const { sx, sy, width, height, image, left, top, scale, mirror } = player
  const w = width * scale * camera.scale, h = height * scale * camera.scale
  const x = camera.x(left)
  if (mirror) {
    ctx.save()
    ctx.scale(-1, 1)
  }
  ctx.drawImage(art[image], sx, sy, width, height, mirror ? -x - w : x, camera.y(top), w, h)
  if (mirror) ctx.restore()
}

function shadow(ctx, camera, x, width) {
  const r = round(width * camera.scale)
  const h = Math.max(1, round(r * .06))
  ctx.fillStyle = '#003b4999'
  ctx.fillRect(round(camera.x(x)) - r, camera.ground - h, r * 2, h * 2)
  ctx.fillRect(round(camera.x(x)) - round(r * .7), camera.ground - 2 * h, round(r * 1.4), h * 4)
}

function paper(ctx, art, x, y, width, angle) {
  ctx.save()
  ctx.translate(round(x), round(y))
  ctx.rotate(angle)
  ctx.drawImage(art['aviao-telegram'], -width / 2, -width * 32 / 104, width, width * 64 / 104)
  ctx.restore()
}

function drawField(ctx, art, field) {
  const { width, height } = ctx.canvas
  const camera = framing(field, width, height)
  for (const layer of layers) drawLayer(ctx, art, layer, camera.left * camera.scale)
  for (const player of [field.launcher, field.receiver]) {
    shadow(ctx, camera, player.x, 106 * player.scale)
    drawPlayer(ctx, art, camera, player)
  }
  const plane = field.plane || field.launcher.hands[0]
  if (field.plane) shadow(ctx, camera, plane.x, 12)
  const rotation = field.plane ? .4 - Math.atan2(plane.vy, plane.vx) : 0
  paper(ctx, art, camera.x(plane.x), camera.y(plane.y), 38 * camera.scale, rotation)
  return camera
}

function caption(el, message, camera, canvas, field) {
  if (!message && el.hidden) return
  el.hidden = !message
  const span = el.firstElementChild
  if (!message) {
    span.textContent = ''
    return
  }
  const { speaker, text } = message
  const ratio = canvas.clientWidth / canvas.width
  const w = canvas.clientWidth, h = canvas.clientHeight
  const x = camera.x(speaker.x + speaker.direction * (speaker.action === 'dive' ||
    speaker.action === 'land' ? 120 : 37) * speaker.scale) * ratio
  const hand = speaker.hands[0]
  let y = camera.y(Math.max(speaker.head + 6, hand.y + hand.radius + 10)) * ratio
  // Place the speech behind the throw when there is room. In portrait, lift
  // the bubble clear of the outgoing path and keep its tail above the head.
  const desired = Math.min(Math.max(215, h * .62), 346, 2 * y / .855)
  const left = x < desired * 674 / 768 && x < w * .5
  const tail = (left ? 94 : 674) / 768
  const bw = round(Math.min(desired, (left ? w - x : x) * 768 / 674))
  if (left && speaker === field.launcher) {
    const { plane, tick } = field
    const vy = plane.vy + GRAVITY * tick / HZ
    const farSide = (x + bw * (1 - tail)) / (camera.scale * ratio) + camera.left
    const t = clamp((farSide - field.origin.x) / plane.vx, 0, vy / GRAVITY)
    y = Math.min(y, camera.y(field.origin.y + t * (vy - GRAVITY * t / 2) + 10) * ratio + bw * .06)
  }
  el.dataset.tail = left ? 'esquerda' : 'direita'
  el.style.left = clamp(x - bw * tail, 0, w - bw) + 'px'
  el.style.top = Math.max(0, y - bw * 328 / 768) + 'px'
  if (span.textContent === text && el.style.width === bw + 'px') return
  el.style.width = bw + 'px'
  if (span.textContent !== text) span.textContent = text
  const emoji = /\p{Extended_Pictographic}/u.test(text) && [...text].length <= 3
  span.style.fontSize = bw * (emoji ? .135 : text.length > 14 ? .087 : .116) + 'px'
  // Newly added longer pairs may need more than two lines.
  while (span.scrollHeight > span.clientHeight + 1 && parseFloat(span.style.fontSize) > 10) {
    span.style.fontSize = parseFloat(span.style.fontSize) - 1 + 'px'
  }
}

export function mapPoint(width, height, x, altitude) {
  const pad = height * .24
  return { x: pad + (width - 2 * pad) * x / FIELD, y: height * (.58 - .41 * altitude / CEILING) }
}

function minimap(ctx, art, { launcher, receiver, plane }) {
  const { width: w, height: h } = ctx.canvas
  const unit = Math.max(1, round(h / 52))
  const ground = round(h * .66)
  const background = ctx.createLinearGradient(0, 0, 0, h)
  background.addColorStop(0, '#08255b')
  background.addColorStop(1, '#075889')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i <= 16; i++) {
    const x = round(mapPoint(w, h, FIELD * i / 16, 0).x)
    ctx.fillStyle = i % 4 ? '#96edff24' : '#96edff59'
    ctx.fillRect(x, h * .15, unit, ground - h * .15)
    ctx.fillStyle = '#9bffdf'
    ctx.fillRect(x, ground, unit * 2, unit * (i % 4 ? 2 : 4))
  }
  ctx.fillStyle = '#22c699'
  ctx.fillRect(0, ground - unit, w, unit * 2)
  ctx.fillStyle = '#ceff5c'
  ctx.fillRect(0, ground - unit * 2, w, unit)
  const size = round(h * .26)
  for (const player of [launcher, receiver]) {
    const x = round(mapPoint(w, h, player.x, 0).x)
    const b = player.id === 'bobeto'
    const y = round(h * .7)
    ctx.fillStyle = '#020b2d'
    ctx.fillRect(x - size * .63, y - unit, size * 1.26, size + unit * 2)
    ctx.fillStyle = b ? '#ffdb2e' : '#30def3'
    ctx.fillRect(x - size * .56, y, size * 1.12, size)
    ctx.fillStyle = '#011438'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = round(size * 1.3) + 'px Jersey, monospace'
    ctx.fillText(b ? '7' : '11', x, y + size * .5)
    if (player === receiver) {
      ctx.fillStyle = '#fff'
      for (const sign of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(x + sign * (size * .72 + unit * (i * 2 + 1)) - unit,
            y + size / 2 - (i + 1) * unit, unit * 2, (i + 1) * unit * 2)
        }
      }
    }
  }
  const p = plane || launcher.hands[0]
  const at = mapPoint(w, h, p.x, p.y)
  paper(ctx, art, at.x, at.y, h * .39, plane ? .4 - Math.atan2(p.vy, p.vx) : 0)
}

export function renderer(art, bridge) {
  const bg = document.querySelector('#background')
  const field = document.querySelector('#field')
  const map = document.querySelector('#map')
  const bubble = document.querySelector('#speech')
  let ctx, overview

  for (const canvas of document.querySelectorAll('[data-portrait]')) {
    const id = canvas.dataset.portrait
    const facing = id === 'rotario' ? '-esquerda' : ''
    const context = canvas.getContext('2d')
    context.imageSmoothingEnabled = false
    context.drawImage(art[id + '-recepcao' + facing], facing ? 212 : 273, 100, 184, 184,
      0, 0, canvas.width, canvas.height)
  }

  return {
    resize(playing) {
      if (playing) {
        ctx = resize(field)
        overview = resize(map)
      } else {
        const background = resize(bg)
        drawHome(background, art, bridge, bg.clientWidth < bg.clientHeight)
        bg.dataset.bridge = bridge
      }
    },
    draw(game) {
      const camera = drawField(ctx, art, game.field)
      minimap(overview, art, game.field)
      caption(bubble, speech(game), camera, field, game.field)
    },
  }
}
