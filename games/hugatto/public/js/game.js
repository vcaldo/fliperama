// Distances are in world units. The visible height is always 720, whatever
// the screen orientation. All speeds and accelerations use seconds.
export const RULES = Object.freeze({
  height: 720,
  floor: 652,
  step: 1 / 120,
  gravity: 1080,
  impulse: 345,
  terminalSpeed: 560,
  heroSize: 60,
  radius: 21,
  startY: 315,
  speed: 182,
  maxSpeed: 232,
  gatesPerLevel: 5,
  initialGap: 182,
  gapStep: 5,
  minGap: 142,
  spacing: 272,
  minSpacing: 265,
  maxShift: 72,
  gateWidth: 88,
  headHeight: 72,
  minTower: 108,
  firstGate: 297,
  hardestAt: 25,
})

export const RIVALS = ['Claude', 'Gemini', 'ChatGPT', 'Grok', 'Copilot', 'DeepSeek']
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const difficulty = (count) => Math.min(1, count / RULES.hardestAt)
const mix = (a, b, t) => a + (b - a) * t

export function levelForScore(score) {
  return 1 + Math.floor(score / RULES.gatesPerLevel)
}

export function gapForLevel(level) {
  return Math.max(RULES.minGap, RULES.initialGap - (level - 1) * RULES.gapStep)
}

// Also used by the background camera to locate the next level before
// all of its approach gates are visible on narrow screens.
export function gateSpacing(index) {
  return mix(RULES.spacing, RULES.minSpacing, difficulty(index))
}

// Draw a shuffled deck. Don't repeat an opponent across a deck boundary.
function nextRival(game, previous) {
  const { deck, random } = game
  if (!deck.length) {
    deck.push(...RIVALS)
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    if (deck.at(-1) === previous) deck.unshift(deck.pop())
  }
  return deck.pop()
}

function nextGate(game, previous) {
  // Wide screens generate more gates ahead. Use the score on approach so a
  // gate never changes size mid-flight and every viewport gets the same gap.
  const index = game.generated++
  const t = difficulty(index)
  const gap = gapForLevel(levelForScore(index))
  const margin = RULES.minTower + gap / 2
  // Sample only the reachable band. Even at full speed the shift is smaller
  // than the usable gap, leaving room to correct after clearing a pair.
  const center = previous?.center ?? RULES.startY
  const delta = previous ? mix(68, RULES.maxShift, t) : 25
  const low = Math.max(margin, center - delta)
  const high = Math.min(RULES.floor - margin, center + delta)
  return {
    x: previous ? previous.x + gateSpacing(index) : RULES.firstGate,
    center: mix(low, high, game.random()),
    gap,
    rival: nextRival(game, previous?.rival),
    passed: false,
  }
}

// Positions along the track are absolute. Resizing only moves the camera.
export function fillTrack(game, visibleAhead) {
  const end = game.distance + Math.max(visibleAhead, RULES.firstGate) + RULES.gateWidth
  while (!game.gates.length || game.gates.at(-1).x < end) {
    game.gates.push(nextGate(game, game.gates.at(-1)))
  }
}

export function startGame(random = Math.random) {
  const game = {
    random, deck: [], generated: 0, gates: [],
    score: 0, level: 1, levelStart: 0, distance: 0, y: RULES.startY, vy: -RULES.impulse,
    elapsed: 0, remainder: 0, hit: null,
  }
  fillTrack(game, 0)
  return game
}

export function flap(game) {
  if (!game.hit) game.vy = -RULES.impulse
}

// The cap is wider than the stem. Knock off the outer few pixels of trim
// and test a circle, so the tail and accessories can skim the corners.
export function touchesTower(dx, clearance) {
  const half = RULES.gateWidth / 2
  const radius = RULES.radius
  if (dx >= half + radius || clearance >= radius) return false
  const x = Math.max(0, dx - (half - 4))
  const y = Math.max(0, clearance, -clearance - RULES.headHeight)
  if (x * x + y * y < radius * radius) return true
  return dx < half - 11 + radius && clearance <= -RULES.headHeight
}

function step(game) {
  const dt = RULES.step
  game.elapsed += dt
  game.distance += mix(RULES.speed, RULES.maxSpeed, difficulty(game.score)) * dt
  game.vy = Math.min(RULES.terminalSpeed, game.vy + RULES.gravity * dt)
  game.y += game.vy * dt
  const top = RULES.heroSize / 2
  if (game.y < top) {
    game.y = top
    game.vy = Math.max(0, game.vy)
  }
  if (game.y + RULES.radius >= RULES.floor) {
    game.y = RULES.floor - RULES.radius
    game.hit = 'ground'
    return
  }

  const passAt = RULES.gateWidth / 2 + RULES.radius
  for (const gate of game.gates) {
    if (gate.passed) continue
    const dx = gate.x - game.distance
    if (dx > passAt) break
    if (dx < -passAt) {
      gate.passed = true
      game.score++
      const level = levelForScore(game.score)
      if (level !== game.level) {
        game.level = level
        game.levelStart = game.distance
      }
      continue
    }
    const clearance = gate.gap / 2 - Math.abs(game.y - gate.center)
    if (touchesTower(Math.abs(dx), clearance)) {
      game.hit = gate.rival
      return
    }
  }
}

// An accumulator keeps physics independent of the display's refresh rate.
export function advance(game, seconds, behind = 500, ahead = 1200) {
  if (game.hit) return
  fillTrack(game, ahead)
  game.remainder += seconds
  while (!game.hit && game.remainder + 1e-10 >= RULES.step) {
    step(game)
    game.remainder -= RULES.step
  }
  while (game.gates[0]?.x < game.distance - behind - RULES.gateWidth) {
    game.gates.shift()
  }
}

export function tilt(speed) {
  return clamp(speed / 1350, -0.26, 0.39)
}
