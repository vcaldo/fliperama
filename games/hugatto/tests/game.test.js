import test from 'node:test'
import assert from 'node:assert/strict'
import { RULES, RIVALS, advance, fillTrack, flap, gapForLevel, levelForScore, startGame, tilt, touchesTower } from '../public/js/game.js'
import { BODY, INSET, LAYERS, SCENES, layerFrame, sceneForLevel, sceneFrame } from '../public/js/scenes.js'

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

test('impulso substitui a velocidade, gravidade age e o chão encerra a partida', () => {
  const game = startGame()
  advance(game, 0.4)
  assert.ok(game.y < RULES.startY)
  assert.ok(tilt(game.vy) > 0)
  flap(game)
  flap(game)
  assert.equal(game.vy, -RULES.impulse)
  assert.ok(tilt(game.vy) < 0)
  const fall = startGame()
  advance(fall, 2)
  assert.equal(fall.hit, 'ground')
  assert.equal(fall.score, 0)
  assert.equal(fall.y, RULES.floor - RULES.radius)
  const end = { ...fall }
  flap(fall)
  advance(fall, 5)
  assert.deepEqual(fall, end)
})

test('o teto mantém o personagem visível sem encerrar a partida', () => {
  const game = startGame()
  for (let i = 0; i < 13; i++) {
    flap(game)
    advance(game, 0.1)
  }
  assert.equal(game.hit, null)
  assert.ok(game.y >= RULES.heroSize / 2)
  assert.ok(game.y < RULES.heroSize)
})

test('os dois lados de uma abertura colidem e as quinas dão folga', () => {
  for (const sign of [-1, 1]) {
    const game = startGame()
    const gate = game.gates[0]
    game.distance = gate.x
    game.y = gate.center + sign * (gate.gap / 2 - RULES.radius + 3)
    game.vy = 0
    advance(game, RULES.step)
    assert.equal(game.hit, gate.rival)
    assert.equal(game.score, 0)
  }
  assert.equal(touchesTower(0, RULES.radius), false)
  assert.equal(touchesTower(60, 16), false)
  assert.equal(touchesTower(55, 6), true)
  assert.equal(touchesTower(58, -110), false)
  assert.equal(touchesTower(45, -110), true)
})

test('só conta um ponto depois que o par inteiro ficou para trás', () => {
  const game = startGame()
  const gate = game.gates[0]
  game.y = gate.center
  game.vy = 0
  game.distance = gate.x + RULES.gateWidth / 2
  advance(game, 0.1)
  assert.equal(game.score, 0)
  advance(game, 0.1)
  assert.equal(game.score, 1)
  advance(game, 0.2)
  assert.equal(game.score, 1)
  assert.ok(gate.passed)
  const fresh = startGame()
  assert.equal(fresh.score, 0)
  assert.equal(fresh.hit, null)
  assert.equal(fresh.distance, 0)
  assert.equal(fresh.gates[0].passed, false)
})

test('o mesmo voo a 20, 30, 60, 90, 120 e 144 quadros/s tem o mesmo resultado', () => {
  function fly(fps) {
    const game = startGame(seeded(123))
    for (let frame = 0; frame < fps * 5; frame++) {
      if (frame % (fps / 2) === 0) flap(game)
      advance(game, 1 / fps)
    }
    return [game.distance, game.elapsed, game.y, game.vy, game.hit, game.score]
  }
  const reference = fly(60)
  assert.ok(reference[0] > RULES.firstGate / 2)
  for (const fps of [20, 30, 90, 120, 144]) assert.deepEqual(fly(fps), reference)
})

test('sequências longas respeitam margens, espaçamento e rotação dos rivais', () => {
  const game = startGame(seeded(315))
  fillTrack(game, RULES.spacing * 10000)
  const gates = game.gates
  for (const [i, gate] of gates.entries()) {
    assert.ok(gate.gap >= RULES.minGap)
    assert.ok(gate.center - gate.gap / 2 >= RULES.minTower)
    assert.ok(gate.center + gate.gap / 2 <= RULES.floor - RULES.minTower)
    if (i > 0) {
      assert.ok(gate.x - gates[i - 1].x >= RULES.minSpacing)
      assert.ok(Math.abs(gate.center - gates[i - 1].center) <= RULES.maxShift)
      assert.notEqual(gate.rival, gates[i - 1].rival)
    }
    if ((i + 1) % RIVALS.length === 0) {
      const bag = gates.slice(i + 1 - RIVALS.length, i + 1)
      assert.equal(new Set(bag.map(g => g.rival)).size, RIVALS.length)
    }
  }
})

