import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import WebSocket from 'ws'
import { World } from '../public/js/game.js'
import { fromBits } from '../public/js/net.js'
import { Predictor } from '../public/js/predict.js'
import { parseMessage } from '../messages.js'
import { createRooms } from '../rooms.js'
import { config, fixture, mount } from './fixture.js'

const FRAME = 1000 / 60
const still = { character: 'gilson', duration: 30 }

// The rooms with a fake clock and fake connections. Nothing here waits in real time.
function arena({ save } = {}) {
  let time = 1e6
  const saved = []
  const errors = []
  const rooms = createRooms({
    now: () => time,
    save: save ?? (match => { saved.push(match); return [{ position: 1, wins: 1 }, { position: 2, wins: 0 }] }),
    log: text => errors.push(text),
  })
  function player(name) {
    const inbox = []
    const me = {
      inbox, replaced: 0,
      last: t => inbox.findLast(m => m.t === t),
      count: t => inbox.filter(m => m.t === t).length,
      send: (t, data) => me.seat.receive({ t, ...data }),
      connect() {
        me.seat = rooms.connect({ id: 'id-' + name, name, expired: () => me.expired }, {
          send: message => inbox.push(structuredClone(message)), replaced: () => me.replaced++,
        })
        return me
      },
      drop: () => me.seat.disconnect(),
    }
    return me.connect()
  }
  function run(seconds, each) {
    for (const end = time + seconds * 1000; time < end;) {
      time += FRAME
      rooms.run()
      each?.()
    }
  }
  function duel(options = still) {
    const [ana, beto] = [player('Ana'), player('Beto')]
    ana.send('create', options)
    beto.send('join', { room: ana.last('rooms').yours })
    return [ana, beto]
  }
  return { rooms, saved, errors, player, run, duel, now: () => time }
}

test('só cabem duas salas, e a lista mostra tempo, dono e personagem', () => {
  const { player } = arena()
  const [ana, beto, caio, duda] = ['Ana', 'Beto', 'Caio', 'Duda'].map(player)
  ana.send('create', { duration: 90, character: 'sanches' })
  beto.send('create', still)
  caio.send('create', still)
  assert.match(caio.last('error').text, /ocupadas/)
  assert.deepEqual(duda.last('rooms'), { t: 'rooms', yours: null, watching: null, invite: null, rooms: [
    { id: 1, duration: 90, watchers: 0, names: ['Ana'], character: 'sanches', state: 'waiting' },
    { id: 2, duration: 30, watchers: 0, names: ['Beto'], character: 'gilson', state: 'waiting' },
  ] })
  assert.ok(!JSON.stringify(duda.inbox).includes('id-'), 'o ID do Telegram não sai do servidor')
  duda.send('join', { room: 1 })
  assert.deepEqual([duda.last('start').side, duda.last('start').duration, duda.last('start').characters],
    [1, 90, ['sanches', 'gilson']])
  caio.send('join', { room: 1 })
  assert.match(caio.last('error').text, /completa/)
  // A match in progress still counts towards the limit.
  caio.send('create', still)
  assert.equal(caio.last('rooms').yours, null)
  beto.send('leave')
  caio.send('create', still)
  assert.equal(caio.last('rooms').yours, 3)
})

test('configuração inválida, sala própria e mensagens estranhas não mudam nada', () => {
  const { player, rooms } = arena()
  const ana = player('Ana')
  for (const bad of [{ duration: 31 }, { duration: '30' }, { character: 'pele' }, { character: 'toString' }]) ana.send('create', { ...still, ...bad })
  assert.equal(rooms.size, 0)
  ana.send('create', still)
  ana.send('create', still)
  ana.send('join', { room: 1 })
  ana.send('join', { room: 99 })
  for (const message of [null, 7, 'x', [], {}, { t: 'constructor' }, { t: '__proto__' }, { t: 'i', k: [[1, 1]] }, { t: 'again' }]) ana.seat.receive(message)
  assert.equal(rooms.size, 1)
  assert.equal(ana.count('start'), 0)
})

