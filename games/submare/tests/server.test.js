import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, mount, origin } from './fixture.js'
import { defeat } from './course.js'

const codeOf = url => new URLSearchParams(url.hash.slice(1)).get('code')
async function app(t, options = { telegram: true }) {
  const server = await fixture(options)
  t.after(server.close)
  return server
}

async function login(game, id, name) {
  const url = await game.launch(id, name)
  assert.equal(url.origin + url.pathname, origin + mount + 'telegram')
  assert.equal(url.search, '')
  const body = { code: codeOf(url) }
  const response = await game.api('session', body, { Origin: origin })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { name })
  const ticket = response.headers.get('set-cookie')
  assert.ok(ticket.startsWith('__Secure-submare=') &&
    ticket.endsWith('; Path=/games/submare/; Max-Age=43200; HttpOnly; Secure; SameSite=Strict'))
  assert.equal((await game.api('session', body)).status, 401)
  return { Cookie: ticket.split(';')[0] }
}

test('sem bot o serviço é saudável e exige sessão na partida e nos dois métodos do ranking', async t => {
  const game = await app(t, {})
  assert.deepEqual(await (await game.request('/healthz')).json(), { ok: true })
  for (const suffix of ['', 'telegram', 'index.html']) {
    const page = await game.request(mount + suffix)
    assert.equal(page.headers.get('x-fliperama-game'), null)
    assert.equal(page.headers.get('cache-control'), 'no-store')
    const html = await page.text()
    assert.match(html, /Abra este jogo pelo Telegram/)
    assert.doesNotMatch(html, /<canvas/)
  }
  for (const path of ['game.html', 'docs/capa.png', 'tests/course.js', 'index.js', 'replay.js']) {
    assert.equal((await game.request(mount + path)).status, 404)
  }
  for (const [path, body] of [['session'], ['scores'], ['session', { code: 'fake' }], ['scores', defeat]]) {
    assert.equal((await game.api(path, body)).status, 401)
  }
  assert.equal((await game.request('/api/telegram/webhook', {})).status, 404)
})

test('dev abre diretamente e persiste o recorde local sem credenciais nem chamadas externas', async t => {
  const game = await app(t, { dev: true })
  assert.equal((await game.request(mount)).headers.get('x-fliperama-game'), 'submare')
  assert.deepEqual(await (await game.api('session')).json(), { name: 'dev' })
  assert.equal((await game.api('scores', defeat, { Origin: origin })).status, 403)
  const { player } = await (await game.api('scores', defeat, { Origin: game.host })).json()
  assert.deepEqual(player, { position: 1, name: 'dev', best: 220 })
  await game.restart()
  assert.deepEqual((await (await game.api('scores')).json()).scores, [player])
  assert.deepEqual(game.calls, [])
})

test('comandos em privado e grupo enviam o cartão e duas pessoas no mesmo botão recebem sessões distintas', async t => {
  const game = await app(t)
  for (const [id, type, text] of [[88, 'private', '/submare'], [-10, 'group', '/submare@fliperamagamesbot']]) {
    const response = await game.update({ message: { text, chat: { id, type }, from: { id: 88 } } })
    assert.equal(response.status, 200)
    const call = game.calls.at(-1)
    assert.equal(call.method, 'sendGame')
    assert.equal(call.chat_id, id)
    assert.equal(call.game_short_name, 'submare')
    assert.deepEqual(call.reply_markup.inline_keyboard[0][0], { text: 'Jogar', callback_game: {} })
  }
  const a = await login(game, 707, 'Bia')
  const b = await login(game, 808, 'João')
  assert.ok(a.Cookie !== b.Cookie)
  for (const [cookie, name] of [[a, 'Bia'], [b, 'João']]) {
    const html = await game.request(mount + 'telegram', undefined, cookie)
    assert.equal(html.headers.get('x-fliperama-game'), 'submare')
    assert.match(await html.text(), /<canvas/)
    assert.deepEqual(await (await game.api('session', undefined, cookie)).json(), { name })
  }
  assert.equal(game.calls.filter(call => call.method === 'answerCallbackQuery' && !call.cache_time).length, 2)
  assert.equal((await game.api('scores', undefined, { Cookie: a.Cookie.replace('submare', 'hugatto') })).status, 401)
})

