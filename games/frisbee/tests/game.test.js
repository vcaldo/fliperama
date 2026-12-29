import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  FIELD, CEILING, GRAVITY, HIGH, DIVE, HZ, LEFT, RIGHT, PLANE_RADIUS,
  marker, release, replay, step, touches,
} from '../public/js/flight.js'
import { confirm, match, speech, tick } from '../public/js/match.js'
import { pose } from '../public/js/poses.js'
import { pickBridge, bridges } from '../public/js/scenery.js'
import { framing, mapPoint } from '../public/js/renderer.js'

const pairs = JSON.parse(await readFile(new URL('../mensagens.json', import.meta.url), 'utf8'))
const roll = index => (index + .5) / pairs.length
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b)

function launch(game) {
  for (const phase of ['speed', 'angle']) {
    assert.equal(game.phase, phase)
    while (game[phase] < .5) tick(game)
    close(game[phase], .5)
    confirm(game)
  }
  assert.equal(game.attempts.length, game.number - 1)
  assert.equal(speech(game), undefined)
  while (game.phase === 'windup') tick(game)
  assert.equal(game.phase, 'flight')
  assert.equal(game.attempts.length, game.number)
  assert.equal(speech(game).text, game.pair.mensagem)
  assert.equal(speech(game).speaker.id, game.launcher)
}

test('velocidade e ângulo percorrem a barra em 550 ms por sentido', () => {
  assert.deepEqual([0, 33, 66, 99, 132].map(marker), [0, .5, 1, .5, 0])
  const game = match('bobeto', pairs)
  for (const phase of ['speed', 'angle']) {
    assert.equal(game.phase, phase)
    for (let i = 0; i < HZ * .55; i++) tick(game)
    close(game[phase], 1)
    confirm(game)
  }
})

test('o avião percorre a mesma curva 25% mais rápido sem sair do campo', () => {
  for (const id of ['bobeto', 'rotario']) {
    for (const speed of [0, .5, 1]) for (const angle of [0, .5, 1]) {
      const field = release(id, speed, angle)
      const velocity = 300 + speed * 70
      const radians = (7.5 + angle * 6) * Math.PI / 180
      const vy = velocity * Math.sin(radians)
      // Flight time and range before the 25% increase, with gravity of 10.
      const time = (vy + Math.sqrt(vy ** 2 + 20 * (field.origin.y - PLANE_RADIUS))) / 10
      const landing = field.origin.x + velocity * Math.cos(radians) * time
      close(Math.hypot(field.plane.vx, field.plane.vy), velocity * 1.25)
      while (field.points === undefined) step(field, 0)
      assert.equal(field.tick, Math.ceil(time * HZ / 1.25))
      assert.ok(Math.abs(field.plane.x - landing) < field.plane.vx / HZ)
      assert.equal(field.plane.y, PLANE_RADIUS)
      assert.ok(field.plane.x < FIELD)
    }
  }
})

test('as cinco poses da folha de arremesso soltam o avião apenas no quarto quadro', () => {
  for (const id of ['bobeto', 'rotario']) {
    const game = match(id, pairs)
    const frames = new Set()
    confirm(game)
    assert.equal(game.field.launcher.frame, 0)
    frames.add(0)
    confirm(game)
    for (let i = 0; i < 100; i++) {
      const { launcher } = game.field
      assert.equal(launcher.image, id + '-arremesso')
      frames.add(launcher.frame)
      if (launcher.frame < 3) {
        assert.equal(game.field.plane, undefined)
        assert.equal(speech(game), undefined)
      } else {
        assert.equal(game.phase, 'flight')
        assert.equal(speech(game).text, game.pair.mensagem)
      }
      tick(game)
    }
    assert.deepEqual([...frames], [0, 1, 2, 3, 4])
  }
})

test('sorteio sem repetição, inclusive para a primeira e última pontes', () => {
  for (const previous of bridges) {
    const choices = new Set(bridges.map((_, i) => pickBridge(previous, bridges, () => i / bridges.length)))
    assert.equal(choices.size, bridges.length - 1)
    assert.equal(choices.has(previous), false)
  }
  assert.equal(pickBridge('jk', ['jk']), 'jk')
})