test('a partida acaba no tempo da sala, com o placar do servidor, e a revanche exige os dois', () => {
  for (const duration of [30, 120]) {
    const { saved, run, duel } = arena()
    const [ana, beto] = duel({ ...still, duration })
    const { n } = ana.last('s')
    ana.send('i', { k: [[n + 1, 2]] })
    let seconds = 0
    run(duration * 3, () => { if (!ana.last('end')) seconds += FRAME / 1000 })
    assert.ok(seconds >= duration + 3, 'durou ' + seconds)
    assert.equal(saved.length, 1)
    assert.deepEqual(saved[0].players, [{ id: 'id-Ana', name: 'Ana' }, { id: 'id-Beto', name: 'Beto' }])
    const { score, winner } = saved[0]
    assert.equal(winner, Math.sign(score[0] - score[1]) === 0 ? -1 : score[0] > score[1] ? 0 : 1)
    assert.deepEqual(ana.last('end'), { t: 'end', score, winner, walkover: false, rank: { position: 1, wins: 1 } })
  }
  const { run, duel, rooms, saved } = arena()
  const [ana, beto] = duel()
  while (!ana.last('end')) run(1)
  ana.send('again')
  assert.equal(ana.last('again').mine, true)
  assert.equal(beto.last('again').mine, false)
  assert.equal(ana.count('start'), 1)
  beto.send('again')
  assert.equal(ana.count('start'), 2)
  assert.deepEqual(ana.last('s').w[1], [0, 0])
  while (saved.length < 2) run(1)
  // Nobody asked for another one, so the room goes back to the list.
  run(61)
  assert.equal(rooms.size, 0)
  assert.equal(beto.last('closed').reason, 'idle')
})

test('sair no meio dá a vitória a quem ficou, mesmo perdendo, e libera a sala', () => {
  const { saved, run, duel, rooms } = arena()
  const [ana, beto] = duel()
  run(5)
  ana.send('leave')
  assert.equal(saved[0].winner, 1)
  assert.equal(saved[0].walkover, true)
  assert.deepEqual(beto.last('closed'), { t: 'closed', reason: 'left', name: 'Ana' })
  assert.equal(rooms.size, 0)
})

test('queda de conexão congela a partida, e voltar continua do mesmo ponto', () => {
  const { saved, run, duel } = arena()
  const [ana, beto] = duel()
  run(6)
  beto.drop()
  const { n } = ana.last('s')
  assert.equal(ana.last('away').name, 'Beto')
  run(10)
  assert.equal(ana.last('s').n, n)
  assert.equal(ana.last('s').f, 1)
  beto.connect()
  assert.equal(beto.last('start').side, 1)
  run(3)
  assert.equal(ana.last('s').f, 0)
  assert.ok(ana.last('s').n > n)
  assert.equal(saved.length, 0)
  // The allowance is per match, so a second long absence loses.
  beto.drop()
  run(6)
  assert.equal(saved[0].winner, 0)
  assert.equal(saved[0].walkover, true)
  assert.equal(ana.last('closed').name, 'Beto')
})

test('se os dois somem, a partida é descartada', () => {
  const { saved, run, duel, rooms } = arena()
  duel().forEach(player => player.drop())
  run(16)
  assert.equal(rooms.size, 0)
  assert.deepEqual(saved, [])
})

test('a sala espera o dono voltar do chat, mas não para sempre', () => {
  const { run, player, rooms } = arena()
  const [ana, beto] = ['Ana', 'Beto'].map(player)
  ana.send('create', still)
  ana.drop()
  assert.equal(beto.last('rooms').rooms[0].state, 'away')
  beto.send('join', { room: 1 })
  assert.equal(beto.count('start'), 0)
  run(50)
  ana.connect()
  assert.equal(ana.last('rooms').yours, 1)
  assert.equal(beto.last('rooms').rooms[0].state, 'waiting')
  run(60)
  assert.equal(rooms.size, 1)
  ana.drop()
  run(181)
  assert.equal(rooms.size, 0)
  ana.connect().send('create', still)
  run(601)
  assert.equal(rooms.size, 0)
  assert.equal(ana.last('closed').reason, 'idle')
})