test('validade de 90 segundos para troca, 12 horas para sessão e isolamento da origem', async t => {
  const game = await app(t)
  const body = { code: codeOf(await game.launch()) }
  const foreign = { Origin: 'https://outro.test' }
  assert.equal((await game.api('session', body, foreign)).status, 403)
  game.advance(90000)
  assert.equal((await game.api('session', body)).status, 401)
  const headers = await login(game, 44, 'Ana')
  assert.equal((await game.api('scores', defeat, { ...headers, ...foreign })).status, 403)
  assert.equal((await game.api('scores', undefined, { ...headers, ...foreign })).status, 403)
  game.advance(12 * 60 * 60 * 1000)
  assert.equal((await game.api('session', undefined, headers)).status, 401)
  assert.equal((await game.api('scores', defeat, headers)).status, 401)
  assert.equal((await game.api('scores', undefined, headers)).status, 401)
  assert.match(await (await game.request(mount, undefined, headers)).text(), /Abra este jogo pelo Telegram/)
})

test('o servidor rejeita pontuação pronta, partida truncada, conteúdo incorreto ou grande demais', async t => {
  const game = await app(t)
  const headers = await login(game, 47, 'Nina')
  for (const body of [null, [], { score: 200 }, { ...defeat, score: 400 }, { ...defeat, ticks: 50 }]) {
    assert.equal((await game.api('scores', body, headers)).status, 400)
  }
  assert.equal((await game.api('scores', defeat, { ...headers, 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await game.api('scores', { data: 'a'.repeat(525000) }, headers)).status, 413)
  assert.equal((await fetch(game.url + 'api/telegram/scores', { method: 'PUT', headers })).status, 405)
  assert.deepEqual((await (await game.api('scores', undefined, headers)).json()).scores, [])
})

test('reenvio não duplica pontos, maior recorde vence e empate preserva a primeira inscrição', async t => {
  const game = await app(t)
  const a = await login(game, 1234567890123, 'Leo')
  const b = await login(game, 1234567890124, 'Iara')
  const read = async (player, body) => {
    const response = await game.api('scores', body, player)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return response.json()
  }
  const first = await read(a, { ...defeat, name: 'Outro', user_id: 1234567890124 })
  assert.deepEqual(first, await read(a, defeat))
  assert.equal(first.total, 220)
  assert.deepEqual((await read(b, defeat)).scores, [
    { position: 1, name: 'Leo', best: 220 }, { position: 2, name: 'Iara', best: 220 },
  ])
  const high = await read(b, { seed: 2, ticks: 2581, moves: defeat.moves })
  assert.deepEqual(high.player, { position: 1, name: 'Iara', best: 320 })
  assert.equal((await read(b, defeat)).player.best, 320)
  await game.restart()
  assert.deepEqual((await read(b)).scores, high.scores)
  assert.deepEqual((await read(a)).player, { position: 2, name: 'Leo', best: 220 })
})

test('mesmo fora do top 50 o jogador vê a posição e o próprio melhor resultado', async t => {
  const game = await app(t)
  for (let n = 1; n <= 51; n++) {
    const headers = await login(game, n, 'Piloto ' + n)
    const result = await game.api('scores', defeat, headers)
    assert.equal(result.status, 200)
    const { scores, player } = await result.json()
    assert.equal(scores.length, Math.min(50, n))
    assert.deepEqual(player, { position: n, name: 'Piloto ' + n, best: 220 })
    if (n > 50) assert.equal(scores.at(-1).name, 'Piloto 50')
  }
})