test('mesmas barras, origem nas mãos, alcance e altura proporcionais, sem mudar os vetores', () => {
  const b = release('bobeto', .5, .5), r = release('rotario', .5, .5)
  for (const { launcher, plane } of [b, r]) {
    const { x, y } = launcher.hands[0]
    assert.equal(plane.x, x)
    assert.equal(plane.y, y)
    const [px, py] = launcher.id === 'bobeto' ? [564, 272] : [570, 265]
    close((plane.x - launcher.left) / launcher.scale, px)
    close((launcher.top - plane.y) / launcher.scale, py)
  }
  assert.ok(r.plane.y < b.plane.y)
  assert.equal(b.plane.vx, r.plane.vx)
  assert.equal(b.plane.vy, r.plane.vy)
  const difference = b.plane.y - r.plane.y
  for (let i = 0; i < HZ * 3; i++) {
    step(b, 0)
    step(r, 0)
    close(b.plane.y - r.plane.y, difference)
  }
  for (const player of [b.receiver, r.receiver]) close(player.top - 538 * player.scale, 0)
  close(b.receiver.head * 2, r.receiver.head)
  close(r.receiver.head, 128)
})

test('cada quadro usa mãos espelhadas e dimensionadas pela pose, inclusive durante a corrida', () => {
  for (const action of ['wait', 'release', 'high', 'run', 'dive', 'land']) {
    for (let frame = 0; frame < (action === 'run' ? 8 : 1); frame++) {
      const a = pose('bobeto', 100, 1, action, frame)
      const b = pose('rotario', 100, 1, action, frame)
      if (!['dive', 'run'].includes(action)) close(a.head, 2 * b.head)
      for (const player of [a, b]) {
        const mirror = pose(player.id, 100, -1, action, frame)
        for (const [i, hand] of player.hands.entries()) {
          close(mirror.hands[i].x, 200 - hand.x)
          close(mirror.hands[i].y, hand.y)
          close(mirror.hands[i].radius, hand.radius)
          assert.ok(touches(hand, player))
          assert.ok(!touches({ x: player.x, y: player.head * .5 }, player))
        }
      }
      assert.ok(b.hands[0].radius < a.hands[0].radius)
    }
  }
})

for (const launcher of ['bobeto', 'rotario']) {
  test(launcher + ' lança, a mão no limite recebe e um centésimo acima passa sem resposta', () => {
    for (const clearance of [0, .01]) {
      const game = match(launcher, pairs, () => 0)
      launch(game)
      const { receiver, plane } = game.field
      const high = pose(receiver.id, receiver.x, -1, 'high')
      const palm = high.hands[0]
      // Cross the top tangent of the palm between samples at constant height.
      const y = palm.y + palm.radius + PLANE_RADIUS + clearance
      Object.assign(plane, { x: palm.x - 2, y, vx: 4 * HZ, vy: GRAVITY / (2 * HZ) })
      tick(game, HIGH)
      if (clearance) {
        assert.equal(game.phase, 'flight')
        while (game.phase === 'flight') tick(game, HIGH)
        assert.equal(game.total, 0)
        assert.equal(game.reply, null)
        assert.equal(speech(game), undefined)
      } else {
        assert.equal(game.phase, 'outcome')
        assert.equal(game.total, 150)
        assert.equal(speech(game).speaker.id, receiver.id)
        assert.equal(speech(game).text, 'sentado ponte e vc')
      }
    }
  })
}

test('a mesma altura fica ao alcance de Bobeto e acima de Rotário', () => {
  const tall = pose('bobeto', 1000, -1, 'high')
  const short = pose('rotario', 1000, -1, 'high')
  assert.ok(touches(tall.hands[0], tall))
  assert.ok(!touches({ x: short.hands[0].x, y: tall.hands[0].y }, short))
})

// Real input sequences at the centre of both bars. Approach, stop and catch.
// These run without moving the plane or the players from their initial positions.
const routes = {
  bobeto: [
    [RIGHT, 130, 1131, RIGHT, 200], [RIGHT, 175, 1200, RIGHT | DIVE, 300],
    [RIGHT, 300, 1193, LEFT, 250], [RIGHT, 310, 1215, LEFT | DIVE, 350],
    [0, 0, 1028, RIGHT | HIGH, 150],
  ],
  rotario: [
    [LEFT, 25, 1077, RIGHT, 200], [0, 0, 1112, RIGHT | DIVE, 300],
    [RIGHT, 90, 1085, LEFT, 250], [RIGHT, 130, 1108, LEFT | DIVE, 350],
    [0, 0, 850, LEFT | HIGH, 150],
  ],
}

