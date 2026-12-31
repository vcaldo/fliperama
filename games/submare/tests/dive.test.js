import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AIR, CREW, LEFT, RIGHT, UP, DOWN, FIRE, SURFACE,
  mission, step, enemySpeed, formation, sharkOffset, position,
} from '../public/js/dive.js'
import { replay } from '../replay.js'
import { boatCourse, course, defeat } from './course.js'

function advance(s, ticks, input = 0, event) {
  for (let n = 0; n < ticks; n++) step(s, input, event)
}

function openWater() {
  const s = mission(13)
  advance(s, 130)
  s.lanes = []
  return s
}

function surfacing(count) {
  const s = openWater()
  s.aboard = count
  s.air = 58
  s.submerged = true
  s.sub.y = 48
  advance(s, 9, UP)
  return s
}

test('reabastece em meios pontos e só liga o motor na atualização seguinte', () => {
  const s = mission(13)
  assert.deepEqual(s.lanes.map(lane => lane.base), [61, 85, 109, 133])
  assert.equal(s.reserves, 3)
  advance(s, 128, DOWN | RIGHT | FIRE)
  assert.deepEqual([s.sub.x, s.sub.y, s.air, s.shot], [76, 39, 64, null])
  step(s, DOWN | RIGHT | FIRE)
  assert.deepEqual([s.phase, s.sub.x, s.sub.y, s.shot], ['active', 76, 39, null])
  step(s, 0)
  advance(s, 47, DOWN | RIGHT)
  assert.deepEqual([s.tick, s.sub.x, s.sub.y, s.air], [177, 123, 86, 63])
})

test('o casco para a seis unidades de cada lateral e pode inverter a direção de imediato', () => {
  const s = openWater()
  advance(s, 160, LEFT)
  const left = s.sub.x
  assert.deepEqual([left, s.sub.vx], [6, 0])
  step(s, RIGHT)
  assert.equal(s.sub.x, left + 1)
  advance(s, 160, RIGHT)
  const right = s.sub.x
  assert.equal(160 - (right + 16), left)
  assert.equal(s.sub.vx, 0)
  step(s, LEFT)
  assert.equal(s.sub.x, right - 1)
})

test('mergulho raso, limite do fundo e consumo só abaixo de 45 a cada 32 passos', () => {
  const s = openWater()
  advance(s, 6, DOWN)
  advance(s, 70, LEFT)
  assert.deepEqual([s.sub.x, s.sub.y, s.air, s.submerged], [6, 45, AIR, false])
  advance(s, 6, UP)
  assert.equal(s.phase, 'active')
  advance(s, 120, DOWN | RIGHT)
  assert.deepEqual([s.sub.x, s.sub.y, s.air], [126, 134, 60])
  assert.equal(s.submerged, true)
  advance(s, 46, LEFT)
  assert.equal(s.air, 59)
})

test('com zero, um ou cinco passageiros a volta à superfície tem consequências diferentes', () => {
  const empty = surfacing(0)
  assert.equal(empty.phase, 'explosion')
  assert.equal(empty.cause, 'empty')
  advance(empty, 76)
  assert.deepEqual([empty.phase, empty.reserves, empty.level, empty.air], ['fill', 2, 0, 0])
  for (const n of [1, 4, 5]) {
    const s = surfacing(n)
    assert.deepEqual([s.phase, s.aboard, s.air, s.score, s.level], ['fill', n - 1, 58.5, 0, 1])
    assert.deepEqual([s.killScore, s.diverScore, enemySpeed(s.level)], [20, 50, .4375])
    advance(s, 12, DOWN)
    assert.deepEqual([s.phase, s.air, s.sub.y, s.level], ['active', AIR, SURFACE, 1])
  }
})

test('com seis a bordo converte primeiro o ar, depois desembarca a tripulação e muda de nível', () => {
  const s = surfacing(CREW)
  assert.equal(s.phase, 'deliver')
  // Reference samples from the supplied script.js, every 48 updates after surfacing.
  for (const expected of [[34, 6, 480, 0], [10, 6, 960, 0], [0, 5, 1210, 0],
    [0, 2, 1360, 0], [13.5, 0, 1460, 1]]) {
    advance(s, 48, DOWN | FIRE)
    assert.deepEqual([s.air, s.aboard, s.score, s.level], expected)
    assert.equal(s.shot, null)
    assert.equal(s.sub.y, SURFACE)
  }
  assert.equal(s.rescued, 6)
})