test('quem assiste recebe a partida e o resultado, sem jogar nem ocupar vaga', () => {
  const { player, run, duel, saved, rooms } = arena()
  const [ana, beto] = duel()
  const caio = player('Caio')
  const [open] = caio.last('rooms').rooms
  assert.equal(open.state, 'playing')
  caio.send('watch', { room: open.id })
  assert.equal(caio.last('start').side, null)
  assert.equal(ana.last('rooms').rooms[0].watchers, 1)
  assert.equal(caio.last('rooms').watching, open.id)
  run(5)
  assert.deepEqual(caio.last('s'), ana.last('s'))
  caio.send('i', { k: [[ana.last('s').n + 1, 2]] })
  caio.send('again')
  run(1)
  assert.deepEqual(ana.last('s').b, [0, 0])
  // Leaving the stands changes nothing on the field.
  caio.send('leave')
  assert.equal(ana.last('rooms').rooms[0].watchers, 0)
  assert.equal(saved.length, 0)
  const seen = caio.count('s')
  run(1)
  assert.equal(caio.count('s'), seen)
  caio.send('watch', { room: open.id })
  while (!caio.last('end')) run(1)
  assert.equal(caio.last('end').rank, null)
  assert.deepEqual(caio.last('end').score, ana.last('end').score)
  assert.equal(saved[0].players.length, 2)
  player('Duda').send('watch', { room: open.id })
  // A rematch plays for the same audience.
  ana.send('again')
  beto.send('again')
  assert.equal(caio.count('start'), 3)
  // Players cannot watch, and creating a room leaves the stands.
  ana.send('watch', { room: open.id })
  assert.match(ana.last('error').text, /já está em uma sala/)
  caio.send('create', still)
  assert.equal(caio.last('rooms').watching, null)
  assert.equal(rooms.size, 2)
  ana.drop()
  beto.drop()
  const duda = player('Duda')
  duda.send('watch', { room: open.id })
  run(16)
  assert.equal(duda.last('closed').reason, 'gone')
})

test('a plateia tem limite e quem cai sai dela', () => {
  const { player, duel, run } = arena()
  const [ana] = duel()
  const fans = Array.from({ length: 21 }, (_, i) => player('Fa ' + i))
  fans.forEach(fan => fan.send('watch', { room: 1 }))
  assert.equal(ana.last('rooms').rooms[0].watchers, 20)
  assert.match(fans[20].last('error').text, /cheia/)
  fans[0].drop()
  assert.equal(ana.last('rooms').rooms[0].watchers, 19)
  run(3)
  assert.equal(ana.last('s').f, 0)
})

test('o convite acha a sala, só o dono o recebe, e a sala fechada é avisada', () => {
  const { player, rooms } = arena()
  const [ana, beto] = ['Ana', 'Beto'].map(player)
  ana.send('create', still)
  const { invite } = ana.last('rooms')
  assert.match(invite, /^[a-f0-9]{12}$/)
  assert.equal(beto.last('rooms').invite, null)
  assert.ok(!JSON.stringify(beto.inbox).includes(invite))
  assert.equal(rooms.codeOf('id-Ana'), invite)
  assert.deepEqual([rooms.waiting('id-Beto'), rooms.waiting('id-Ana')], [['Ana'], []])
  beto.send('accept', { code: invite })
  assert.equal(beto.last('invited').room, 1)
  ana.send('leave')
  beto.send('accept', { code: invite })
  assert.match(beto.last('error').text, /já fechou/)
})

test('uma partida que falha fecha só a própria sala', () => {
  const { player, run, duel, rooms, errors } = arena()
  const [ana] = duel()
  const [caio, duda] = ['Caio', 'Duda'].map(player)
  caio.send('create', still)
  duda.send('join', { room: caio.last('rooms').yours })
  run(3)
  // A broken connection object stands for any unexpected failure during the match.
  let armed = true
  const link = ana.inbox.push
  ana.inbox.push = m => { if (armed && m.t === 's') { armed = false; throw new Error('falha') } return link.call(ana.inbox, m) }
  run(3)
  assert.equal(errors.length, 1)
  assert.equal(ana.last('closed').reason, 'error')
  assert.equal(rooms.size, 1)
  const { n } = caio.last('s')
  run(1)
  assert.ok(caio.last('s').n > n)
})

