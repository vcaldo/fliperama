import { FIELD } from './flight.js'

export const bridges = [
  'estaiada', 'golden-gate', 'jk', 'desvio', 'rio-negro', 'luis-i',
  'hercilio-luz', 'madeira', 'newton-navarro', '25-de-abril',
]

const banks = bridges.map((id, i) => id + '--' + bridges[(i + 1) % bridges.length])
const PARALLAX = .6
const BRIDGE = 650
const SPACING = 1330 * PARALLAX
// Each bank includes the outer 30 world units of both adjoining bridges.
const INSET = 30
const BANK = SPACING - BRIDGE + 2 * INSET

export function pickBridge(previous, options = bridges, random = Math.random) {
  const available = options.length > 1 ? options.filter(id => id !== previous) : options
  return available[Math.floor(random() * available.length)]
}

export function homeBridge() {
  let previous
  try { previous = localStorage.getItem('frisbee:ponte') } catch {}
  const chosen = pickBridge(previous)
  try { localStorage.setItem('frisbee:ponte', chosen) } catch {}
  return chosen
}

export async function loadArt() {
  const art = {}
  const files = new Set([
    'aviao-telegram', 'fala-esquerda', 'fala-direita',
    'camadas/ceu', 'camadas/serras', 'camadas/agua', 'camadas/pista', 'camadas/metropole',
    'camadas/arvores', ...bridges.map(id => 'pontes/' + id),
    ...banks.map(id => 'margens/' + id),
  ])
  for (const id of ['bobeto', 'rotario']) {
    files.add('jogadores/' + id + '-arremesso')
    for (const side of ['', '-esquerda']) {
      for (const sheet of ['corrida', 'recepcao']) files.add('jogadores/' + id + '-' + sheet + side)
    }
  }
  await Promise.all([...files].map(async file => {
    const img = new Image()
    img.src = 'assets/' + file + '.png'
    await img.decode()
    art[file.split('/').pop()] = img
  }))
  return art
}

// Some browsers smooth a shrinking drawImage even with imageSmoothingEnabled
// disabled. A pattern maps the same source rectangle with nearest sampling.
function paint(ctx, pattern, sx, sy, sw, sh, x, y, w, h) {
  const a = w / sw, d = h / sh
  pattern.setTransform({ a, d, e: x - sx * a, f: y - sy * d })
  ctx.fillStyle = pattern
  ctx.fillRect(x, y, w, h)
}

function strip(ctx, img, w, bottom, height, shift, alpha = 1, mirror = false) {
  const width = Math.max(1, Math.round(height * img.width / img.height))
  const h = Math.ceil(height)
  const pattern = ctx.createPattern(img, 'no-repeat')
  const period = mirror ? 2 * width : width
  const start = ((Math.round(shift) % period) + period) % period
  ctx.save()
  ctx.globalAlpha = alpha
  for (let x = -start, i = 0; x < w; x += width, i++) {
    if (x + width <= 0) continue
    ctx.save()
    const flip = mirror && i % 2
    ctx.translate(x + (flip ? width : 0), Math.round(bottom))
    if (flip) ctx.scale(-1, 1)
    paint(ctx, pattern, 0, 0, img.width, img.height, 0, -h, width, h)
    ctx.restore()
  }
  ctx.restore()
}

function sky(ctx, img, w, bottom, scroll = 0, trackScale = 1) {
  const height = Math.max(bottom + 1, w * img.height / img.width)
  const width = height * img.width / img.height
  const start = (width - w) * .28
  // Only the last fifth of the sky can be mirrored without repeating the sun.
  // Limit speed for the entire flight so the clouds never stop mid-throw.
  const speed = Math.min(.055, (width - w - start + width * .2) / (FIELD * trackScale))
  strip(ctx, img, w, height, height, start + scroll * speed, 1, true)
}

// Pan across one panorama. Mirroring the ridge would duplicate its landmarks.
function ridge(ctx, img, w, bottom, height, travel = 0, shift = 0, alpha = 1) {
  const width = Math.ceil(Math.max(w + travel, height * img.width / img.height))
  const x = (w + travel - width) / 2 - shift
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(Math.round(x), bottom)
  const pattern = ctx.createPattern(img, 'no-repeat')
  paint(ctx, pattern, 0, 0, img.width, img.height, 0, -height, width, height)
  ctx.restore()
}

