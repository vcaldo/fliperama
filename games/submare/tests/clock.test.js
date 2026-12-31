import assert from 'node:assert/strict'
import test from 'node:test'
import { run, interpolate } from '../public/js/clock.js'
import { direction } from '../public/js/controls.js'
import { DOWN, RIGHT, LEFT, UP, FIRE, STEP_MS } from '../public/js/dive.js'
import { replay } from '../replay.js'
import { course, defeat } from './course.js'

test('a cadência da tela não muda o resultado nem a gravação dos comandos', () => {
  const replays = []
  for (const fps of [30, 60, 75, 90, 120, 144, 240]) {
    const game = run(course.seed)
    let held = 0, ms = 0
    game.frame(0, held)
    for (const [tick, input] of [...course.inputs, [900, 0]]) {
      const end = tick * STEP_MS
      for (let t = ms + 1000 / fps; t < end; t += 1000 / fps) game.frame(t, held)
      game.frame(end, held)
      assert.equal(game.state.tick, tick)
      ms = end
      held = input
    }
    assert.equal(game.state.score, 1520)
    assert.equal(game.state.level, 1)
    replays.push(game.record())
  }
  for (const record of replays) assert.deepEqual(record, replays[0])
})

test('mesmo a 144 Hz o movimento lento passa por uma posição nova em cada quadro', () => {
  for (const fps of [30, 60, 90, 120, 144]) {
    const game = run(64)
    const lane = game.state.lanes[0]
    let last
    for (let i = 0; i <= 4 * fps; i++) {
      const blend = game.frame(i * 1000 / fps, 0)
      if (i < 3 * fps) continue
      const x = interpolate(lane.px, lane.x, blend)
      if (last !== undefined) assert.ok(Math.abs((x - last) * fps - lane.vx * 1000 / STEP_MS) < 1e-8)
      last = x
    }
  }
})

test('pausar descarta o tempo fora da janela e preserva a posição entre quadros', () => {
  const game = run(5)
  game.frame(0, 0)
  assert.equal(game.frame(24, DOWN), .5)
  game.freeze()
  assert.equal(game.frame(500000, UP), .5)
  assert.equal(game.state.tick, 1)
  game.frame(500008, 0)
  assert.equal(game.state.tick, 2)
  game.frame(600000, 0)
  assert.equal(game.state.tick, 9)
  assert.deepEqual(game.record().moves, [DOWN, 32])
})

test('a hora de um quadro anterior à entrada não conta os mesmos milissegundos duas vezes', () => {
  const game = run(21)
  game.frame(0, 0)
  game.frame(20, LEFT)
  game.frame(16, RIGHT)
  game.frame(30, RIGHT)
  assert.equal(game.state.tick, 1)
  assert.equal(game.frame(32, RIGHT), 0)
  assert.deepEqual(game.record().moves, [LEFT, 32 + RIGHT])
})

test('direcional tem zona morta, quatro eixos e quatro diagonais', () => {
  assert.equal(direction(0, .3), 0)
  for (const [dx, x] of [[-1, LEFT], [1, RIGHT]]) {
    for (const [dy, y] of [[-1, UP], [1, DOWN]]) {
      assert.equal(direction(dx, .12 * dy), x)
      assert.equal(direction(.12 * dx, dy), y)
      assert.equal(direction(dx, dy), x | y)
    }
  }
})

test('reprodução confere o fim da partida e rejeita alteração de pontos e controles inválidos', async () => {
  const game = run(defeat.seed)
  for (let i = 0; i <= 600; i++) game.frame(i * 80, DOWN | FIRE)
  assert.deepEqual(game.record(), defeat)
  assert.equal(await replay(defeat), 220)
  for (const props of [
    { ticks: 0 }, { ticks: 1832 }, { ticks: 1834 }, { ticks: 2_700_001 }, { ticks: 60.5 },
    { seed: 1.1 }, { seed: -1 }, { seed: 4294967296 }, { seed: '1' },
    { moves: null }, { moves: [] }, { ticks: 1, moves: [1, 2] }, { moves: [24.5] },
    { moves: [-1] }, { moves: [3] }, { moves: [12] }, { moves: [0] }, { moves: [24, 1] },
    { moves: [65, 34] }, { moves: [24, 56] }, { moves: [24, 1833 * 32] },
    { score: 20000 }, { user_id: 321 },
  ]) assert.equal(await replay({ ...defeat, ...props }), undefined)
})
