import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { clips, mixer } from '../public/js/sound.js'
import { mission, step } from '../public/js/dive.js'

test('o jogo usa os nove efeitos do pacote', () => {
  const files = readdirSync(new URL('../public/sounds/', import.meta.url)).sort()
  assert.equal(files.length, 9)
  assert.deepEqual(clips.map(name => name + '.mp3').sort(), files)
})

function engine() {
  const sources = [], loaded = []
  const ctx = {
    state: 'running', destination: {},
    createBufferSource() {
      return {
        connect(to) { this.target = to },
        start(t, offset) { this.offset = offset; sources.push(this) },
        stop() { this.stopped = true; this.onended() },
      }
    },
  }
  const audio = mixer(() => ctx, async (_, name) => {
    loaded.push(name)
    return { name, duration: 2 }
  })
  return { ctx, sources, loaded, audio }
}

test('o áudio vai direto à saída e o mesmo efeito não se sobrepõe', async () => {
  const { ctx, sources, loaded, audio } = engine()
  audio.unlock()
  audio.unlock()
  for (const kind of ['fire', 'fire', 'pickup', 'land', 'crash']) audio.effect(kind)
  await setImmediate()
  assert.deepEqual(sources.map(node => node.buffer.name), ['fireTorpedo', 'rescueDiver', 'deliverDiver', 'destroyPlayer'])
  sources[0].onended()
  audio.effect('fire')
  await setImmediate()
  assert.equal(sources.length, 5)
  assert.equal(loaded.length, 9)
  for (const source of sources) assert.equal(source.target, ctx.destination)
})

test('desligar e religar durante a decodificação descarta os sons antigos e retoma só a recarga atual', async () => {
  const { ctx, sources } = engine()
  let release
  const pending = new Promise(resolve => { release = resolve })
  const audio = mixer(() => ctx, async (_, name) => {
    await pending
    return { name, duration: 2 }
  })
  audio.unlock()
  audio.sync({ phase: 'fill', air: 8 })
  audio.effect('fire')
  audio.silence()
  audio.unlock()
  audio.sync({ phase: 'fill', air: 40 })
  release()
  await setImmediate()
  assert.deepEqual(sources.map(node => [node.buffer.name, node.offset]), [['refitOxygen', 1.25]])
  audio.effect('pickup')
  await setImmediate()
  audio.silence()
  assert.equal(sources.length, 2)
  assert.ok(sources.every(node => node.stopped))
})

test('o impacto conserva o tipo do alvo mesmo quando o próximo grupo já nasceu', async () => {
  for (const armed of [false, true]) {
    const { audio, sources } = engine()
    audio.unlock()
    const s = mission(1)
    s.sub.y = 56
    s.sub.x = 21
    Object.assign(s.lanes[0], { x: 90, dir: 1, vx: .375, armed })
    s.shot = { x: 87, vx: 3 }
    step(s, 0, audio.effect)
    await setImmediate()
    assert.equal(s.lanes[0].armed, false)
    assert.equal(sources[0].buffer.name, armed ? 'destroyEnemySub' : 'destroyShark')
  }
})

test('recarga parcial, alarme e bônus ocupam uma faixa por vez e param na pausa', async () => {
  const { sources, audio } = engine()
  audio.unlock()
  audio.sync({ phase: 'fill', air: 48 })
  await setImmediate()
  assert.deepEqual([sources[0].buffer.name, sources[0].offset, sources[0].loop], ['refitOxygen', 1.5, false])
  audio.sync({ phase: 'active', air: 64 })
  assert.equal(sources[0].stopped, true)
  for (let air = 16; air > 0; air--) audio.sync({ phase: 'active', air })
  await setImmediate()
  assert.deepEqual([sources[1].buffer.name, sources[1].loop], ['lowOxygen', true])
  audio.sync({ phase: 'deliver', air: 5 })
  await setImmediate()
  assert.equal(sources[1].stopped, true)
  assert.deepEqual([sources[2].buffer.name, sources[2].loop], ['dropOxygen', true])
  audio.sync({ phase: 'deliver', air: 0 })
  assert.equal(sources[2].stopped, true)
  audio.effect('land')
  audio.silence()
  await setImmediate()
  assert.equal(sources.length, 3)
  audio.sync({ phase: 'active', air: 12 })
  await setImmediate()
  audio.silence()
  assert.equal(sources[3].stopped, true)
})

test('um navegador sem áudio ou uma falha de decodificação não bloqueia a partida', async () => {
  const silent = mixer(() => { throw new Error('Sem áudio') })
  silent.unlock()
  silent.effect('fire')
  silent.silence()
  const { ctx, sources } = engine()
  let retry = false
  const audio = mixer(() => ctx, async () => {
    if (!retry) throw new Error('Sem conexão')
    return { duration: .3 }
  })
  audio.unlock()
  audio.effect('fire')
  await setImmediate()
  assert.equal(sources.length, 0)
  retry = true
  audio.unlock()
  audio.effect('fire')
  await setImmediate()
  assert.equal(sources.length, 1)
})