export function drawHome(ctx, art, id, portrait) {
  const { width: w, height: h } = ctx.canvas
  // The compact landscape menu takes up more of the sky.
  const compact = !portrait && (ctx.canvas.clientHeight || h) <= 520
  const bridge = art[id]
  const horizon = Math.round(h * (portrait ? .477 : compact ? .75 : .716))
  const mountains = Math.round(h * (portrait ? .123 : compact ? .15 : .18))
  const city = h * (portrait ? .069 : compact ? .09 : .11)
  const base = Math.round(h * (portrait ? .54 : .825))
  const grass = Math.round(h * .09)
  const ratio = bridge.width / bridge.height
  const bh = h * (portrait ? .18 : compact ? .24 : .28)
  const bw = Math.round(Math.min(w * (portrait ? 1.24 : 1.01), bh * ratio))
  sky(ctx, art.ceu, w, horizon)
  ridge(ctx, art.serras, w, horizon, mountains, 0, portrait ? -mountains : 0, .78)
  strip(ctx, art.metropole, w, horizon, city, w * .21, .86)
  strip(ctx, art.agua, w, h, h - horizon, w * .13)
  waterfront(ctx, art, bridges.indexOf(id), 1, w / 2, base, bw / BRIDGE, Math.round(h * .085))
  strip(ctx, art.pista, w, h, grass, w * .17)
}

function tile(ctx, image, [sx, sy, sw, sh], x, base, width, scale, depth) {
  if (x + width < -depth || x > ctx.canvas.width + depth) return
  const pattern = ctx.createPattern(image, 'no-repeat')
  const height = Math.round(scale * sh)
  ctx.save()
  ctx.translate(x, base)
  paint(ctx, pattern, sx, sy, sw, sh, 0, -height, width, height)

  // Reflect each horizontal band by the same amount across the entire bank.
  ctx.scale(1, -1)
  ctx.globalAlpha = .24
  const k = 1.5 / scale
  const limit = Math.min(depth, sh / k)
  for (let y = 0; y + 3 <= limit; y += 3) {
    const band = y < depth * .4 ? 3 : y < depth * .72 ? 2 : 1
    paint(ctx, pattern, sx, sy + sh - (y + band) * k, sw, band * k,
      Math.round(Math.sin(y * .32) * (1 + y * .11)), -y - band, width, band)
  }
  ctx.restore()
}

function waterfront(ctx, art, first, count, center, base, scale, depth) {
  // Round once per row. All pieces move by the same integer offset, even at
  // fractional scale. Their destination rectangles share edges, never pixels.
  const stride = Math.round(SPACING * scale)
  const width = Math.round((BRIDGE - 2 * INSET) * scale)
  const gap = stride - width
  const start = Math.round(center - width / 2)
  for (let i = -1; i < count; i++) {
    const n = (first + i + bridges.length) % bridges.length
    const x = start + i * stride
    if (i >= 0) {
      const bridge = art[bridges[n]]
      const inset = Math.round(bridge.width * INSET / BRIDGE)
      const body = [inset, 0, bridge.width - 2 * inset, bridge.height]
      tile(ctx, bridge, body, x, base, width, scale * BRIDGE / bridge.width, depth)
    }
    // Top row joins two bridges. Bottom row holds the two separate headlands
    // used at the ends of the course and on both sides of the home bridge.
    const bank = art[banks[n]]
    const ratio = scale * BANK / bank.width
    const h = bank.height / 2
    const half = Math.floor(bank.width / 2)
    if (i < 0) {
      const lead = Math.ceil(gap / 2)
      tile(ctx, bank, [half, h, bank.width - half, h], start - lead, base, lead, ratio, depth)
    } else if (i === count - 1) {
      tile(ctx, bank, [0, h, half, h], x + width, base, Math.floor(gap / 2), ratio, depth)
    } else {
      tile(ctx, bank, [0, 0, bank.width, h], x + width, base, gap, ratio, depth)
    }
  }
}

export function drawCourse(ctx, art, { scroll, trackScale }, firstBridge) {
  const { width: w, height: h } = ctx.canvas
  const horizon = Math.round(h * .66)
  const center = scroll + w / 2
  sky(ctx, art.ceu, w, horizon, scroll, trackScale)
  ridge(ctx, art.serras, w, horizon, Math.round(h * .35), FIELD * trackScale * .08, center * .08)
  strip(ctx, art.metropole, w, horizon - Math.floor(h * .011), h * .133, scroll * .17, .8)
  strip(ctx, art.arvores, w, horizon, h * .075, h * .21 + scroll * .35)
  strip(ctx, art.agua, w, h * .84, h * .84 - horizon, scroll * .5)

  const start = w / 2 + (1000 * trackScale - center) * PARALLAX
  waterfront(ctx, art, firstBridge, 5, start, Math.round(h * .737), trackScale, Math.round(h * .075))
  strip(ctx, art.pista, w, h, h * .19, scroll)
}
