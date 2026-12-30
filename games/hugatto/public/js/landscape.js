import { RULES } from './game.js'
import { BODY, INSET, JOIN, LAYERS, layerFrame } from './scenes.js'

const floor = RULES.floor
const wrap = (x, period) => ((x % period) + period) % period
function sprite(w, h, draw) {
  const img = document.createElement('canvas')
  img.width = w
  img.height = h
  const ctx = img.getContext('2d')
  const rect = (x, y, width, height, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, width, height)
  }
  draw(rect)
  return img
}

const ground = sprite(144, 23, (r) => {
  r(0, 0, 144, 23, '#cf7443')
  for (let i = 0; i < 12; i++) {
    const x = i * 12
    const n = (i * 41) % 7
    r(x, 9, 12, 5 + n, '#e6904b')
    r(x + 3, 16 + n, 8, 3, '#df8349')
    r(x, 11 + n, 5, 3, '#f3aa5b')
    r(x + 1, 10 + n, 3, 1, '#ffc868')
    r(x + 8, 14 + (n % 4), 2, 2, '#b45d40')
    r(x + 5, 21, 5, 2, '#b45d40')
  }
  r(0, 0, 144, 10, '#9d4c38')
  r(0, 0, 144, 9, '#354532')
  r(0, 1, 144, 7, '#309342')
  r(0, 1, 144, 5, '#70c934')
  r(0, 1, 144, 3, '#b1e943')
  r(0, 1, 144, 1, '#eaff7b')
  for (let i = 0; i < 18; i++) {
    const x = i * 8
    const n = i * 7 % 3
    r(x + 1, 3, 3, 2, '#a0e73b')
    r(x + 6, 2, 1, 1, '#e2ff77')
    r(x + 1, 8, 4, 2 + n, '#733e32')
    r(x + 1, 7, 4, 2 + n, '#2b753b')
    r(x + 2, 6, 2, 2 + n, '#47ad33')
    r(x + 1, 5, 4, 2, '#76cc33')
    r(x + 6, 5, 1, 2, '#43a330')
  }
})

const meadow = sprite(148, 14, (r) => {
  for (let i = 0; i < 10; i++) {
    const x = (i * 43) % 144
    const y = 10 + i % 3
    r(x, y, 1, 2, '#42973c')
    r(x + 1, y + 1, 1, 3, '#42973c')
    r(x + 2, y - 2, 1, 5, '#8ad33f')
    r(x + 3, y, 1, 4, '#42973c')
    r(x + 4, y - 1, 1, 2, '#66b838')
  }
  for (const [x, y, color] of [[15, 5, '#ff7374'], [21, 7, '#fffdf1'], [84, 6, '#fffdf1'], [126, 7, '#ffe83b']]) {
    r(x, y, 1, 14 - y, '#368542')
    r(x - 2, y + 3, 2, 2, '#60b832')
    r(x + 1, y + 5, 2, 2, '#39983c')
    r(x - 2, y - 1, 5, 3, color)
    r(x - 1, y - 2, 3, 5, color)
    r(x - 1, y, 2, 1, '#ffac28')
    r(x, y - 1, 1, 2, '#ffca28')
  }
})

export function sparkle(ctx, x, y, p, color = '#fff') {
  ctx.fillStyle = color
  ctx.fillRect(x - p / 2, y - 3.5 * p, p, 7 * p)
  ctx.fillRect(x - 2.5 * p, y - p / 2, 5 * p, p)
  ctx.fillRect(x - 1.5 * p, y - 1.5 * p, 3 * p, 3 * p)
  ctx.fillStyle = '#fffef1'
  ctx.fillRect(x - p / 2, y - 1.5 * p, p, 3 * p)
}

function reflections(ctx, x, y, w, h, time) {
  ctx.fillStyle = '#fffde4'
  for (let i = 0; i < 28; i++) {
    const strength = .5 + .5 * Math.sin(i * 4 + time * 2)
    ctx.globalAlpha = .68 * strength
    const left = Math.round(x + w * (.02 + .95 * ((i * .618) % 1)))
    const top = y - Math.round(h * (.01 + (i * 13 % 34) / 500))
    ctx.fillRect(left, top, Math.ceil(w * (.001 + strength * .007)), Math.ceil(h / 300))
  }
  ctx.globalAlpha = 1
}

export function landscape(ctx, art, frame, time) {
  const { scene, next } = frame
  const from = art.scenes.get(scene)
  const to = next && art.scenes.get(next)
  const scale = ctx.canvas.height / RULES.height
  const bottom = Math.ceil(floor * scale)
  ctx.save()
  ctx.resetTransform()
  if (!from.sky || (next && !to.sky)) {
    const sky = ctx.createLinearGradient(0, 0, 0, bottom)
    sky.addColorStop(0, '#46bafa')
    sky.addColorStop(.6, '#92e8ff')
    sky.addColorStop(1, '#fff3b7')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, ctx.canvas.width, bottom)
  }

  for (const layer of LAYERS) {
    const { key, row, height } = layer
    const pos = layerFrame(layer, frame, ctx.canvas.width, scale)
    // Neighbours share one integer edge in physical pixels.
    const x = Math.round(pos.x)
    const { w, join } = pos
    const h = Math.round(pos.h)
    const y = bottom - h
    const paint = (image, sx, sy, sw, left, size) => {
      if (!image || left >= ctx.canvas.width || left + size <= 0) return
      ctx.drawImage(image, sx, sy, sw, height, left, y, size, h)
    }
    const panel = (place, images, left) => {
      if (left >= ctx.canvas.width || left + w <= 0) return
      if (key === 'landmark' && !images.landmark && art.rio) {
        ctx.drawImage(art.rio, left, y, w, h)
      } else {
        paint(images[key], INSET, 0, BODY, left, w)
      }
      if (key === 'landmark' && place.water) reflections(ctx, left, bottom, w, h, time)
    }
    panel(scene, from, x)
    if (!next) continue
    const edge = x + w
    if (from.join) {
      paint(from.join, 0, row, JOIN, edge, join)
    } else {
      // Keep moving across the spare margins even if a join hasn't decoded.
      const half = Math.floor(join / 2)
      paint(from[key], INSET + BODY, 0, INSET, edge, half)
      paint(to[key], 0, 0, INSET, edge + half, join - half)
    }
    panel(next, to, edge + join)
  }
  ctx.restore()
}

export function groundLine(ctx, width, distance) {
  for (let x = -Math.round(wrap(distance, 432)); x < width; x += 432) {
    ctx.drawImage(ground, x, floor, 433, 69)
  }
  for (let x = -Math.round(wrap(distance, 370)); x < width; x += 370) {
    ctx.drawImage(meadow, x, floor - 34, 370, 35)
  }
}
