// Port of the supplied script.js. Physics uses the source's top-left coordinates
// and 16 ms clock. Sprite resolution, effects and screen size belong to renderer.js.
export const STEP_MS = 16
export const HZ = 1000 / STEP_MS
export const SURFACE = 39
export const BOAT_WIDTH = 14
export const AIR = 64
export const CREW = 6
export const LEFT = 1, RIGHT = 2, UP = 4, DOWN = 8, FIRE = 16
const LANES = [61, 85, 109, 133]
const WIDTH = 160
const SUB_WIDTH = 16
const SIDE_MARGIN = 6
const BOAT_MARGIN = 3 // Clear the larger sprite on portrait screens before wrapping.
const EXPLOSION = 76
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const point = (x, y) => ({ x, y, px: x, py: y })
function previous(obj) {
  obj.px = obj.x
  obj.py = obj.y
}

// The original used Math.random. Replaying a seed lets the server reproduce the
// random directions and the 50% chance of bringing a rescued swimmer back.
function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}

export function formation(level) {
  // A bit for each possible enemy in the group. Offset = 16 * slot.
  return level < 2 ? 1 : level < 4 ? 3 : level < 6 ? 5 : 7
}

export function enemySpeed(level) {
  return .375 + level * .0625
}

export function sharkOffset(tick) {
  const phase = tick % 64 / 4
  return 4 - Math.abs(phase - 8)
}

function swimmer(s, lane) {
  const d = lane.diver
  if (d.rescued && random(s) >= .5) return
  d.rescued = false
  d.active = true
  d.vx = lane.vx / 2
  d.x = d.px = lane.dir > 0 ? -8 : WIDTH
}

function launchGroup(s, lane) {
  lane.dir = random(s) > .5 ? 1 : -1
  lane.vx = lane.dir * enemySpeed(s.level)
  lane.x = lane.px = lane.dir > 0 ? -55 : WIDTH + 55
  lane.y = lane.py = lane.base
  const d = lane.diver
  d.vx = lane.vx / 2
  if (!lane.armed && !d.active && Math.abs(lane.x - d.x) < 100) swimmer(s, lane)
}

export function mission(seed) {
  const s = {
    seed, tick: 0, level: 0, reserves: 3, air: 0, score: 0, rescued: 0, aboard: 0,
    killScore: 20, diverScore: 50, phase: 'fill', submerged: false, blast: 0, end: '',
    sub: { ...point(76, SURFACE), dir: 1, vx: 0, vy: 0 }, shot: null, boat: null,
    lanes: LANES.map(base => ({
      base, armed: false, copies: 1, missile: null,
      diver: { ...point(0, base - 3), active: false, rescued: true },
    })),
  }
  for (const lane of s.lanes) {
    launchGroup(s, lane)
    swimmer(s, lane)
  }
  return s
}

function award(s, amount, event) {
  if (s.score % 10000 + amount >= 10000) {
    s.reserves++
    event?.('life', s.sub)
  }
  s.score += amount
}

function launchBoat(s) {
  // Level zero is the first stage on screen. Start offscreen after each refill.
  if (s.level >= 2) s.boat = point(-BOAT_WIDTH - BOAT_MARGIN, SURFACE)
}

function patrol(s) {
  if (!s.boat) return
  previous(s.boat)
  if (s.phase !== 'active') return
  s.boat.x += enemySpeed(s.level) / 2
  if (s.boat.x >= WIDTH + BOAT_MARGIN) launchBoat(s)
}

function advance(s, full, event) {
  s.level++
  launchBoat(s)
  if (full && s.level <= 7) {
    s.killScore += 10
    s.diverScore += 50
  }
  s.phase = s.air < AIR ? 'fill' : 'active'
  event?.('level', s.sub, s.level)
}

function surface(s, event) {
  if (!s.submerged) return
  s.submerged = false
  s.sub.vx = s.sub.vy = 0
  if (s.aboard === CREW) {
    s.phase = 'deliver'
    event?.('dock', s.sub)
  } else if (s.aboard) {
    s.aboard--
    event?.('early', s.sub)
    advance(s, false, event)
    if (s.air < AIR) s.air += .5
  } else {
    destroy(s, 'empty', event)
  }
}

function deliver(s, event) {
  // First convert remaining air (every other tick), then land one passenger
  // every 16 ticks. Do not start filling until the sixth passenger is ashore.
  if (s.air > 0) {
    if (s.tick & 1) {
      s.air--
      award(s, 20, event)
      event?.('bonus', s.sub, 20)
    }
  } else if (s.aboard > 0) {
    if (s.tick % 16 === 15) {
      s.aboard--
      s.rescued++
      award(s, s.diverScore, event)
      event?.('land', s.sub, s.diverScore)
    }
  } else advance(s, true, event)
}

function destroy(s, cause, event) {
  s.phase = 'explosion'
  s.cause = cause
  // Air runs out at the end of the player update, one tick after the hit check.
  s.blast = EXPLOSION + (cause === 'air' ? 1 : 0)
  s.struck = s.tick
  s.shot = null
  s.sub.vx = s.sub.vy = 0
  event?.(cause, s.sub)
}

function respawn(s) {
  s.reserves--
  if (s.aboard) s.aboard--
  Object.assign(s.sub, point(76, SURFACE), { dir: 1 })
  s.air = 0
  s.submerged = false
  if (s.reserves < 0) {
    s.end = s.cause
    return
  }
  // Lock the engine until refilled, even if Down is still held after a crash.
  s.phase = 'fill'
  launchBoat(s)
  for (const lane of s.lanes) {
    lane.missile = null
    swimmer(s, lane)
    lane.diver.active = false
    launchGroup(s, lane)
  }
}

