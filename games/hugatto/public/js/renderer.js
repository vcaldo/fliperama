import { RULES, tilt } from './game.js'
import { landscape, groundLine, sparkle } from './landscape.js'
import { sceneFrame } from './scenes.js'
import { tower } from './robots.js'

function showcase(ctx, width, time) {
  const size = Math.min(1.48, width / 766)
  if (width > 800) {
    tower(ctx, 'Claude', width * .152, 440, false, time, size)
    tower(ctx, 'Gemini', width * .848, 386, false, time, size)
  }
  const y = 285
  const s = Math.min(width / 510, 1)
  for (const [dx, dy, p] of [[-108, -53, 3.8], [91, -42, 3], [117, 48, 4], [-81, 50, 2.8]]) {
    const x = width / 2 + dx * s
    const scale = p * (.92 + .16 * Math.sin(time * 3 + dx)) * s
    sparkle(ctx, x, y + dy, scale * 1.28, '#fffde3')
    sparkle(ctx, x, y + dy, scale, '#ffc421')
  }
}

function hugo(ctx, sprite, x, y, angle, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
  ctx.restore()
}

export class Renderer {
  constructor(canvas, scenery, menuScene) {
    this.canvas = canvas
    this.scenery = scenery
    this.menuScene = menuScene
    this.ctx = canvas.getContext('2d', { alpha: false })
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    this.resize()
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    const pixels = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(w, h))
    this.canvas.width = Math.round(w * pixels)
    this.canvas.height = Math.round(h * pixels)
    this.width = w / h * RULES.height
    // On short landscape displays, zoom the horizontal view. The center
    // of each opening, its height and the time to reach it stay unchanged.
    this.zoom = Math.max(1, Math.min(1.48, 560 / h, this.width / 465))
    this.behind = Math.max(56, this.width * (this.width < 630 ? .235 : .30))
    this.ahead = this.width - this.behind
    this.ctx.setTransform(this.canvas.width / this.width, 0, 0, this.canvas.height / RULES.height, 0, 0)
    this.ctx.imageSmoothingEnabled = false
  }

  reset() {
    this.flapAt = null
    this.scoredAt = null
  }

  draw(game, sprite, now, impact = 0) {
    const { ctx, width, behind: x, zoom } = this
    const reduced = this.motion.matches
    const time = reduced ? 0 : now
    const scroll = game?.distance ?? 0
    landscape(ctx, this.scenery, sceneFrame(game, this.menuScene, reduced), time)
    if (!game) {
      showcase(ctx, width, time)
      groundLine(ctx, width, 0)
      return
    }
    for (const gate of game.gates) {
      const px = (gate.x - scroll) * zoom + x
      const extent = RULES.gateWidth * zoom / 2
      if (px < -extent || px > width + extent) continue
      tower(ctx, gate.rival, px, gate.center - gate.gap / 2, true, time, zoom)
      tower(ctx, gate.rival, px, gate.center + gate.gap / 2, false, time, zoom)
    }
    groundLine(ctx, width, scroll * zoom)
    if (!reduced && this.flapAt && game.elapsed - this.flapAt.time < .28) {
      const t = (game.elapsed - this.flapAt.time) / .28
      ctx.fillStyle = '#fffefa'
      ctx.globalAlpha = .9 * (1 - t)
      for (let i = 0; i < 5; i++) {
        const size = (9 - i) * (1 - t * .6)
        const px = x - 18 - t * (29 + 7 * i)
        const py = this.flapAt.y + 4 + t * (i * 8 - 7)
        ctx.fillRect(px, py, size, size)
      }
      ctx.globalAlpha = 1
    }
    const angle = tilt(game.vy) + (reduced ? 0 : Math.min(.38, impact * 2))
    hugo(ctx, sprite, x, game.y, angle, RULES.heroSize * Math.sqrt(zoom))
    if (!reduced && impact > 0 && impact < .42) {
      ctx.globalAlpha = 1 - impact / .42
      for (let i = 0; i < 10; i++) {
        const theta = i * Math.PI / 5
        const radius = 30 + impact * (60 + (i % 3) * 55)
        sparkle(ctx, x + Math.cos(theta) * radius, game.y + Math.sin(theta) * radius, 2.5, '#ffc421')
      }
      ctx.globalAlpha = 1
    }
    if (this.scoredAt !== null && game.elapsed - this.scoredAt < .55) {
      const t = (game.elapsed - this.scoredAt) / .55
      ctx.globalAlpha = Math.min(1, (1 - t) * 2)
      ctx.font = '39px Jersey, monospace'
      ctx.lineWidth = 6
      ctx.lineJoin = 'round'
      ctx.textAlign = 'center'
      ctx.strokeStyle = '#271f3d'
      ctx.fillStyle = '#ffe338'
      const py = game.y - 36 - (reduced ? 0 : 30 * t)
      ctx.strokeText('+1', x, py)
      ctx.fillText('+1', x, py)
      ctx.globalAlpha = 1
    }
  }
}