function play(game, route) {
  const [approach, duration, start, action, expected] = route
  launch(game)
  while (game.phase === 'flight') {
    const t = game.field.tick
    tick(game, t >= start ? action : t >= 600 && t < 600 + duration ? approach : 0)
  }
  assert.equal(game.field.points, expected)
}

test('os dois receptores conseguem as cinco recepções, com uma categoria por jogada', () => {
  for (const [id, plans] of Object.entries(routes)) {
    for (const plan of plans) {
      const game = match(id, pairs, () => roll(3))
      play(game, plan)
      assert.equal(game.total, plan.at(-1))
      assert.equal(game.results.length, 1)
      assert.equal(speech(game).text, 'nada mein, so paguei o uber')
      const { receiver } = game.field
      const view = framing(game.field, 320, 500)
      assert.ok(view.x(receiver.left) >= 0)
      assert.ok(view.x(receiver.left + receiver.width * receiver.scale) <= 320)
      for (let i = 0; i < 80; i++) tick(game, DIVE)
      assert.equal(game.total, plan.at(-1))
    }
  }
})

test('três tentativas fixam quem lança, incluem a falha e são reproduzíveis no servidor', () => {
  for (const [id, plans] of Object.entries(routes)) {
    const game = match(id, pairs, () => roll(2))
    play(game, plans[0])
    assert.equal(speech(game).text, 'ytb')
    confirm(game)
    launch(game)
    while (game.phase === 'flight') tick(game)
    assert.equal(game.number, 2)
    assert.equal(game.total, 200)
    assert.equal(speech(game), undefined)
    while (game.phase === 'outcome') tick(game)
    play(game, plans[4])
    while (game.phase === 'outcome') tick(game)
    assert.equal(game.phase, 'result')
    assert.deepEqual(game.results, [200, 0, 150])
    assert.equal(game.total, 350)
    assert.equal(replay(game), 350)
  }
})

test('um novo par participa do sorteio e o emoji é escolhido uma só vez na recepção', () => {
  const extra = [...pairs, { mensagem: '5', resposta: '6' }]
  const newPair = match('rotario', extra, () => (extra.length - .5) / extra.length)
  assert.equal(newPair.pair, extra.at(-1))
  play(newPair, routes.rotario[2])
  assert.equal(speech(newPair).text, '6')
  let draws = 0
  const game = match('bobeto', pairs, () => ++draws === 1 ? roll(1) : .99)
  assert.equal(draws, 1)
  assert.equal(game.pair.mensagem, 'e a foto do almoço?')
  play(game, routes.bobeto[4])
  const reply = speech(game).text
  assert.match(reply, /^\p{Extended_Pictographic}$/u)
  for (let i = 0; i < HZ; i++) {
    tick(game)
    assert.equal(speech(game).text, reply)
  }
  assert.equal(draws, 2)
})

test('a câmera acompanha o avião até no voo mais alto e o mapa independe do enquadramento', () => {
  const field = release('bobeto', 1, 1)
  for (const [w, h] of [[1366, 508], [390, 540], [844, 240]]) {
    assert.ok(mapPoint(w, h, 0, 0).x >= 0)
    assert.ok(mapPoint(w, h, FIELD, 0).x <= w)
    assert.ok(mapPoint(w, h, 0, CEILING).y > 0)
  }
  const previous = new Map()
  while (field.points === undefined) {
    step(field, 0)
    const { x, y } = field.plane
    const actual = mapPoint(600, 60, x, y)
    const snapshot = { ...field.plane }
    assert.ok(y <= CEILING)
    for (const [w, h] of [[1366, 508], [390, 540], [844, 240]]) {
      const view = framing(field, w, h)
      const margin = 20 * view.scale
      assert.ok(view.x(x) >= margin && view.x(x) <= w - margin)
      assert.ok(view.y(y) >= margin && view.y(y) < h)
      assert.ok(view.scroll >= (previous.get(w) ?? -Infinity) - 1e-8)
      previous.set(w, view.scroll)
      assert.deepEqual(field.plane, snapshot)
      assert.deepEqual(mapPoint(600, 60, x, y), actual)
    }
  }
})