function move(s, input, event) {
  const p = s.sub
  p.vx = +!!(input & RIGHT) - +!!(input & LEFT)
  p.vy = +!!(input & DOWN) - +!!(input & UP)
  if (p.vx) p.dir = p.vx
  p.x = clamp(p.x + p.vx, SIDE_MARGIN, WIDTH - SUB_WIDTH - SIDE_MARGIN)
  p.y = clamp(p.y + p.vy, SURFACE, 134)
  if (p.x === p.px) p.vx = 0
  if (p.y === p.py) p.vy = 0
  if (p.y === SURFACE) {
    // Resolve contact before docking, even on the first frame back above water.
    if (s.boat && p.x <= s.boat.x + BOAT_WIDTH && p.x + SUB_WIDTH >= s.boat.x) {
      return destroy(s, 'crash', event)
    }
    surface(s, event)
  }
  if (p.y > 45 && s.tick % 32 === 31) {
    s.submerged = true
    s.air--
    if (s.air === 16) event?.('warning', p)
    if (!s.air) destroy(s, 'air', event)
  }
}

function launchShot(s, input, event) {
  const p = s.sub
  if (s.phase === 'active' && (input & FIRE) && !s.shot) {
    const dir = input & RIGHT ? 1 : input & LEFT ? -1 : p.dir
    s.shot = { ...point(p.x + 13, p.y + 7), vx: dir * 3 }
    event?.('fire', s.shot)
  }
  if (s.shot) {
    previous(s.shot)
    s.shot.x += s.shot.vx
    // Unlike the hostile rounds, this torpedo follows the player's depth.
    s.shot.y = p.y + 7
    if (outside(s.shot)) s.shot = null
  }
}

const outside = shot => shot.x >= WIDTH || shot.x + 8 <= 0
const touches = (x, y, h, target, w, th) =>
  x + 8 >= target.x && x <= target.x + w && y + h >= target.y && y <= target.y + th

export function position(lane, slot) {
  return lane.x - lane.dir * slot * 16
}

function group(s, lane, event) {
  previous(lane)
  // Hit tests retain the source's four-tick increments. The renderer can sample
  // the same wave continuously between them.
  lane.y = lane.base + (lane.armed ? 0 : sharkOffset(s.tick & ~3))
  if (s.phase === 'explosion') return
  lane.x += lane.vx
  if (lane.dir > 0 ? lane.x > WIDTH + 33 : lane.x < -33) {
    // An escaped shark group comes back as submarines and vice versa.
    lane.armed = !lane.armed
    launchGroup(s, lane)
  }
  const h = lane.armed ? 11 : 7
  for (let slot = 0; slot < 3; slot++) {
    if (!(lane.copies & (1 << slot))) continue
    const x = position(lane, slot)
    const rammed = touches(x, lane.y, h, s.sub, SUB_WIDTH, 11)
    if (rammed || (s.shot && touches(x, lane.y, h, s.shot, 8, 1))) {
      lane.copies &= ~(1 << slot)
      s.shot = null
      award(s, s.killScore, event)
      if (!rammed) event?.('hit', { x: x + 4, y: lane.y + h / 2, armed: lane.armed }, s.killScore)
      if (!lane.copies) {
        lane.armed = false
        lane.copies = formation(s.level)
        launchGroup(s, lane)
      }
      if (rammed) return destroy(s, 'crash', event)
      break
    }
  }
  if (!lane.armed || lane.missile) return
  for (let slot = 0; slot < 3; slot++) {
    if (!(lane.copies & (1 << slot))) continue
    const x = position(lane, slot)
    if (x > 39 && x < WIDTH - 39) {
      lane.missile = { ...point(x, lane.y + 5), vx: lane.dir }
      event?.('enemyFire', lane.missile)
    }
    break
  }
}

function diveLane(s, lane, event) {
  const d = lane.diver
  if (!d.active) return
  previous(d)
  d.x += d.vx
  if (d.x > WIDTH + 5 || d.x < -18) {
    d.x = d.x < 0 ? -8 : WIDTH
    d.active = false
    return
  }
  if (touches(d.x, d.y, 14, lane, 8, lane.armed ? 11 : 7)) d.vx = lane.vx
  if (s.aboard < CREW && touches(d.x, d.y, 14, s.sub, SUB_WIDTH, 11)) {
    s.aboard++
    d.active = false
    d.rescued = true
    event?.('pickup', d, s.aboard)
    d.x = d.px = lane.dir > 0 ? -8 : WIDTH
  }
}

export function step(s, input, event) {
  if (s.end) return
  s.tick++
  previous(s.sub)
  patrol(s)
  launchShot(s, input, event)
  for (const lane of s.lanes) group(s, lane, event)
  for (const lane of s.lanes) {
    const b = lane.missile
    if (b) {
      previous(b)
      if (s.phase !== 'explosion') b.x += b.vx
      if (outside(b)) lane.missile = null
    }
    if (s.phase !== 'explosion') diveLane(s, lane, event)
    else previous(lane.diver)
  }
  switch (s.phase) {
    case 'explosion':
      if (s.air && s.sub.y > 45 && s.tick % 32 === 31) s.air--
      if (s.tick > s.struck && !--s.blast) respawn(s)
      return
    case 'deliver':
      deliver(s, event)
      return
    case 'fill':
      // The motor turns on at the surface update after the tank is full.
      if (s.air < AIR) s.air += .5
      else {
        s.phase = 'active'
        event?.('ready', s.sub)
      }
      return
    case 'active':
      move(s, input, event)
      if (s.phase !== 'explosion') {
        for (const { missile } of s.lanes) {
          if (missile && touches(missile.x, missile.y, 4, s.sub, SUB_WIDTH, 11)) {
            destroy(s, 'crash', event)
            break
          }
        }
      }
  }
}