test('o jogo continua atravessável mesmo na dificuldade máxima e ao girar a tela', () => {
  for (let seed = 0; seed < 100; seed++) {
    const game = startGame(seeded(seed))
    // This pilot sees only the next unpassed gate and taps at 30 Hz or less.
    while (!game.hit && game.score < 100 && game.elapsed < 200) {
      const next = game.gates.find(g => !g.passed)
      assert.equal(game.level, levelForScore(game.score))
      assert.equal(next.gap, gapForLevel(game.level))
      if (game.y >= next.center + 25 && game.vy >= 0) flap(game)
      const portrait = game.score % 2 === 0
      advance(game, 1 / 30, portrait ? 85 : 510, portrait ? 210 : 1460)
      assert.ok(game.gates.length < 13)
    }
    assert.equal(game.score, 100, 'seed ' + seed)
    assert.equal(game.hit, null)
  }
})

test('cada quinto par completo troca o cenário e estreita o próximo vão, inclusive na segunda volta', () => {
  const game = startGame(seeded(5))
  const levels = []
  fillTrack(game, RULES.spacing * 50)
  const original = game.gates.map(g => g.gap)
  assert.equal(game.level, 1)
  assert.equal(game.levelStart, 0)
  let distance = 0
  for (let i = 0; i < 50; i++) {
    const gate = game.gates.find(g => !g.passed)
    if (i % 5 === 0) levels.push([game.level, sceneForLevel(game.level).id, gate.gap])
    assert.equal(gate.gap, original[i])
    assert.equal(gate.gap, Math.max(142, 182 - 5 * Math.floor(i / 5)))
    game.distance = gate.x + RULES.gateWidth / 2 + RULES.radius - 2
    game.y = gate.center
    game.vy = 0
    advance(game, RULES.step)
    assert.equal(game.score, i)
    assert.equal(game.level, Math.floor(i / 5) + 1)
    advance(game, RULES.step)
    assert.equal(game.score, i + 1)
    assert.equal(game.level, Math.floor((i + 1) / 5) + 1)
    if ((i + 1) % 5 === 0) distance = game.distance
    assert.equal(game.levelStart, distance)
  }
  assert.deepEqual(levels, [
    [1, 'rio', 182], [2, 'unb', 177], [3, 'itau', 172], [4, 'maracana', 167],
    [5, 'hugos-mansion', 162], [6, 'quarto', 157], [7, 'podcast', 152],
    [8, 'rio', 147], [9, 'unb', 142], [10, 'itau', 142],
  ])
  const fresh = startGame()
  assert.equal(fresh.level, 1)
  assert.equal(fresh.gates[0].gap, RULES.initialGap)
  assert.equal(sceneForLevel(fresh.level).id, 'rio')
})

test('o recorte mantém os marcos e o primeiro plano anda mais que os demais', () => {
  // Left and right pixels of the landmarks, measured in the 864 px drawings.
  const landmarks = [[412, 497], [299, 440], [413, 451], [385, 479], [361, 502], [424, 510], [500, 628]]
  assert.equal(new Set(SCENES.map(scene => scene.id)).size, 7)
  for (const [i, scene] of SCENES.entries()) {
    assert.equal(sceneForLevel(i + 1 + 20 * SCENES.length), scene)
    for (const width of [275, 333, 480, 720, 1280, 1558, 1930, 2900]) {
      let shift = 0
      for (const layer of LAYERS) {
        const first = layerFrame(layer, { scene, pan: 0 }, width)
        const last = layerFrame(layer, { scene, pan: 1 }, width)
        assert.ok(first.x - last.x > shift)
        shift = first.x - last.x
        for (const { x, w, h } of [first, last]) {
          assert.ok(x <= 0 && x + w >= width)
          if (layer.key === 'sky') assert.equal(h, RULES.floor)
          if (layer.key === 'near') assert.ok(h < RULES.floor / 2)
          if (layer.key === 'landmark') {
            assert.ok(RULES.floor - h * (1 - 48 / layer.height) >= -1e-6)
            if (width <= 1558) assert.equal(h, w * layer.height / BODY)
            for (const pixel of landmarks[i]) {
              const landmark = x + w * (pixel - INSET) / BODY
              assert.ok(landmark > 0 && landmark < width, scene.id + ' ' + width)
            }
          }
        }
      }
    }
  }
})

