/* Física e regras. Não acessa a tela: avisa o resto do jogo pela lista de eventos. */
import { config as C } from './config.js'
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

function newPlayer(side) {
  return {
    side,
    dir: side === 0 ? 1 : -1,
    x: 0,
    y: C.GROUND,
    vx: 0,
    vy: 0,
    onGround: true,
    kickT: 0,
    kickCd: 0,
    kickHit: false,
    superOn: false,
    superT: 0,
    energy: 0,
    contact: 9,
    walk: 0,
    squash: 0,
    touchCd: 0,
    jumpHeld: false,
    kickHeld: false,
    superHeld: false,
  }
}

export class World {
  /* controllers: [esquerda, direita]; cada um tem read(world, side, dt) => {left,right,jump,kick,super} */
  constructor(opts) {
    this.duration = opts.duration
    this.controllers = opts.controllers
    this.random = opts.random || Math.random
    this.players = [newPlayer(0), newPlayer(1)]
    this.ball = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, spin: 0, fire: 0, free: 0 }
    this.score = [0, 0]
    this.time = opts.duration
    this.golden = false
    this.events = []
    this.squeeze = 0
    this.stuckT = 0
    this.stuckX = 0
    this.stuckY = 0
    this.lastScorer = -1
    this.resetPositions(-1)
    this.phase = 'countdown'
    this.phaseT = C.match.countdown
  }

  emit(type, data) {
    this.events.push(Object.assign({ type }, data))
  }

  resetPositions(conceded) {
    this.players.forEach((p, i) => {
      p.x = i === 0 ? 400 : C.W - 400
      p.y = C.GROUND
      p.vx = p.vy = 0
      p.onGround = true
      p.kickT = p.kickCd = 0
      p.superOn = false
    })
    this.dropBall(conceded)
  }

  dropBall(side) {
    const b = this.ball
    b.x = C.W / 2
    b.y = 190
    b.vy = 0
    b.fire = 0
    b.spin = 0
    b.free = 0
    b.vx = side === 0 ? -110 : side === 1 ? 110 : (this.random() - 0.5) * 60
    this.stuckT = 0
    this.stuckX = b.x
    this.stuckY = b.y
  }

  step(dt) {
    if (this.phase === 'over') return
    if (this.phase === 'countdown') {
      this.phaseT -= dt
      if (this.phaseT <= 0) {
        this.phase = 'play'
        this.emit('kickoff')
      }
      return
    }
    if (this.phase === 'play') {
      this.time -= dt
      if (this.time <= 0) {
        this.time = 0
        if (this.score[0] === this.score[1] && !this.golden) {
          this.golden = true
          this.time = C.match.golden
          this.emit('golden')
        } else return this.finish()
      }
    }
    const playing = this.phase === 'play'
    this.players.forEach((p, i) => {
      const input = playing ? this.controllers[i].read(this, i, dt) : {}
      this.stepPlayer(p, input, dt, playing)
    })
    this.separatePlayers()
    this.stepBall(dt, playing)
    if (this.phase === 'goal') {
      this.phaseT -= dt
      if (this.phaseT <= 0) {
        if (this.golden || this.time <= 0) return this.finish()
        this.resetPositions(1 - this.lastScorer)
        this.phase = 'play'
        this.emit('restart')
      }
    }
  }

  finish() {
    this.phase = 'over'
    this.emit('end')
  }

  stepPlayer(p, k, dt, playing) {
    const S = C.player
    const want = ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * S.speed * (k.speed || 1)
    const max = S.accel * dt * (p.onGround ? 1 : 0.6)
    p.vx += clamp(want - p.vx, -max, max)
    if (k.jump && p.onGround && !p.jumpHeld) {
      p.vy = -S.jump
      p.onGround = false
      this.emit('jump')
    }
    p.jumpHeld = !!k.jump
    p.vy += S.gravity * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.y >= C.GROUND) {
      if (!p.onGround) p.squash = 1
      p.y = C.GROUND
      p.vy = 0
      p.onGround = true
    }
    p.x = clamp(p.x, C.goal.left - 25, C.goal.right + 25)
    p.walk += Math.abs(p.vx) * dt
    p.squash = Math.max(0, p.squash - dt * 6)
    p.kickCd = Math.max(0, p.kickCd - dt)
    p.touchCd = Math.max(0, p.touchCd - dt)
    if (playing) {
      const full = p.energy >= 1
      p.energy = Math.min(1, p.energy + dt / S.superTime)
      if (!full && p.energy >= 1) this.emit('ready', { side: p.side })
    }
    if (p.superOn && (p.superT -= dt) <= 0) p.superOn = false
    if (k.super && !p.superHeld && p.energy >= 1 && p.kickCd <= 0) {
      p.energy = 0
      p.superOn = true
      p.superT = 1.2
      this.startKick(p)
      this.emit('charge')
    } else if (k.kick && !p.kickHeld && p.kickCd <= 0) this.startKick(p)
    p.superHeld = !!k.super
    p.kickHeld = !!k.kick
    if (p.kickT > 0) p.kickT -= dt
  }

  startKick(p) {
    p.kickT = C.player.kickTime
    p.kickCd = C.player.kickCooldown
    p.kickHit = false
    this.emit('swing')
  }

  separatePlayers() {
    const [a, b] = this.players,
      min = C.player.half * 2
    const dx = b.x - a.x
    if (Math.abs(dx) >= min || Math.abs(a.y - b.y) > 170) return
    const s = dx === 0 ? 1 : Math.sign(dx),
      push = (min - Math.abs(dx)) / 2
    a.x -= s * push
    b.x += s * push
    const rel = (b.vx - a.vx) * s
    if (rel < 0) {
      const m = (a.vx + b.vx) / 2
      a.vx = b.vx = m
    }
    const L = C.goal.left - 25,
      R = C.goal.right + 25
    for (const [p, o] of [
      [a, b],
      [b, a],
    ]) {
      if (p.x < L) {
        o.x += L - p.x
        p.x = L
      } else if (p.x > R) {
        o.x -= p.x - R
        p.x = R
      }
    }
  }

  stepBall(dt, playing) {
    const b = this.ball,
      B = C.ball,
      G = C.goal
    b.fire = Math.max(0, b.fire - dt)
    b.vy += B.gravity * (b.fire > 0 ? 0.25 : 1) * dt
    const drag = Math.exp(-B.air * dt)
    b.vx *= drag
    b.vy *= drag
    const max = b.fire > 0 ? B.superMax : B.max,
      sp = Math.hypot(b.vx, b.vy)
    if (sp > max) {
      b.vx *= max / sp
      b.vy *= max / sp
    }
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.rot += b.spin * dt

    b.free = Math.max(0, b.free - dt)
    if (this.phase !== 'goal' && b.free <= 0) {
      for (const p of this.players) p.contact = this.ballVsPlayer(p, playing) ? 0 : p.contact + dt
      const both = this.players.every(p => p.contact < 0.08)
      /* bola prensada entre os dois: espirra para cima */
      this.squeeze = both ? this.squeeze + dt : Math.max(0, this.squeeze - dt * 0.5)
      if (this.squeeze > 0.2) {
        this.squeeze = 0
        b.vy = -820
        b.vx = (this.random() - 0.5) * 420
        b.free = 0.26 /* passa pelas cabeças */
        b.y = Math.min(b.y, C.GROUND - 60)
        this.emit('touch', { power: 0.6 })
      }
    }
    this.ballVsGoals()

    const floor = C.GROUND - B.r
    if (b.y > floor) {
      b.y = floor
      if (b.vy > 70) {
        this.emit('bounce', { power: b.vy / B.max })
        b.vy *= -B.bounce
      } else b.vy = Math.min(0, b.vy)
      b.vx *= 0.985
    }
    if (b.y >= floor - 0.5) {
      b.vx *= Math.exp(-B.roll * dt)
      b.spin = b.vx / B.r
    }
    if (b.y < B.r) {
      b.y = B.r
      b.vy = Math.abs(b.vy) * B.wall
    }
    if (b.x < B.r) {
      b.x = B.r
      b.vx = Math.abs(b.vx) * B.wall
    }
    if (b.x > C.W - B.r) {
      b.x = C.W - B.r
      b.vx = -Math.abs(b.vx) * B.wall
    }

    if (!playing) return
    const bar = C.GROUND - G.height
    if (b.y > bar) {
      if (b.x + B.r < G.left) return this.goal(1)
      if (b.x - B.r > G.right) return this.goal(0)
    }
    if (Math.hypot(b.x - this.stuckX, b.y - this.stuckY) > 45) {
      this.stuckX = b.x
      this.stuckY = b.y
      this.stuckT = 0
    } else if ((this.stuckT += dt) > C.match.stuck) {
      this.dropBall(-1)
      this.emit('dropball')
    }
  }

  goal(side) {
    this.score[side]++
    this.lastScorer = side
    this.phase = 'goal'
    this.phaseT = C.match.celebration
    this.ball.fire = 0
    this.ball.vx *= 0.35
    this.emit('goal', { side })
  }

  /* círculo da bola contra um círculo; devolve a normal quando há contato */
  push(cx, cy, r) {
    const b = this.ball,
      dx = b.x - cx,
      dy = b.y - cy,
      d = Math.hypot(dx, dy),
      min = r + C.ball.r
    if (d >= min) return null
    const nx = d ? dx / d : 0,
      ny = d ? dy / d : -1
    b.x = cx + nx * min
    b.y = cy + ny * min
    return [nx, ny]
  }

  ballVsPlayer(p, playing) {
    const S = C.player,
      b = this.ball
    if (p.kickT > 0 && !p.kickHit && playing) {
      const fx = p.x + p.dir * 34,
        fy = p.y - 34
      const dx = (b.x - fx) * p.dir,
        dy = b.y - fy
      if (dx > -48 && dx < 66 && dy > -88 && dy < 44) {
        this.kick(p, dy)
        return false
      }
    }
    let n = this.push(p.x, p.y - S.headY, S.headR),
      head = !!n
    if (!n) n = this.push(p.x, p.y - S.bodyY, S.bodyR)
    if (!n) n = this.push(p.x + p.dir * 26, p.y - 20, 20)
    if (!n) return false
    const rvx = b.vx - p.vx,
      rvy = b.vy - p.vy,
      vn = rvx * n[0] + rvy * n[1]
    if (vn < 0) {
      const e = head ? 0.85 : 0.2
      if (vn < -80) b.fire = 0
      b.vx -= (1 + e) * vn * n[0]
      b.vy -= (1 + e) * vn * n[1]
      if (head && p.vy < -60) {
        b.vx += p.dir * 210
        b.vy -= 170
      } else if (head) b.vx += p.dir * 45
      /* correndo para trás contra a bola: ela sobe pelo calcanhar em vez de ser empurrada para o próprio gol */
      else if ((b.x - p.x) * p.dir < 0 && p.vx * p.dir < -80) {
        b.vy = -640
        b.vx = p.vx * 0.25
      }
      /* toque contra o próprio campo sai fraco, para o gol contra ser exceção */
      if (b.vx * p.dir < 0) b.vx *= 0.45
      b.spin = b.vx / C.ball.r
    }
    if (p.touchCd <= 0) {
      p.touchCd = 0.25
      p.energy = Math.min(1, p.energy + 0.025)
      if (vn < -80) this.emit('touch', { power: Math.min(1, -vn / 900) })
    }
    return true
  }

  kick(p, dy) {
    const b = this.ball
    p.kickHit = true
    p.energy = p.superOn ? 0 : Math.min(1, p.energy + 0.05)
    if (p.superOn) {
      p.superOn = false
      b.fire = 0.9
      b.vx = p.dir * 1620
      b.vy = dy < -30 ? 60 : -130
      this.emit('super', { side: p.side, x: b.x, y: b.y })
    } else {
      const low = clamp((dy + 60) / 80, 0, 1)
      b.vx = p.dir * (900 - 170 * low) + p.vx * 0.35 + (this.random() - 0.5) * 60
      b.vy = -(150 + 480 * low) + p.vy * 0.2 + (this.random() - 0.5) * 60
      this.emit('kick', { side: p.side, x: b.x, y: b.y })
    }
    b.spin = (b.vx / C.ball.r) * 0.8
  }

  ballVsGoals() {
    const b = this.ball,
      G = C.goal,
      r = C.ball.r,
      bar = C.GROUND - G.height
    for (const side of [0, 1]) {
      const line = side === 0 ? G.left : G.right,
        out = side === 0 ? -1 : 1
      if ((b.x - line) * out < -r - G.post) continue
      const n = this.push(line, bar, G.post)
      if (n) {
        const vn = b.vx * n[0] + b.vy * n[1]
        if (vn < 0) {
          b.vx -= 1.75 * vn * n[0]
          b.vy -= 1.75 * vn * n[1]
          if (vn < -120) this.emit('post', { power: Math.min(1, -vn / 900) })
        }
        continue
      }
      const depth = (b.x - line) * out
      if (depth <= 0) continue
      /* teto do gol: rampa que sobe até a parede e devolve a bola ao campo */
      const len = G.left,
        roof = bar - G.roofRise * Math.min(1, depth / len)
      const dist = b.y - roof,
        thick = r + 5
      if (Math.abs(dist) < thick) {
        if (dist < 0) {
          b.y = roof - thick
          if (b.vy > 0) b.vy = b.vy > 90 ? -b.vy * 0.5 : 0
          b.vx -= out * 9
        } else {
          b.y = roof + thick
          if (b.vy < 0) b.vy *= -0.4
        }
      }
      /* rede do fundo */
      if (b.y > roof) {
        const back = side === 0 ? G.back : C.W - G.back
        if ((b.x + out * r - back) * out > 0) {
          b.x = back - out * r
          b.vx *= -0.18
          b.vy *= 0.7
        }
      }
    }
  }
}
