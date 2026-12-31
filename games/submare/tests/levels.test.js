import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { mission, step, DOWN, FIRE } from '../public/js/dive.js'
import { replay } from '../replay.js'
import { tour } from './course.js'

const { seed, moves } = tour

test('a trajetória de 60 resgates reproduz os 9.915 estados observados no ZIP', async () => {
  const s = mission(seed)
  const states = [], stages = []
  let input = 0, cursor = 0
  while (s.tick < 9915 && !s.end) {
    if (cursor < moves.length && (moves[cursor] >> 5) === s.tick) input = moves[cursor++] & 31
    const level = s.level
    step(s, input)
    if (s.level !== level) stages.push([s.tick, s.score])
    states.push([s.tick, s.sub.x, s.sub.y, s.air, s.aboard, s.score, s.reserves, s.level])
  }
  assert.deepEqual(stages, [
    [736, 1520], [1664, 3430], [2592, 5830], [3520, 8680], [4976, 12960],
    [5920, 16900], [6784, 21060], [7792, 26730], [8848, 32740], [9904, 38320],
  ])
  assert.equal(s.rescued, 60)
  assert.equal(s.reserves, 6)
  // SHA-256 of JSON.stringify on the same eight fields after each update of
  // the supplied script.js, with the same initial positions and random stream.
  assert.equal(createHash('sha256').update(JSON.stringify(states)).digest('hex'),
    'd5cf34abc87608e4d108c599847e971a5a0d8eee0afc4908bdc9aed78195dab0')

  // Continue to game over, including the server yield after tick 8192.
  const finalMoves = [...moves, s.tick * 32 + (DOWN | FIRE)]
  assert.equal(await replay({ seed, moves: finalMoves, ticks: 11511 }), 39130)
})