test('as sete emendas ligam os enquadramentos sem saltos, inclusive de volta ao Rio', () => {
  const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' ≠ ' + y)
  for (const [i, scene] of SCENES.entries()) {
    const next = SCENES[(i + 1) % SCENES.length]
    for (const width of [275, 333, 590, 720, 1040, 1558.15, 2900]) {
      const speed = []
      for (const layer of LAYERS) {
        const start = layerFrame(layer, { scene, pan: 1 }, width)
        const end = layerFrame(layer, { scene: next, pan: 0 }, width)
        let previous = Infinity
        for (let t = 0; t <= 100; t++) {
          const { x, w, join, h } = layerFrame(layer, { scene, next, progress: t / 100 }, width)
          if (t > 0) {
            const step = previous - x
            assert.ok(step > (speed[t] ?? 0), [scene.id, layer.key, width, t].join(' '))
            speed[t] = step
          }
          assert.equal(h, start.h)
          assert.ok(x <= 0 && x + 2 * w + join >= width)
          if (t === 0) close(x, start.x)
          if (t === 50) close(x + w + join / 2, width / 2)
          if (t === 100) close(x + w + join, end.x)
          previous = x
        }
      }
    }
  }
})

test('a última coluna da emenda encontra a primeira da chegada na mesma posição física ao girar a tela', () => {
  for (const [pixels, height] of [[780, 1688], [1688, 780], [1366, 768], [915, 412], [2400, 675]]) {
    const scale = height / RULES.height
    for (const [i, scene] of SCENES.entries()) {
      const next = sceneForLevel(i + 2)
      for (const layer of LAYERS) {
        const last = layerFrame(layer, { scene, next, progress: 1 }, pixels, scale)
        const first = layerFrame(layer, { scene: next, pan: 0 }, pixels, scale)
        assert.equal(last.x + last.w + last.join, first.x)
      }
    }
  }
})

test('a câmera atravessa cada emenda no quinto ponto, inclusive na velocidade máxima', () => {
  const game = startGame(seeded(5))
  const crossings = []
  let previous = sceneFrame(game)
  while (game.score < 71 && !game.hit) {
    const next = game.gates.find(g => !g.passed)
    if (game.y >= next.center + 25 && game.vy >= 0) flap(game)
    const level = game.level
    advance(game, RULES.step, 80, 240)
    const frame = sceneFrame(game)
    if (frame.next) {
      assert.equal(frame.progress >= .5 ? frame.next : frame.scene, sceneForLevel(game.level))
      const step = frame.progress - (previous.progress ?? 0)
      assert.ok(step > 0 && step < .005)
      if (level !== game.level) {
        assert.equal(frame.progress, .5)
        crossings.push([frame.scene.id, frame.next.id])
      }
    } else if (previous.next) {
      assert.ok(previous.progress > .995)
      assert.equal(frame.scene, previous.next)
      assert.ok(frame.pan < .005)
    } else {
      assert.ok(frame.pan > previous.pan && frame.pan - previous.pan < .005)
    }
    previous = frame
  }
  assert.equal(game.score, 71)
  const cycle = SCENES.map((scene, i) => [scene.id, SCENES[(i + 1) % 7].id])
  assert.deepEqual(crossings, [...cycle, ...cycle])
})

test('o menu e a preferência por movimento reduzido deixam o fundo parado', () => {
  const menu = SCENES[3]
  assert.deepEqual(sceneFrame(null, menu), { scene: menu, pan: .5 })
  for (const distance of [0, 150, 1000]) {
    const game = { level: 8, levelStart: 0, distance }
    assert.deepEqual(sceneFrame(game, menu, true), { scene: SCENES[0], pan: .5 })
  }
})