test('o formato de cada mensagem é conferido campo a campo', () => {
  const ok = [
    { t: 'create', duration: 30, character: 'gilson' }, { t: 'join', room: 1 }, { t: 'watch', room: 1 },
    { t: 'accept', code: 'a1b2c3d4e5f6' }, { t: 'leave' }, { t: 'again' }, { t: 'i', k: [[0, 0], [12, 31]] }, { t: 'ping', n: 1.5 },
  ]
  for (const message of ok) {
    assert.deepEqual(parseMessage(JSON.stringify(message)), message)
    assert.equal(parseMessage(JSON.stringify({ ...message, extra: 1 })), undefined)
    for (const field of Object.keys(message)) {
      for (const value of [null, true, {}, { valueOf: 1, toString: 1 }, [], [[]]]) {
        const text = JSON.stringify({ ...message, [field]: value })
        assert.equal(parseMessage(text), undefined, text)
      }
      const { [field]: _, ...missing } = message
      assert.equal(parseMessage(JSON.stringify(missing)), undefined)
    }
  }
  for (const text of ['', '{', 'null', '7', '"x"', '[]', '{}', '{"t":"constructor"}', '{"t":"__proto__"}', '{"t":["leave"]}',
    '{"t":"i","k":[[1,2,3]]}', '{"t":"i","k":[[1.5,2]]}', '{"t":"i","k":[[1,32]]}', JSON.stringify({ t: 'i', k: Array(65).fill([1, 1]) }),
    '{"t":"ping","n":1e999}']) assert.equal(parseMessage(text), undefined, text)
})

test('abrir em outro aparelho assume o mesmo lugar', () => {
  const { player, run, duel } = arena()
  const [ana] = duel()
  run(3)
  const old = ana.seat
  ana.connect()
  assert.equal(ana.replaced, 1)
  old.disconnect()
  old.receive({ t: 'leave' })
  run(3)
  assert.equal(ana.last('s').f, 0)
  assert.equal(player('Beto').last('start').side, 1)
})

test('falha ao salvar não derruba a sala', () => {
  const { duel, errors } = arena({ save() { throw new Error('disco') } })
  const [ana, beto] = duel()
  ana.send('leave')
  assert.equal(beto.last('end').rank, null)
  assert.equal(errors.length, 1)
})

test('comandos fora da faixa são recusados, e um toque curto atrasado ainda pula', () => {
  const { run, duel } = arena()
  const [ana] = duel()
  run(5)
  const tick = ana.last('s').n
  for (const item of [[tick + 5000, 4], [NaN, 4], [tick, 99], [tick, -1], 'x', null]) ana.send('i', { k: [item] })
  run(.2)
  assert.equal(ana.last('s').b[0], 0)
  let top = 650
  ana.send('i', { k: [[tick - 50, 4], [tick - 49, 0]] })
  run(.3, () => { top = Math.min(top, ana.last('s').w[4][1]) })
  assert.ok(top < 600, 'altura ' + top)
})

test('o estado viaja pela rede sem mudar a física', () => {
  let bits = [2, 1]
  const controllers = [0, 1].map(side => ({ read: () => fromBits(bits[side]) }))
  const a = new World({ duration: 60, controllers, seed: 42 })
  const b = new World({ duration: 60, controllers, seed: 7 })
  for (let i = 0; i < 6000; i++) {
    if (i % 40 === 0) bits = [(i * 7) % 32, (i * 13) % 32]
    a.step(1 / 120)
    if (i % 200 === 0) b.restore(JSON.parse(JSON.stringify(a.snapshot())))
    else b.step(1 / 120)
    assert.ok(Math.hypot(a.ball.x - b.ball.x, a.ball.y - b.ball.y) < 3, 'passo ' + i)
  }
})

