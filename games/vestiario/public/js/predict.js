/* Esconde o atraso da rede. O servidor manda; este lado roda a mesma física um pouco no futuro, para o comando
   responder na hora e chegar ao servidor a tempo. A cada retrato recebido, volta a ele e refaz os passos seguintes. */
import { World } from './game.js'
import { Remote, TICK } from './net.js'

const MARGIN = 5 /* folga, em passos, para o comando chegar antes da hora */
const MAX_AHEAD = 72 /* 0,6 s: com a rede parada, a imagem espera em vez de inventar */
const SNAP = 24 /* diferença de relógio que vale um salto */
const JUMP = 170 /* distância que é reposição de bola, não correção */

/* side null: só assiste, então segue o servidor sem se adiantar */
export class Predictor {
  constructor({ duration, side }) {
    this.side = side
    this.controls = [new Remote(), new Remote()]
    this.world = new World({ duration, controllers: this.controls, seed: 1 })
    this.frozen = true
    this.score = [0, 0]
    this.golden = false
    this.rtt = 0.1
    this.base = null
    this.server = 0
    this.tick = 0
    this.acc = 0
    this.sent = 0
    this.mine = new Map()
    this.out = []
    this.bodies = [...this.world.players, this.world.ball]
    this.shift = this.bodies.map(() => ({ x: 0, y: 0 }))
  }

  delay(seconds) {
    this.rtt += (Math.min(seconds, 1) - this.rtt) * 0.2
  }

  /* time: relógio local em segundos */
  receive({ n, w, b, f }, time) {
    const before = this.bodies.map(({ x, y }) => ({ x, y })),
      thaw = this.frozen
    this.frozen = !!f
    this.server = n
    this.world.restore(w)
    this.score = w[1]
    this.golden = this.world.golden
    b.forEach((bits, i) => {
      this.controls[i].bits = bits
    })
    if (f || thaw) {
      this.tick = n
      this.acc = 0
      this.base = null
      this.mine.clear()
      this.sent = b[this.side]
    }
    if (f) {
      this.shift.forEach(s => {
        s.x = s.y = 0
      })
      return
    }
    /* o retrato que menos demorou dá a melhor leitura do relógio do servidor */
    const base = n - time * TICK
    this.base = this.base === null ? base : Math.max(base, this.base - 0.05)
    for (const t of this.mine.keys()) if (t <= n) this.mine.delete(t)
    if (this.tick < n) this.tick = n
    for (let t = n + 1; t <= this.tick; t++) {
      if (this.side !== null) this.controls[this.side].bits = this.mine.get(t) ?? this.controls[this.side].bits
      this.world.step(1 / TICK)
    }
    this.world.events.length = 0
    this.bodies.forEach((body, i) => {
      const s = this.shift[i]
      s.x += before[i].x - body.x
      s.y += before[i].y - body.y
      if (Math.hypot(s.x, s.y) > JUMP) s.x = s.y = 0
    })
  }

  /* read: devolve os comandos deste instante. O que mudou fica em out, à espera do envio. */
  advance(dt, time, read) {
    const fade = Math.exp(-14 * dt)
    this.shift.forEach(s => {
      s.x *= fade
      s.y *= fade
    })
    if (this.frozen || this.base === null) return
    const ahead = this.side === null ? 0 : Math.min(this.rtt, 0.4) * TICK + MARGIN
    const target = this.base + time * TICK + ahead
    const error = target - this.tick - this.acc
    /* relógio pouco errado: anda até 15% mais rápido ou mais devagar, sem ninguém notar */
    if (error > SNAP) this.acc += error
    else this.acc += dt * TICK * (error < -SNAP ? 0 : 1 + (error / SNAP) * 0.15)
    while (this.acc >= 1) {
      this.acc--
      if (this.tick >= this.server + MAX_AHEAD) {
        this.acc = 0
        break
      }
      this.tick++
      if (this.side !== null) this.press(read())
      this.world.step(1 / TICK)
    }
    this.world.events.length = 0
  }

  press(bits) {
    this.mine.set(this.tick, bits)
    this.controls[this.side].bits = bits
    if (bits !== this.sent) {
      this.sent = bits
      this.out.push([this.tick, bits])
    }
  }

  /* a página sumiu da tela e o loop vai parar: solta os botões */
  release() {
    if (!this.frozen && this.side !== null) this.press(0)
  }

  /* o mundo como deve ser desenhado: placar confirmado e correções suavizadas */
  view() {
    const at = (body, { x, y }) => ({ ...body, x: body.x + x, y: body.y + y })
    const { world: w, shift: s } = this
    return {
      phase: w.phase, phaseT: w.phaseT, time: w.time, score: this.score, golden: this.golden,
      players: [at(w.players[0], s[0]), at(w.players[1], s[1])], ball: at(w.ball, s[2]),
    }
  }
}