test('dez entregas conferem velocidade, formações, teto de pontuação e vida a cada 10 mil', () => {
  const s = openWater()
  const scores = [1420, 3140, 5160, 7480, 10100, 13020, 16240, 19760, 23280, 26800]
  const groups = [1, 1, 3, 3, 5, 5, 7, 7, 7, 7, 7]
  for (let level = 1; level <= 10; level++) {
    s.aboard = 6
    s.submerged = true
    s.air = 56
    advance(s, 230)
    assert.deepEqual([s.level, s.score, s.reserves, s.rescued],
      [level, scores[level - 1], 3 + Math.floor(scores[level - 1] / 10000), level * 6])
    assert.equal(enemySpeed(s.level), .375 + level / 16)
    assert.equal(formation(s.level), groups[level])
    assert.equal(s.killScore, Math.min(20 + 10 * level, 90))
    assert.equal(s.diverScore, Math.min(50 + 50 * level, 400))
    advance(s, 130)
  }
})

function nextDive(s) {
  s.aboard = 1
  s.submerged = true
  s.air = AIR - 1
  s.sub.y = SURFACE + 1
  advance(s, 3, UP)
  assert.equal(s.phase, 'active')
}

test('o barco estreia no nível 3, volta pela esquerda e acelera a cada nível', () => {
  const s = openWater()
  assert.equal(s.boat, null)
  nextDive(s)
  assert.equal(s.boat, null)
  nextDive(s)
  assert.equal(s.level, 2)
  const start = s.boat.x
  step(s, DOWN)
  assert.equal(s.boat.x - start, .25)
  s.boat.x = 163
  step(s, 0)
  assert.equal(s.boat.x, start)
  assert.equal(s.boat.px, start)
  nextDive(s)
  step(s, DOWN)
  assert.equal(s.boat.x - start, .28125)
})

test('passar por baixo é seguro, mas emergir sobre o barco impede a entrega dos seis', () => {
  const s = openWater()
  nextDive(s)
  nextDive(s)
  s.boat.x = s.sub.x
  step(s, DOWN)
  assert.equal(s.phase, 'active')
  s.submerged = true
  s.air = 50
  s.aboard = CREW
  const events = []
  step(s, UP, kind => events.push(kind))
  assert.deepEqual(events, ['crash'])
  assert.deepEqual([s.phase, s.level, s.score, s.rescued], ['explosion', 2, 0, 0])
  advance(s, 76 + 129)
  assert.deepEqual([s.phase, s.reserves, s.aboard, s.air], ['active', 2, 5, AIR])
  assert.ok(s.boat.x < 0)
})

test('o servidor reproduz a perda dos quatro submarinos por esperar o barco na superfície', async () => {
  const { seed, inputs } = boatCourse
  const moves = inputs.map(([tick, buttons]) => tick * 32 + buttons)
  assert.equal(await replay({ seed, moves, ticks: 2809 }), 100)
})

test('um torpedo por vez, velocidade 3, direção travada e profundidade do lançador', () => {
  const s = openWater()
  step(s, LEFT | DOWN | FIRE)
  const shot = s.shot
  assert.deepEqual([shot.x, shot.y, shot.vx], [86, 46, -3])
  advance(s, 4, RIGHT | DOWN | FIRE)
  assert.equal(s.shot, shot)
  assert.deepEqual([shot.x, shot.y, shot.vx], [74, 50, -3])
  advance(s, 28)
  assert.equal(s.shot, null)
  step(s, FIRE)
  assert.equal(s.shot.vx, 3)
})

test('tubarões oscilam, escapam e retornam como submarinos armados com um disparo duplo por raia', () => {
  assert.deepEqual([0, 16, 32, 48, 64].map(sharkOffset), [-4, 0, 4, 0, -4])
  const s = mission(1)
  const lane = s.lanes[0]
  Object.assign(lane, { x: 193, dir: 1, vx: .375 })
  step(s, 0)
  assert.equal(lane.armed, true)
  assert.equal(lane.x, lane.dir === 1 ? -55 : 215)
  assert.equal(lane.px, lane.x)
  Object.assign(lane, { x: 39, dir: 1, vx: .375 })
  step(s, 0)
  const b = lane.missile
  assert.deepEqual([b.x, b.y, b.vx], [40.375, 66, 1])
  advance(s, 12)
  assert.equal(lane.missile, b)
  assert.equal(b.x, 52.375)
  lane.x = 193
  step(s, 0)
  assert.equal(lane.armed, false)
  assert.equal(lane.missile, b)
})

