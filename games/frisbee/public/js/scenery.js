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

export async function loadArt(bridge) {
  const art = {}
  const files = new Set([
    'aviao-telegram', 'fala-esquerda', 'fala-direita',
    'camadas/ceu', 'camadas/serras', 'camadas/agua', 'camadas/pista', 'camadas/metropole',
    'pontes/' + bridge, 'camadas/arvores',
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
  const bh = Math.round(bw / ratio)
  const x = Math.round((w - bw) / 2)
  sky(ctx, art.ceu, w, horizon, 0)
  strip(ctx, art.serras, w, horizon, h * (portrait ? .123 : .21), w * .19, .78)
  strip(ctx, art.metropole, w, horizon, h * (portrait ? .069 : .11), w * .21, .86)
  strip(ctx, art.agua, w, h, h - horizon, w * .13)
  // Narrow, displaced strips of the same sprite form the reflection.
  ctx.save()
  ctx.translate(x, base)
  ctx.scale(1, -1)
  const depth = Math.round(h * .085)
  for (let y = 0; y < depth; y += 3) {
    ctx.globalAlpha = .35 * (1 - y / depth)
    const k = bridge.height / bh * 1.5
    ctx.drawImage(bridge, 0, bridge.height - (y + 3) * k, bridge.width, 3 * k,
      Math.round(Math.sin(y * .32) * (1 + y * .11)), -y - 3, bw, 3)
  }
  ctx.restore()
  ctx.drawImage(bridge, x, base - bh, bw, bh)
  strip(ctx, art.pista, w, h, grass, w * .17)
}

// The dedicated foliage strip tiles horizontally without mirroring.
export function drawLayer(ctx, art, layer, camera) {
  const { width: w, height: h } = ctx.canvas
  const bottom = Math.round(h * .84)
  switch (layer) {
    case 'ceu':
      sky(ctx, art.ceu, w, bottom, camera * .055)
      break
    case 'montanhas':
      strip(ctx, art.serras, w, bottom, h * .38, h * .15 + camera * .23)
      break
    case 'arvores':
      strip(ctx, art.arvores, w, bottom, h * .235, h * .21 + camera * .55, 1, false)
      break
    case 'campo':
      strip(ctx, art.pista, w, h, h * .19, camera)
      break
  }
}

export const layers = ['ceu', 'montanhas', 'arvores', 'campo']
