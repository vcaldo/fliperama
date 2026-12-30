/* Desenho da partida no canvas. */
import { config as C } from './config.js'
const TAU = Math.PI * 2
const files = { gol: 'assets/gol.webp', golFrente: 'assets/gol-frente.webp' }
for (const k in C.scenes) files['cena-' + k] = C.scenes[k].src
for (const k in C.characters) {
  files[k + '-corpo'] = 'assets/' + k + '-corpo.webp'
  files[k + '-chuteira'] = 'assets/' + k + '-chuteira.webp'
  files[k + '-pixel'] = 'assets/' + k + '-pixel.png'
}
const img = {}
const calm = matchMedia('(prefers-reduced-motion: reduce)')

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas
    this.g = canvas.getContext('2d')
    this.parts = []
    this.shake = 0
    this.clock = 0
    this.viewW = C.W
    this.cam = null
    this.me = 0
    this.tag = false
  }

  load() {
    return Promise.all(
      Object.keys(files).map(
        k =>
          new Promise((ok, fail) => {
            const i = new Image()
            i.onload = () => {
              img[k] = i
              ok()
            }
            i.onerror = () => fail(new Error(files[k]))
            i.src = files[k]
          }),
      ),
    )
  }

  /* scale: pixels de tela por unidade do campo. viewW: quanto do campo aparece (no retrato, só uma parte) */
  resize(scale, viewW) {
    const s = Math.min(3, scale * (window.devicePixelRatio || 1))
    this.viewW = viewW
    this.cam = null
    this.canvas.width = Math.round(viewW * s)
    this.canvas.height = Math.round(C.H * s)
    this.s = this.canvas.width / viewW
  }

  /* no retrato a câmera segue a bola, puxando um pouco para o jogador */
  camera(world, dt) {
    const w = this.viewW,
      room = C.W - w,
      b = world.ball.x
    if (room <= 0) return 0
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
    /* quem assiste acompanha só a bola */
    const near = this.me === null ? b : world.players[this.me].x
    const want = clamp(b * 0.65 + near * 0.35 - w / 2, 0, room)
    if (this.cam === null) this.cam = want
    this.cam += (want - this.cam) * (1 - Math.exp(-6 * dt))
    this.cam = clamp(clamp(this.cam, b + 70 - w, b - 70), 0, room)
    return this.cam
  }

  reset() {
    this.cam = null
    this.parts.length = 0
    this.shake = 0
  }
  bump(v) {
    if (!calm.matches) this.shake = Math.max(this.shake, v)
  }

  burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = 80 + Math.random() * 260
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        g: 500,
        life: 0.35,
        t: 0,
        r: 3 + Math.random() * 4,
        color,
      })
    }
  }
  confetti(side) {
    const n = calm.matches ? 24 : 130,
      x = side === 0 ? C.goal.right : C.goal.left,
      dir = side === 0 ? -1 : 1
    for (let i = 0; i < n; i++)
      this.parts.push({
        x: x + (Math.random() - 0.5) * 120,
        y: C.GROUND - 150 - Math.random() * 80,
        vx: dir * Math.random() * 620,
        vy: -350 - Math.random() * 620,
        g: 700,
        life: 2.2 + Math.random(),
        t: 0,
        r: 5 + Math.random() * 6,
        color: ['#fff6dc', '#ffc933', '#e0303a', '#56c7ff'][i % 4],
        flat: true,
        rot: Math.random() * TAU,
      })
  }

  draw(world, chars, scene, dt) {
    const g = this.g,
      b = world.ball
    this.clock += dt
    this.shake = Math.max(0, this.shake - dt * 30)
    g.setTransform(this.s, 0, 0, this.s, -this.camera(world, dt) * this.s, 0)
    g.imageSmoothingQuality = 'high'
    if (this.shake > 0) {
      g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake)
    }
    g.drawImage(img['cena-' + scene], -8, -4.5, C.W + 16, C.H + 9)

    this.shadow(b.x, C.GROUND + 3, C.ball.r * 1.1, (C.GROUND - b.y) / 600)
    for (const p of world.players) this.shadow(p.x + p.dir * 4, C.GROUND + 4, 54, (C.GROUND - p.y) / 320)
    this.goal(img.gol)
    world.players.forEach((p, i) => this.player(p, chars[i]))
    if (b.fire > 0)
      for (let i = 0; i < 2; i++)
        this.parts.push({
          x: b.x + (Math.random() - 0.5) * 24,
          y: b.y + (Math.random() - 0.5) * 24,
          vx: -b.vx * 0.12,
          vy: -60 - Math.random() * 60,
          g: -120,
          life: 0.3 + Math.random() * 0.2,
          t: 0,
          r: 9 + Math.random() * 13,
          color: Math.random() < 0.5 ? '#ff8a1f' : '#ffd23f',
          glow: true,
        })
    this.particles(dt, true)
    this.ball(b)
    this.goal(img.golFrente)
    this.particles(0, false)
    if (this.tag) this.you(world.players[this.me], world.phase === 'countdown')
    if (this.viewW < C.W) world.players.forEach((p, i) => this.offscreen(p, chars[i]))
    if (this.viewW === C.W && b.y < 112 && Math.abs(b.x - C.W / 2) < 480) this.pointer(b.x) // bola atrás do placar
  }

  shadow(x, y, r, lift) {
    const g = this.g,
      k = Math.max(0.35, 1 - lift)
    g.fillStyle = 'rgba(20,18,15,' + (0.32 * k).toFixed(3) + ')'
    g.beginPath()
    g.ellipse(x, y, r * k, r * 0.2 * k, 0, 0, TAU)
    g.fill()
  }

  goal(image) {
    const g = this.g,
      G = C.goal,
      w = image.width * G.spriteScale,
      h = image.height * G.spriteScale
    g.drawImage(image, G.spriteX, G.spriteY, w, h)
    g.save()
    g.translate(C.W, 0)
    g.scale(-1, 1)
    g.drawImage(image, G.spriteX, G.spriteY, w, h)
    g.restore()
  }

  player(p, key) {
    const g = this.g,
      c = C.characters[key],
      body = img[key + '-corpo'],
      boot = img[key + '-chuteira']
    const moving = p.onGround ? Math.min(1, Math.abs(p.vx) / 200) : 0
    const bob = Math.sin(p.walk / 26) * moving,
      idle = Math.sin(this.clock * 3 + p.side * 2) * (1 - moving)
    const done = 1 - p.kickCd / C.player.kickCooldown,
      swing = p.kickCd > 0 ? Math.sin(Math.min(1, done / 0.75) * Math.PI) : 0
    const stretch = p.onGround ? -p.squash * 0.1 : Math.min(0.07, Math.abs(p.vy) / 11000)
    const [ax, ay] = c.ankle
    if (p.superOn || p.energy >= 1) {
      const r = 95 + Math.sin(this.clock * 9) * 6,
        gr = g.createRadialGradient(p.x, p.y - 95, 20, p.x, p.y - 95, r + 25)
      gr.addColorStop(0, p.superOn ? 'rgba(255,140,30,.75)' : 'rgba(255,205,70,.42)')
      gr.addColorStop(1, 'rgba(255,180,40,0)')
      g.fillStyle = gr
      g.beginPath()
      g.arc(p.x, p.y - 95, r + 25, 0, TAU)
      g.fill()
    }
    g.save()
    g.translate(p.x, p.y)
    g.scale(p.dir * c.scale * (1 - stretch), c.scale * (1 + stretch))
    g.translate(-c.cx, -c.feet)
    g.save()
    g.translate(ax, ay)
    g.rotate(((p.vx * p.dir) / 350) * 0.07 - swing * 0.1 + bob * 0.025)
    g.translate(-ax, -ay + Math.abs(bob) * -7 + idle * 3)
    g.drawImage(body, 0, 0)
    g.restore()
    g.translate(ax + swing * 34, ay - swing * 12)
    g.rotate(-swing * 0.85 + bob * 0.13)
    g.translate(-ax, -ay)
    g.drawImage(boot, 0, 0)
    g.restore()
  }

  ball(b) {
    const g = this.g,
      r = C.ball.r
    g.save()
    g.translate(b.x, b.y)
    g.save()
    g.rotate(b.rot)
    g.beginPath()
    g.arc(0, 0, r, 0, TAU)
    g.fillStyle = '#fbfaf6'
    g.fill()
    g.clip()
    g.fillStyle = '#17171a'
    g.strokeStyle = '#17171a'
    g.lineWidth = 1.6
    const pent = (x, y, s, a) => {
      g.beginPath()
      for (let i = 0; i < 5; i++) g.lineTo(x + Math.cos(a + (i * TAU) / 5) * s, y + Math.sin(a + (i * TAU) / 5) * s)
      g.closePath()
      g.fill()
    }
    pent(0, 0, r * 0.38, -Math.PI / 2)
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 5,
        m = a + TAU / 10,
        k = [Math.cos(a), Math.sin(a)]
      g.beginPath()
      g.moveTo(k[0] * r * 0.38, k[1] * r * 0.38)
      g.lineTo(k[0] * r * 0.68, k[1] * r * 0.68)
      g.lineTo(Math.cos(m) * r * 0.8, Math.sin(m) * r * 0.8)
      g.moveTo(k[0] * r * 0.68, k[1] * r * 0.68)
      g.lineTo(Math.cos(a - TAU / 10) * r * 0.8, Math.sin(a - TAU / 10) * r * 0.8)
      g.stroke()
      pent(Math.cos(m) * r * 1.02, Math.sin(m) * r * 1.02, r * 0.36, m + Math.PI)
    }
    g.restore()
    const s = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r * 1.05)
    s.addColorStop(0, 'rgba(255,255,255,.25)')
    s.addColorStop(0.6, 'rgba(0,0,0,0)')
    s.addColorStop(1, 'rgba(0,0,0,.38)')
    g.beginPath()
    g.arc(0, 0, r, 0, TAU)
    g.fillStyle = s
    g.fill()
    g.lineWidth = 2.5
    g.strokeStyle = '#141414'
    g.stroke()
    g.restore()
  }

  /* retrato: rostinho na borda quando o jogador está fora da tela */
  offscreen(p, key) {
    const g = this.g,
      left = p.x < this.cam - 20,
      right = p.x > this.cam + this.viewW + 20
    if (!left && !right) return
    const x = left ? this.cam + 14 : this.cam + this.viewW - 78,
      y = p.y - 150,
      tip = left ? x - 10 : x + 68
    g.fillStyle = '#17131f'
    g.fillRect(x - 4, y - 4, 72, 72)
    g.fillStyle = p.side === 0 ? '#8fc7e8' : '#f0a35e'
    g.fillRect(x, y, 64, 64)
    g.fillRect(tip, y + 20, 6, 24)
    g.imageSmoothingEnabled = false
    g.drawImage(img[key + '-pixel'], x, y, 64, 64)
    g.imageSmoothingEnabled = true
  }

  /* online, os dois são gente: a seta mostra qual é você */
  you(p, name) {
    const g = this.g,
      x = Math.round(p.x),
      y = Math.round(p.y - 226)
    g.fillStyle = '#17131f'
    g.fillRect(x - 17, y - 2, 34, 10)
    g.fillRect(x - 11, y + 8, 22, 6)
    g.fillRect(x - 5, y + 14, 10, 6)
    g.fillStyle = '#ffc933'
    g.fillRect(x - 15, y, 30, 6)
    g.fillRect(x - 9, y + 6, 18, 6)
    g.fillRect(x - 3, y + 12, 6, 6)
    if (!name) return
    g.font = '44px Jersey10, monospace'
    g.textAlign = 'center'
    g.lineWidth = 10
    g.strokeStyle = '#17131f'
    g.lineJoin = 'round'
    g.strokeText('VOCÊ', x, y - 12)
    g.fillText('VOCÊ', x, y - 12)
  }

  pointer(x) {
    const g = this.g
    g.fillStyle = '#e0303a'
    x = Math.round(x / 6) * 6
    g.fillRect(x - 3, 136, 6, 6)
    g.fillRect(x - 9, 142, 18, 6)
    g.fillRect(x - 15, 148, 30, 6)
  }

  particles(dt, glow) {
    const g = this.g
    if (dt) this.parts = this.parts.filter(p => (p.t += dt) < p.life)
    for (const p of this.parts) {
      if (dt) {
        p.vy += p.g * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        if (p.flat) {
          p.vx *= 0.985
          p.vy = Math.min(p.vy, 190)
        }
      }
      if (!!p.glow !== glow) continue
      const k = 1 - p.t / p.life
      g.globalAlpha = Math.min(1, k * 1.6)
      g.fillStyle = p.color
      /* tudo em quadradinhos presos a uma grade, para parecer pixel art */
      const u = 4,
        z = Math.max(u, Math.round((p.flat ? p.r * 1.5 : p.r * 2 * k) / u) * u),
        h = p.flat && Math.cos(p.t * 9 + p.rot) < 0 ? u : z
      g.fillRect(Math.round((p.x - z / 2) / u) * u, Math.round((p.y - h / 2) / u) * u, z, h)
    }
    g.globalAlpha = 1
  }
}