test('atingir a última cópia gera tubarões na nova formação e aplica a nova velocidade', () => {
  const s = mission(1)
  s.level = 4
  const lane = s.lanes[0]
  Object.assign(lane, { armed: true, x: 98, dir: 1, vx: .375, copies: 3 })
  s.shot = { x: 99, vx: 3 }
  s.sub.y = 58
  s.sub.x = 21
  step(s, 0)
  assert.equal(s.score, 20)
  assert.equal(lane.copies, 2)
  assert.equal(position(lane, 1), lane.x - 16)
  assert.equal(lane.vx, .375)
  s.shot = { x: 80, vx: 3 }
  step(s, 0)
  assert.deepEqual([s.score, s.shot, lane.armed, lane.copies, Math.abs(lane.vx)], [40, null, false, 5, .625])
  assert.equal(Math.abs(position(lane, 2) - lane.x), 32)
})

test('o mergulhador acelera quando alcançado e só embarca com vaga', () => {
  const s = mission(64)
  const lane = s.lanes[0], d = lane.diver
  assert.equal(d.vx, lane.vx / 2)
  lane.x = d.x = 130
  step(s, 0)
  assert.equal(d.vx, lane.vx)
  d.x = s.sub.x
  s.sub.y = d.y
  s.aboard = 6
  step(s, 0)
  assert.ok(d.active)
  s.aboard = 5
  step(s, 0)
  assert.deepEqual([d.active, d.rescued, s.aboard], [false, true, 6])
})

test('aviso no último quarto, falta de ar, perda de um passageiro e recarga segura', () => {
  const s = openWater()
  const events = []
  s.sub.y = 60
  advance(s, 1533, 0, e => events.push(e))
  assert.equal(s.air, 16)
  assert.deepEqual(events, ['warning'])
  s.aboard = 3
  advance(s, 512)
  assert.deepEqual([s.air, s.cause], [0, 'air'])
  advance(s, 77, DOWN)
  assert.deepEqual([s.air, s.reserves, s.aboard, s.phase], [0, 2, 2, 'fill'])
  advance(s, 129, DOWN | FIRE)
  assert.deepEqual([s.air, s.reserves, s.sub.y, s.phase], [64, 2, SURFACE, 'active'])
})

test('um tiro inimigo acerta após o movimento e não dá pontos', () => {
  const s = mission(13)
  advance(s, 130)
  s.sub.y = 54
  s.lanes[0].missile = { x: 80, y: 66, vx: -1 }
  step(s, DOWN)
  assert.equal(s.cause, 'crash')
  assert.equal(s.score, 0)
  advance(s, 76)
  assert.equal(s.lanes[0].missile, null)
  assert.equal(s.reserves, 2)
})

test('a trajetória do ZIP completa seis resgates sem alterar o estado diretamente', () => {
  const s = mission(course.seed)
  const events = []
  let input = 0
  for (let t = 0; t < 900; t++) {
    const change = course.inputs.find(([at]) => at === t)
    if (change) input = change[1]
    step(s, input, type => {
      if (['pickup', 'dock', 'land', 'level', 'ready'].includes(type)) events.push([s.tick, type])
    })
    if (s.tick === 548) assert.deepEqual([s.phase, s.air, s.score, s.aboard], ['deliver', 53, 160, 6])
  }
  assert.deepEqual(events, [
    [129, 'ready'], [167, 'pickup'], [235, 'pickup'], [284, 'pickup'], [312, 'pickup'],
    [366, 'pickup'], [516, 'pickup'], [548, 'dock'], [655, 'land'], [671, 'land'],
    [687, 'land'], [703, 'land'], [719, 'land'], [735, 'land'], [736, 'level'], [865, 'ready'],
  ])
  assert.deepEqual([s.rescued, s.level, s.score, s.reserves, s.sub.x, s.air], [6, 1, 1520, 3, 21, 64])
})

test('só a quarta perda encerra a partida e o estado final fica congelado', () => {
  const s = mission(defeat.seed)
  advance(s, defeat.ticks - 1, DOWN | FIRE)
  assert.deepEqual([s.reserves, s.end], [0, ''])
  step(s, DOWN | FIRE)
  assert.deepEqual([s.reserves, s.end, s.score], [-1, 'crash', 220])
  const final = structuredClone(s)
  advance(s, 120, UP)
  assert.deepEqual(s, final)
})
