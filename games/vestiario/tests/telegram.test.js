import assert from 'node:assert/strict'
import test from 'node:test'
import { telegramName } from '../telegram.js'
import { MAX_NAME, playerName } from '../public/js/score-rules.js'
import { fixture, mount, person, scores, session } from './fixture.js'

const result = { run: 'a'.repeat(32), goals: 4, conceded: 2, difficulty: 'dificil' }

test('só o comando do Vestiário envia o cartão do jogo', async t => {
  const { calls, update } = await fixture(t)
  const message = text => ({ message: { chat: { id: 22, type: 'private' }, text } })
  await update(message('/vestiario'))
  await update(message('/vestiario@FliperamaTestBot'))
  await update(message('/vestiario@outro_bot'))
  await update(message('/hugatto'))
  assert.deepEqual(calls.map(call => [call.method, call.params.game_short_name]),
    [['sendGame', 'vestiario'], ['sendGame', 'vestiario']])
  assert.deepEqual(calls[0].params.reply_markup, { inline_keyboard: [[{ text: 'Jogar', callback_game: {} }]] })
})

test('sem credenciais, a página abre e nenhuma partida é aceita', async t => {
  const { request } = await fixture(t, {})
  assert.equal((await request(session, { code: 'x' })).status, 404)
  assert.equal((await request(scores, result)).status, 404)
  const [web, telegram] = await Promise.all([request(mount + '/'), request(mount + '/telegram')])
  assert.equal(telegram.headers.get('cache-control'), 'no-store')
  assert.equal(await telegram.text(), await web.text())
})

test('sem sessão do Telegram, ninguém lê nem grava o ranking', async t => {
  const { request, login } = await fixture(t)
  for (const headers of [{}, { Cookie: '__Secure-vestiario=' + 'x'.repeat(43) }]) {
    for (const body of [undefined, result]) {
      assert.equal((await request(scores, body, headers)).status, 401)
      assert.equal((await request(mount + '/api/scores', body && { ...body, name: 'Web' }, headers)).status, 404)
    }
  }
  assert.deepEqual(await (await request(scores, undefined, await login())).json(), { scores: [] })
})

test('o código abre uma única sessão, e a sessão expira', async t => {
  const { launch, request, advance } = await fixture(t)
  const url = await launch()
  assert.equal(url.origin + url.pathname, 'https://jogar.example.org/games/vestiario/telegram')
  assert.match(url.hash, /^#code=[\w-]{43}$/)
  const code = url.hash.slice(6)
  assert.equal((await request(session, { code }, { Origin: 'https://outro.example' })).status, 403)
  const opened = await request(session, { code })
  assert.deepEqual(await opened.json(), { name: "João D'Ávila" })
  assert.equal((await request(session, { code })).status, 401)
  const header = opened.headers.get('set-cookie').split('; ')
  for (const part of ['Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/games/vestiario/api/telegram', 'Max-Age=43200']) {
    assert.ok(header.includes(part), part)
  }
  const Cookie = header[0]
  assert.match(Cookie, /^__Secure-vestiario=/)
  assert.equal((await request(session, undefined, { Cookie })).status, 200)
  const expired = (await launch()).hash.slice(6)
  advance(90_000)
  assert.equal((await request(session, { code: expired })).status, 401)
  advance(12 * 60 * 60 * 1000)
  assert.equal((await request(scores, result, { Cookie })).status, 401)
})

test('a partida entra no ranking com o nome da sessão, sem duplicar', async t => {
  const { login, request } = await fixture(t)
  const auth = await login()
  assert.deepEqual(await (await request(scores, undefined, auth)).json(), { scores: [] })
  assert.equal((await request(scores, { ...result, goals: -1 }, auth)).status, 400)
  const first = await request(scores, { ...result, name: 'Forjado' }, auth)
  assert.equal(first.status, 201)
  const again = await request(scores, result, auth)
  assert.equal(again.status, 200)
  assert.deepEqual(await again.json(), await first.json())
  assert.deepEqual(await (await request(scores, undefined, auth)).json(), {
    player: { best: 4, position: 1 },
    scores: [{ name: "João D'Ávila", best: 4, wins: { facil: 0, medio: 0, dificil: 1 } }],
  })
})

test('o ID da conta separa homônimos, acompanha a troca de nome e não aparece na API', async t => {
  const { login, request } = await fixture(t)
  let run = 0
  async function play(from, goals) {
    const auth = await login(from)
    await request(scores, { ...result, goals, run: (++run).toString(16).padStart(32, '0') }, auth)
    return (await request(scores, undefined, auth)).json()
  }
  await play({ id: 11, first_name: 'Ana' }, 5)
  await play({ id: 22, first_name: 'Ana' }, 3)
  const data = await play({ id: 11, first_name: 'Ana Clara' }, 4)
  assert.deepEqual(data.player, { best: 5, position: 1 })
  assert.deepEqual(data.scores.map(row => [row.name, row.best, row.wins.dificil]),
    [['Ana Clara', 5, 2], ['Ana', 3, 1]])
  assert.deepEqual(Object.keys(data.scores[0]), ['name', 'best', 'wins'])
})

test('o nome do Telegram vira um nome aceito pelo ranking', () => {
  for (const [user, expected] of [
    [person, "João D'Ávila"],
    [{ first_name: '😸', username: '@gatinho_123' }, 'gatinho_123'],
    [{ first_name: '💕', username: '!!!' }, 'Jogador Telegram'],
    [{ first_name: 'a'.repeat(19) + '𐐀' }, 'a'.repeat(19)],
  ]) {
    const name = telegramName(user)
    assert.ok(name.length <= MAX_NAME)
    assert.equal(playerName(name), expected)
    assert.equal(name, expected)
  }
})