for (const [label, delay, jitter] of [['rede local', 2, 0], ['4G', 60, 25], ['rede ruim', 130, 60]]) {
  test(`previsão com ${label}: o próprio jogador responde na hora e não treme`, () => {
    const { run, duel, now, saved } = arena()
    const [ana, beto] = duel()
    const wires = []
    let noise = 1
    const lag = () => delay + jitter * ((noise = noise * 16807 % 2147483647) / 2147483647)
    // TCP: late, but always in order.
    function wire(deliver) {
      const queue = []
      let last = 0
      wires.push(() => { while (queue[0]?.[0] <= now()) deliver(queue.shift()[1]) })
      return data => queue.push([last = Math.max(last, now() + lag()), data])
    }
    const sides = [ana, beto].map((who, side) => {
      const guess = new Predictor({ duration: 30, side })
      guess.rtt = 2 * (delay + jitter / 2) / 1000
      let seen = who.inbox.length - 1
      const up = wire(k => who.send('i', { k }))
      const down = wire(m => guess.receive(m, now() / 1000))
      return { guess, up, pull() { for (; seen < who.inbox.length; seen++) if (who.inbox[seen].t === 's') down(who.inbox[seen]) } }
    })
    let frame = 0
    let reacted = 0
    let presses = 0
    let jumps = 0
    let before
    run(30, () => {
      if (saved.length) return
      frame++
      wires.forEach(deliver => deliver())
      sides.forEach(({ guess, up, pull }, side) => {
        pull()
        // Walk back and forth, jump and kick.
        const bits = (Math.floor(frame / 45 + side) % 2 ? 2 : 1) | (frame % 70 < 6 ? 4 : 0) | (frame % 50 < 4 ? 8 : 0)
        const x = guess.view().players[side].vx
        guess.advance(FRAME / 1000, now() / 1000, () => bits)
        if (guess.out.length) up(guess.out.splice(0))
        const view = guess.view()
        if (side === 0 && frame % 45 === 0 && view.phase === 'play') {
          presses++
          if (view.players[0].vx !== x) reacted++
        }
        if (side) return
        const step = before && Math.abs(view.players[0].x - before.x)
        if (view.phase === 'play' && before?.phase === 'play' && step > 25) jumps++
        before = { x: view.players[0].x, phase: view.phase }
      })
    })
    assert.ok(presses > 8)
    assert.ok(reacted >= presses * .9, `reagiu ${reacted} de ${presses}`)
    assert.ok(jumps <= 6, 'saltos: ' + jumps)
    // The server and the device agree about the past.
    assert.ok(Math.abs(sides[0].guess.tick - ana.last('s').n) < 120)
  })
}

test('a sessão expirada não aceita comandos no WebSocket já aberto nem grava o duelo', async t => {
  const game = await fixture(t)
  const address = game.address().replace('http', 'ws') + mount + '/api/telegram/rooms'
  const headers = { ...await game.login(), Origin: config.VESTIARIO_ORIGIN }
  const socket = new WebSocket(address, { headers })
  await once(socket, 'message')
  game.advance(12 * 60 * 60 * 1000)
  socket.send(JSON.stringify({ t: 'create', ...still }))
  assert.equal((await once(socket, 'close'))[0], 1008)
  const { duel, saved } = arena()
  const [ana, beto] = duel()
  ana.expired = true
  beto.send('leave')
  assert.deepEqual(saved, [])
})

