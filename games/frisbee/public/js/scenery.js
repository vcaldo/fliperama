import { FIELD } from './flight.js'

export const bridges = [
  'estaiada', 'golden-gate', 'jk', 'desvio', 'rio-negro', 'luis-i',
  'hercilio-luz', 'madeira', 'newton-navarro', '25-de-abril',
]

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

// Mirror alternate copies so the strips also join at fractional display scales.
function strip(ctx, img, w, bottom, height, shift, alpha = 1, mirror = true) {
  const width = Math.max(1, Math.round(height * img.width / img.height))
  const period = 2 * width
  const start = ((Math.round(shift) % period) + period) % period
  ctx.save()
  ctx.globalAlpha = alpha
  for (let x = -start, i = 0; x < w; x += width, i++) {
    if (x + width <= 0) continue
    ctx.save()
    const flip = mirror && i % 2
    ctx.translate(x + (flip ? width : 0), Math.round(bottom))
    if (flip) ctx.scale(-1, 1)
    ctx.drawImage(img, 0, -Math.ceil(height), width, Math.ceil(height))
    ctx.restore()
  }
  ctx.restore()
}

function sky(ctx, img, w, bottom, shift) {
  const height = Math.max(bottom + 1, w * img.height / img.width)
  const width = height * img.width / img.height
  strip(ctx, img, w, height, height, (width - w) * .28 + shift)
}

export function drawHome(ctx, art, id, portrait) {
  const { width: w, height: h } = ctx.canvas
  const bridge = art[id]
  const horizon = Math.round(h * (portrait ? .477 : .716))
  const base = Math.round(h * (portrait ? .54 : .825))
  const grass = Math.round(h * .09)
  const ratio = bridge.width / bridge.height
  const bw = Math.round(Math.min(w * (portrait ? 1.24 : 1.01), h * (portrait ? .18 : .28) * ratio))
  const x = Math.round((w - bw) / 2)
  sky(ctx, art.ceu, w, horizon, 0)
  strip(ctx, art.serras, w, horizon, h * (portrait ? .123 : .21), w * .19, .78)
  strip(ctx, art.metropole, w, horizon, h * (portrait ? .069 : .11), w * .21, .86)
  strip(ctx, art.agua, w, h, h - horizon, w * .13)
  drawBridge(ctx, bridge, x, base, bw, Math.round(h * .085))
  strip(ctx, art.pista, w, h, grass, w * .17)
}

function drawBridge(ctx, bridge, x, base, bw, depth) {
  const bh = Math.round(bw * bridge.height / bridge.width)
  // Narrow, displaced strips of the same sprite form the reflection.
  ctx.save()
  ctx.translate(x, base)
  ctx.scale(1, -1)
  const k = bridge.height / bh * 1.5
  for (let y = 0; y < depth; y += 3) {
    ctx.globalAlpha = .35 * (1 - y / depth)
    ctx.drawImage(bridge, 0, bridge.height - (y + 3) * k, bridge.width, 3 * k,
      Math.round(Math.sin(y * .32) * (1 + y * .11)), -y - 3, bw, 3)
  }
  ctx.restore()
  ctx.drawImage(bridge, x, base - bh, bw, bh)
}

export function drawCourse(ctx, art, { scroll, trackScale }, firstBridge) {
  const { width: w, height: h } = ctx.canvas
  const horizon = Math.round(h * .66)
  const center = scroll + w / 2
  sky(ctx, art.ceu, w, horizon, scroll * .055)
  // The ridge contains a single landmark. Pan across one panorama without tiling it.
  const travel = FIELD * trackScale * .08
  const ridgeHeight = Math.round(h * .35)
  const ridgeWidth = Math.ceil(Math.max(w + travel, ridgeHeight * art.serras.width / art.serras.height))
  const ridgeX = Math.round((w + travel - ridgeWidth) / 2 - center * .08)
  ctx.drawImage(art.serras, ridgeX, horizon - ridgeHeight, ridgeWidth, ridgeHeight)
  strip(ctx, art.metropole, w, horizon, h * .12, scroll * .26, .8)
  strip(ctx, art.arvores, w, horizon, h * .075, h * .21 + scroll * .35, 1, false)
  strip(ctx, art.agua, w, h * .84, h * .84 - horizon, scroll * .5)

  // The gaps between bridges are wooded stretches of the riverbank.
  const count = 5
  const bw = Math.round(650 * trackScale)
  const spacing = 1330 * trackScale * .6
  const start = w / 2 + (1000 * trackScale - center) * .6
  for (let i = 0; i < count; i++) {
    const x = Math.round(start + i * spacing - bw / 2)
    if (x + bw <= 0 || x >= w) continue
    const bridge = art[bridges[(firstBridge + i) % bridges.length]]
    drawBridge(ctx, bridge, x, Math.round(h * .737), bw, Math.round(h * .075))
  }
  ctx.save()
  ctx.beginPath()
  for (let i = 0; i <= count; i++) {
    const x = start + (i - .5) * spacing
    const radius = (i === 0 ? .43 : .23) * spacing
    ctx.moveTo(x - radius, h * .84)
    ctx.ellipse(x, h * .84, radius, h * .3, 0, Math.PI, 2 * Math.PI)
  }
  ctx.clip()
  strip(ctx, art.arvores, w, h * .84, h * .235, scroll * .6, 1, false)
  ctx.restore()
  strip(ctx, art.pista, w, h, h * .19, scroll)
}
