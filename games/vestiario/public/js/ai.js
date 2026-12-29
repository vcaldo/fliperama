/* CPU: decide com os mesmos comandos de um jogador humano. */
import { config as C } from './config.js'

export class AI {
  constructor(level, random) {
    this.p = C.difficulty[level]
    this.random = random || Math.random
    this.t = 0
    this.out = {}
    this.aim = 0
    this.jumpT = 0
    this.kickT = 0
    this.wait = 0
  }

  read(world, side, dt) {
    this.t -= dt
    this.jumpT -= dt
    this.kickT -= dt
    /* bola quase parada: conta o tempo de espera para ir buscá-la */
    this.wait = Math.abs(world.ball.vx) < 130 && world.ball.y > C.GROUND - 120 ? this.wait + dt : 0
    if (this.t <= 0) {
      this.t = this.p.react * (0.7 + this.random() * 0.6)
      this.decide(world, side)
    }
    this.move(world.players[side])
    this.out.jump = this.jumpT > 0
    this.out.kick = this.kickT > 0
    return this.out
  }

  /* onde a bola estará quando cair até a altura y */
  predict(b, y) {
    const g = C.ball.gravity,
      drop = Math.max(0, y - b.y)
    const t = Math.min(1.4, (b.vy + Math.sqrt(b.vy * b.vy + 2 * g * drop)) / g || 0)
    let x = b.x + b.vx * Math.max(0, t) * 0.92
    if (x < C.goal.left) x = 2 * C.goal.left - x
    if (x > C.goal.right) x = 2 * C.goal.right - x
    return { x, t }
  }

  decide(world, side) {
    const me = world.players[side],
      foe = world.players[1 - side],
      b = world.ball,
      P = this.p,
      d = me.dir
    const own = side === 0 ? C.goal.left : C.goal.right
    const chance = v => this.random() < v
    const err = (this.random() - 0.5) * 2 * P.error
    const ahead = (b.x - me.x) * d // positivo: bola na frente
    const height = me.y - b.y
    const land = this.predict(b, C.GROUND - 60)
    const incoming = b.vx * d < -260
    this.out.super = false

    let target
    if (ahead < -6 && height < 215) {
      /* a bola passou: volta para trás dela, por cima se ela estiver colada */
      target = b.x - d * 75
      if (ahead > -115 && height < 90 && me.onGround && chance(P.jump)) this.jumpT = 0.12
    } else {
      target = land.x - d * 48 + err
      const far = (land.x - own) * d > 640,
        foeCloser = Math.abs(foe.x - land.x) + 60 < Math.abs(me.x - land.x)
      if (far && foeCloser && this.wait < 0.8) target = own + d * (250 + Math.abs(err))
      if (incoming && (b.x - own) * d > 260 && foeCloser)
        target = Math.abs(own + d * 95 - me.x) < Math.abs(target - me.x) ? own + d * 95 : target
    }
    this.aim = Math.max(C.goal.left - 10, Math.min(C.goal.right + 10, target))

    /* chute */
    if (ahead > -10 && ahead < 125 && height > -10 && height < 135) {
      if (me.energy >= 1 && ahead < 90 && height < 115 && chance(P.super)) this.out.super = true
      else if (chance(P.kick)) this.kickT = 0.06
    }
    /* cabeçada e defesa */
    const close = Math.abs(b.x + b.vx * 0.14 - me.x)
    if (me.onGround && ahead > -20 && close < 95 && height > 165 && height < 330 && b.vy > -260 && chance(P.jump))
      this.jumpT = 0.12
    if (me.onGround && incoming && ahead > 0 && ahead < 330 && height > 120 && height < 300 && chance(P.jump * 0.8))
      this.jumpT = 0.12
  }

  move(me) {
    const dx = this.aim - me.x,
      o = this.out
    o.left = dx < -12
    o.right = dx > 12
    o.speed = this.p.speed
  }
}