test('servidor real: exige sessão e origem, salva o duelo e separa os dois rankings', async t => {
  const game = await fixture(t)
  const address = game.address().replace('http', 'ws') + mount + '/api/telegram/rooms'
  const origin = config.VESTIARIO_ORIGIN
  const [ana, beto] = [await game.login({ id: 1, first_name: 'Ana' }), await game.login({ id: 2, first_name: 'Beto' })]
  const refused = async (headers, url = address) => {
    const [, response] = await once(new WebSocket(url, { headers }).on('error', () => {}), 'unexpected-response')
    return response.statusCode
  }
  assert.equal(await refused({ Origin: origin }), 401)
  assert.equal(await refused({ ...ana, Origin: 'https://outro.example' }), 401)
  assert.equal(await refused(ana), 401)
  assert.equal(await refused({ ...ana, Origin: origin }, address.replace('rooms', 'nada')), 404)
  function enter(headers) {
    const socket = new WebSocket(address, { headers: { ...headers, Origin: origin } })
    const inbox = []
    socket.on('message', data => inbox.push(JSON.parse(data)))
    return { socket, inbox, send: m => socket.send(JSON.stringify(m)), async wait(t, ok = () => true) {
      for (;;) {
        const found = inbox.find(m => m.t === t && ok(m))
        if (found) return found
        await once(socket, 'message')
      }
    } }
  }
  const [a, b] = [enter(ana), enter(beto)]
  await a.wait('rooms')
  a.send({ t: 'create', duration: 45, character: 'gilson' })
  const { rooms: [{ id }] } = await b.wait('rooms', m => m.rooms.length)
  b.send({ t: 'join', room: id })
  await Promise.all([a.wait('s', m => m.n > 20), b.wait('s', m => m.n > 20)])
  b.send({ t: 'leave' })
  assert.deepEqual(await a.wait('end'), { t: 'end', score: [0, 0], winner: 0, walkover: true, rank: { position: 1, wins: 1 } })
  const duels = mount + '/api/telegram/duels'
  const line = { draws: 0, goals: 0, balance: 0 }
  assert.deepEqual(await (await game.request(duels, undefined, beto)).json(), {
    player: { position: 2, name: 'Beto', wins: 0, losses: 1, ...line },
    scores: [{ name: 'Ana', wins: 1, losses: 0, ...line }, { name: 'Beto', wins: 0, losses: 1, ...line }],
  })
  assert.equal((await game.request(duels)).status, 401)
  assert.equal((await game.request(duels, {}, ana)).status, 405)
  assert.deepEqual(await (await game.request(mount + '/api/telegram/scores', undefined, ana)).json(), { scores: [] })
  const page = await game.raw(mount + '/telegram')
  assert.match(page.headers.get('content-security-policy'), /connect-src 'self' wss:\/\/jogar\.example\.org/)
  // Garbage closes the connection. Stopping the server does not wait for the others.
  b.socket.send('{')
  assert.equal((await once(b.socket, 'close'))[0], 1008)
  const closed = once(a.socket, 'close')
  await game.start()
  await closed
  assert.equal((await (await game.request(duels, undefined, ana)).json()).player.wins, 1)
})

// Regression: this ping used to throw inside the socket's handler and stop the whole process.
test('mensagem fora do formato fecha só a conexão que a enviou, e a outra partida continua', async t => {
  const game = await fixture(t)
  const address = game.address().replace('http', 'ws') + mount + '/api/telegram/rooms'
  async function enter(id, first_name) {
    const socket = new WebSocket(address, { headers: { ...await game.login({ id, first_name }), Origin: config.VESTIARIO_ORIGIN } })
    const me = { socket, state: null, rooms: null, send: m => socket.send(typeof m === 'string' ? m : JSON.stringify(m)) }
    socket.on('message', data => {
      const m = JSON.parse(data)
      if (m.t === 's') me.state = m
      if (m.t === 'rooms') me.rooms = m
    })
    await once(socket, 'open')
    return me
  }
  const until = async ready => { while (!ready()) await new Promise(resolve => setTimeout(resolve, 10)) }
  const [ana, beto] = [await enter(1, 'Ana'), await enter(2, 'Beto')]
  ana.send({ t: 'create', duration: 60, character: 'gilson' })
  await until(() => beto.rooms?.rooms.length)
  beto.send({ t: 'join', room: beto.rooms.rooms[0].id })
  await until(() => ana.state?.n > 10)
  for (const [i, bad] of ['{"t":"ping","n":{"valueOf":1,"toString":1}}', '{"t":{"toString":1}}', '{"t":"i","k":[[{},{}]]}', '{"t":"watch","room":"1"}', 'null'].entries()) {
    const intruder = await enter(10 + i, 'Intruso')
    const closed = once(intruder.socket, 'close')
    intruder.send(bad)
    assert.equal((await closed)[0], 1008, bad)
  }
  const { n } = ana.state
  await until(() => ana.state.n > n + 20 && beto.state.n > n + 20)
  assert.equal(ana.state.f, 0)
  assert.equal((await game.raw('/healthz')).status, 200)
  // Even who is playing only loses the connection, and can come back to the match.
  const dropped = once(beto.socket, 'close')
  beto.send('{"t":"ping","n":{}}')
  await dropped
  const back = await enter(2, 'Beto')
  await until(() => back.state)
  await until(() => ana.state.f === 0 && ana.state.n > n + 60)
})

