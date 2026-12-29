import { pose } from './poses.js'

// World units, independent of the canvas. Positive y is up, y = 0 at the feet.
export const HZ = 120
export const FIELD = 7000
export const CEILING = 480
export const THROWER = 180
export const RECEIVER = 4000
export const ATTEMPTS = 3
export const PLANE_RADIUS = 9
export const LEFT = 1, RIGHT = 2, HIGH = 4, DIVE = 8
const scores = {
  high: ['Com a mão acima da cabeça', 150],
  runRight: ['Correndo para a direita', 200],
  runLeft: ['Correndo para a esquerda', 250],
  diveRight: ['Mergulhando para a direita', 300],
  diveLeft: ['Mergulhando para a esquerda', 350],
  miss: ['Sem recepção', 0],
}
export const points = Object.values(scores)
// Speed up the same arc without changing the receiver's run or dive.
// Velocity scales with time and acceleration with its square.
const FLIGHT_RATE = 1.25
export const GRAVITY = 10 * FLIGHT_RATE ** 2
const DIVE_TICKS = 70
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))

export function players(launcher) {
  return {
    launcher: pose(launcher, THROWER, 1, 'ready'),
    receiver: pose(launcher === 'bobeto' ? 'rotario' : 'bobeto', RECEIVER, -1),
  }
}

export function marker(ticks) {
  const sweep = HZ * .55
  return 1 - Math.abs(1 - (ticks % (2 * sweep)) / sweep)
}

export function release(launcher, speed, angle) {
  const { receiver } = players(launcher)
  const sender = pose(launcher, THROWER, 1, 'release')
  const { x, y } = sender.hands[0]
  const velocity = (300 + speed * 70) * FLIGHT_RATE
  const radians = (7.5 + angle * 6) * Math.PI / 180
  return {
    launcher: sender, receiver, origin: { x, y }, tick: 0, stride: 0, dive: 0, input: 0,
    plane: { x, y, vx: velocity * Math.cos(radians), vy: velocity * Math.sin(radians) },
    trace: { speed, angle, controls: [] },
  }
}

function move(flight, input) {
  const { receiver } = flight
  const run = Number(Boolean(input & RIGHT)) - Number(Boolean(input & LEFT))
  if (!flight.dive && (input & DIVE) && !(flight.input & DIVE)) flight.dive = DIVE_TICKS
  const diving = flight.dive > 0
  const direction = diving && flight.dive < DIVE_TICKS ? receiver.direction : run || receiver.direction
  const dx = diving ? direction * 310 : run * 242
  const x = clamp(receiver.x + dx / HZ, 88, FIELD - 88)
  if (diving) {
    const t = 1 - flight.dive-- / DIVE_TICKS
    // Descend from the airborne frame to the landing frame.
    if (t >= .8) return pose(receiver.id, x, direction, 'land')
    return pose(receiver.id, x, direction, 'dive', 0, -180 * ((t - .28) / .52) ** 2)
  }
  if (input & HIGH) return pose(receiver.id, x, direction, 'high')
  if (x === receiver.x) {
    flight.stride = 0
    return pose(receiver.id, x, direction)
  }
  return pose(receiver.id, x, direction, 'run', Math.floor(flight.stride++ * 12 / HZ) % 8)
}

// Sweep the paper fold relative to each palm within a fixed simulation step.
// A frame change never interpolates through the body to reach another pose.
export function touches(plane, receiver, before = plane, last = receiver) {
  const same = last.image === receiver.image && last.frame === receiver.frame
  return receiver.hands.some((hand, i) => {
    const prev = same ? last.hands[i] : hand
    const x = before.x - prev.x, y = before.y - prev.y
    const dx = plane.x - hand.x - x, dy = plane.y - hand.y - y
    const length = dx * dx + dy * dy
    const t = length ? clamp(-(x * dx + y * dy) / length, 0, 1) : 0
    return (x + dx * t) ** 2 + (y + dy * t) ** 2 <= (hand.radius + PLANE_RADIUS) ** 2 + 1e-8
  })
}

export function catchPoints(receiver) {
  const right = receiver.direction > 0
  if (receiver.action === 'high') return scores.high[1]
  if (receiver.action === 'dive' || receiver.action === 'land') return right ? scores.diveRight[1] : scores.diveLeft[1]
  if (receiver.action === 'run') return right ? scores.runRight[1] : scores.runLeft[1]
  return 0
}

export function step(flight, input) {
  if (flight.points !== undefined) return
  const { plane, receiver, tick } = flight
  if (flight.input !== input) flight.trace.controls.push([tick, input])
  const before = { x: plane.x, y: plane.y }
  flight.receiver = move(flight, input)
  flight.input = input
  flight.tick++
  plane.x += plane.vx / HZ
  plane.y += plane.vy / HZ - GRAVITY / (2 * HZ * HZ)
  plane.vy -= GRAVITY / HZ

  const value = catchPoints(flight.receiver)
  if (value && touches(plane, flight.receiver, before, receiver)) {
    flight.points = value
  } else if (plane.y <= PLANE_RADIUS || plane.x >= FIELD) {
    plane.y = Math.max(PLANE_RADIUS, plane.y)
    flight.points = 0
  }
}

// Replaying the three short input streams lets the server compute the total.
// No client-supplied identity or score is used.
export function replay({ launcher, attempts }) {
  if (!['bobeto', 'rotario'].includes(launcher) || !Array.isArray(attempts) || attempts.length !== ATTEMPTS) return
  let total = 0
  for (const attempt of attempts) {
    const { speed, angle, controls } = attempt || {}
    if (![speed, angle].every(n => Number.isFinite(n) && n >= 0 && n <= 1) || !Array.isArray(controls)) return
    const flight = release(launcher, speed, angle)
    let i = 0
    while (flight.points === undefined) {
      let input = flight.input
      if (i < controls.length) {
        const change = controls[i]
        if (!Array.isArray(change) || change.length !== 2) return
        const [tick, mask] = change
        if (!Number.isInteger(tick) || tick < flight.tick || !Number.isInteger(mask) || mask < 0 || mask > 15) return
        if (tick === flight.tick) {
          input = mask
          i++
        }
      }
      step(flight, input)
    }
    if (i !== controls.length) return
    total += flight.points
  }
  return total
}
