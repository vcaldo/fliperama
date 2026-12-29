import test from 'node:test'
import assert from 'node:assert/strict'
import { AI } from '../public/js/ai.js'
import { config } from '../public/js/config.js'
import { World } from '../public/js/game.js'

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}
const idle = { read: () => ({}) }

function play(left, right, seed, watch = () => {}) {
  const random = seeded(seed)
  const world = new World({
    duration: 60, random,
    controllers: [left, right].map(level => level ? new AI(level, random) : idle),
  })
  const events = []
  for (let i = 0; world.phase !== 'over'; i++) {
    assert.ok(i < 120 * 400, 'a partida precisa terminar')
    world.step(config.STEP)
    events.push(...world.events.splice(0))
    watch(world)
  }
  return { world, events }
}

function kickoff() {
  const world = new World({ duration: 60, random: () => .5, controllers: [idle, idle] })
  while (world.phase === 'countdown') world.step(config.STEP)
  world.events.length = 0
  return world
}

test('a mesma semente repete a partida inteira', () => {
  const [a, b] = [1, 2].map(() => play('medio', 'dificil', 77))
  assert.deepEqual(a.world.score, b.world.score)
  assert.deepEqual(a.events, b.events)
})

test('a bola fica no campo e cada gol conta uma única vez', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { world, events } = play('medio', 'medio', seed, ({ ball }) => {
      assert.ok(ball.x >= config.ball.r && ball.x <= config.W - config.ball.r)
      assert.ok(ball.y >= config.ball.r && ball.y <= config.GROUND - config.ball.r)
    })
    const goals = [0, 1].map(side => events.filter(e => e.type === 'goal' && e.side === side).length)
    assert.deepEqual(world.score, goals)
    assert.equal(events.filter(e => e.type === 'end').length, 1)
  }
})

test('o gol vale para quem ataca aquele lado', () => {
  for (const [x, vx, score] of [[config.goal.right - 10, 900, [1, 0]], [config.goal.left + 10, -900, [0, 1]]]) {
    const world = kickoff()
    Object.assign(world.ball, { x, y: config.GROUND - 60, vx, vy: 0 })
    for (let i = 0; i < 60; i++) world.step(config.STEP)
    assert.deepEqual(world.score, score)
    assert.equal(world.phase, 'goal')
  }
})

test('empate leva a 30 segundos de gol de ouro, e o primeiro gol encerra', () => {
  const world = kickoff()
  world.time = config.STEP / 2
  world.step(config.STEP)
  assert.equal(world.golden, true)
  assert.equal(world.time, config.match.golden)
  Object.assign(world.ball, { x: config.goal.right - 10, y: config.GROUND - 60, vx: 900, vy: 0 })
  for (let i = 0; i < 120 * 5; i++) world.step(config.STEP)
  assert.equal(world.phase, 'over')
  assert.deepEqual(world.score, [1, 0])
})

test('a máquina fica mais forte do Fácil para o Difícil', () => {
  const balance = level => {
    let total = 0
    for (let seed = 1; seed <= 30; seed++) {
      const { score } = play('medio', level, seed).world
      total += score[1] - score[0]
    }
    return total
  }
  const [easy, medium, hard] = ['facil', 'medio', 'dificil'].map(balance)
  assert.ok(easy < medium && medium < hard, `${easy}, ${medium}, ${hard}`)
})