test('o link do convite envia o cartão, e Jogar abre na sala', async t => {
  const game = await fixture(t)
  const code = 'a1b2c3d4e5f6'
  const start = (text, from) => game.update({ message: { chat: { id: from.id, type: 'private' }, from, text } })
  const beto = { id: 2, first_name: 'Beto' }
  const arrive = async (cookie, method = 'POST') => game.raw(mount + '/api/telegram/arrival', { method, headers: cookie })
  const room = async from => (await (await arrive(await game.login(from))).json()).room
  await start('/start vestiario-' + code, beto)
  assert.equal(game.calls.at(-1).method, 'sendGame')
  assert.equal(game.calls.at(-1).params.game_short_name, 'vestiario')
  // Only for who followed the link, and only once.
  assert.equal(await room({ id: 3, first_name: 'Caio' }), null)
  assert.equal(await room(beto), code)
  assert.equal(await room(beto), null)
  const sent = game.calls.length
  for (const text of ['/start', '/start campanha', '/start hugatto-' + code, '/start  vestiario']) await start(text, beto)
  assert.equal(game.calls.length, sent)
  await start('/start vestiario-lixo', beto)
  assert.equal(await room(beto), null)
  // The page asks once for the room. A later visit to the menu stays there.
  await start('/start vestiario-' + code, beto)
  const cookie = await game.login(beto)
  assert.equal((await arrive({})).status, 401)
  assert.equal((await arrive(cookie, 'GET')).status, 405)
  assert.equal((await arrive({ ...cookie, Origin: 'https://outro.example' })).status, 403)
  assert.deepEqual(await (await arrive(cookie)).json(), { room: code })
  assert.deepEqual(await (await arrive(cookie)).json(), { room: null })
  const open = mount + '/api/telegram/rooms'
  assert.equal((await game.request(open)).status, 401)
  assert.deepEqual(await (await game.request(open, undefined, await game.login(beto))).json(), { waiting: [] })
})

test('ranking entre jogadores: vitórias, saldo, gols e nome mais recente', async t => {
  const { mkdtemp, rm } = await import('node:fs/promises')
  const { join } = await import('node:path')
  const { leaderboard } = await import('../leaderboard.js')
  const directory = await mkdtemp(join((await import('node:os')).tmpdir(), 'duelos-'))
  const board = leaderboard(directory)
  t.after(async () => { board.close(); await rm(directory, { recursive: true }) })
  const play = (home, away, score, winner, walkover = false) => board.duel({
    players: [home, away].map(name => ({ id: name[0], name })), score, winner, walkover, duration: 60,
  })
  play('Ana', 'Beto', [3, 1], 0)
  play('Beto', 'Caio', [2, 2], -1)
  play('Caio', 'Ana Nova', [4, 0], 1, true)
  assert.deepEqual(play('Caio', 'Beto', [1, 0], 0), [{ position: 2, wins: 1 }, { position: 3, wins: 0 }])
  let sent
  board.ownDuels({ writeHead() {}, end(text) { sent = JSON.parse(text) } }, 'A')
  assert.deepEqual(sent.scores, [
    { name: 'Ana Nova', wins: 2, draws: 0, losses: 0, goals: 3, balance: -2 },
    { name: 'Caio', wins: 1, draws: 1, losses: 1, goals: 7, balance: 5 },
    { name: 'Beto', wins: 0, draws: 1, losses: 2, goals: 3, balance: -3 },
  ])
  assert.equal(sent.player.position, 1)
})

test('no servidor local, dev abre uma sala sem convite, porque não há bot', async t => {
  const game = await fixture(t, { FLIPERAMA_DEV: '1' })
  const address = game.address()
  const socket = new WebSocket(address.replace('http', 'ws') + mount + '/api/telegram/rooms', { headers: { Origin: address } })
  const next = async () => JSON.parse((await once(socket, 'message'))[0])
  assert.equal((await next()).t, 'rooms')
  socket.send(JSON.stringify({ t: 'create', ...still }))
  const lobby = await next()
  assert.equal(lobby.t, 'rooms')
  assert.equal(lobby.yours, 1)
  assert.equal(lobby.invite, null)
  socket.close()
  assert.deepEqual(game.calls, [])
})
