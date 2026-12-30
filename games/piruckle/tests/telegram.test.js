import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import sqlite from 'node-sqlite3-wasm'
import { fixture, message, mount, origin } from './fixture.js'

async function setup(t, overrides) {
  const f = await fixture(overrides)
  t.after(() => f.close())
  return f
}

test('comando privado, grupo, tópico, botão Jogar e callback somente para quem tocou', async t => {
  const f = await setup(t)
  const direct = { chat: { id: 8, type: 'private' }, text: '/piruckle' }
  const group = { ...message('/piruckle@fliperamagamesbot'), is_topic_message: true, message_thread_id: 7 }
  await f.update({ message: direct })
  await Promise.all([1, 2, 3].map(() => f.update({ update_id: 90, message: group })))
  await f.update({ message: message('/piruckle@outro_bot') })
  assert.equal(f.forwarded.length, 0)
  const item = { method: 'sendGame', chat_id: 8, game_short_name: 'piruckle',
    reply_markup: { inline_keyboard: [[{ text: 'Jogar', callback_game: {} }]] } }
  assert.deepEqual(f.calls, [item, { ...item, chat_id: group.chat.id, message_thread_id: 7 }])
  const url = await f.launch()
  assert.match(url, /^https:\/\/piruckle\.test\/games\/piruckle\/telegram#code=[\w-]{43}$/)
  assert.equal(f.calls.at(-1).method, 'answerCallbackQuery')
  assert.equal(f.calls.at(-1).cache_time, 0)
  assert.equal((await f.request(mount + '/telegram', undefined, {}, f.shared)).status, 404)
  const entry = await f.request(mount + '/telegram')
  assert.equal(entry.headers.get('cache-control'), 'no-store')
  assert.equal(entry.headers.get('referrer-policy'), 'no-referrer')
  assert.doesNotMatch(await entry.text(), /JoãO|7123456789012/)
})

test('nenhum visitante, código curto de uso único, identidade do cookie e isolamento entre jogos', async t => {
  const f = await setup(t)
  for (const path of ['/', mount, mount + '/', mount + '/index.html', mount + '/telegram']) {
    assert.match(await (await f.request(path)).text(), /Abra este jogo pelo Telegram/)
  }
  for (const path of ['/telegram', mount + '/database.js',
    mount + '/public/index.html', '/data/piruckle.sqlite', '/api/telegram/webhook']) {
    assert.equal((await f.request(path)).status, 404, path)
  }
  for (const path of ['launch', 'messages', 'stats']) {
    assert.equal((await f.request('/internal/' + path, {})).status, 403)
  }
  const code = (await f.launch()).split('#code=')[1]
  assert.equal((await f.api('telegram/session', { code }, { Origin: 'https://outro.test' })).status, 403)
  assert.equal((await f.request('/games/hugatto/api/telegram/session', { code }, {}, f.shared)).status, 401)
  const sessions = await Promise.all([1, 2].map(() => f.api('telegram/session', { code }, { Origin: origin })))
  assert.deepEqual(sessions.map(s => s.status).sort(), [200, 401])
  const response = sessions.find(s => s.ok)
  assert.deepEqual(await response.json(), { name: 'JoãO Silva' })
  const header = response.headers.get('set-cookie')
  for (const attr of ['HttpOnly', 'Secure', 'Path=/games/piruckle/', 'SameSite=Strict', 'Max-Age=43200']) {
    assert.ok(header.split('; ').includes(attr))
  }
  const auth = { Cookie: header.split(';')[0] }
  const [key, cookie] = auth.Cookie.split('=')
  assert.equal((await f.api('telegram/session', { code: cookie })).status, 401)
  assert.equal((await f.api('game', undefined, auth)).status, 200)
  assert.equal((await f.api('guesses', {}, { ...auth, 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  const raw = await readFile(join(f.directory, 'telegram.sqlite'))
  assert.ok(!raw.includes(cookie) && !raw.includes(code))
  const expired = (await f.launch()).split('#code=')[1]
  f.advance(90_000)
  assert.equal((await f.api('telegram/session', { code: expired })).status, 401)
  f.advance(12 * 60 * 60 * 1000)
  for (const headers of [{}, { Cookie: key + '=' + code }, auth]) {
    for (const path of ['game', 'guesses', 'ranking']) {
      assert.equal((await f.api(path, path === 'guesses' ? {} : undefined, headers)).status, 401, path)
    }
  }
})

test('coleta silenciosa filtra na entrada e no serviço, inclui legenda e deduplica sem reativar', async t => {
  const f = await setup(t)
  const base = message('Frííítux')
  const stats = async () => (await f.request('/internal/stats', undefined, f.auth)).json()
  for (const patch of [
    { from: { id: 321 } }, { from: { id: 100, is_bot: true } }, { chat: { ...base.chat, id: -111 } },
    { chat: { ...base.chat, type: 'private' } }, { chat: { ...base.chat, type: 'channel' } },
    { text: '' }, { text: undefined }, { message_id: 0 },
  ]) await f.update({ message: { ...base, ...patch } })
  await f.update({ edited_message: base })
  assert.equal(f.forwarded.length, 0)
  const row = { user_id: 100, chat_id: base.chat.id, chat_type: 'private', date: base.date, message_id: 1, text: base.text }
  await f.request('/internal/messages', { messages: [row, { ...row, chat_type: 'group', user_id: 321 }] }, f.auth)
  assert.deepEqual(await stats(), { messages: 0, words: 0, links: 0 })

  await Promise.all([f.update({ message: base }), f.update({ message: base })])
  await f.update({ message: message('Hello Coração muuuito', 22) })
  assert.deepEqual(await stats(), { messages: 1, words: 1, links: 1 })
  assert.deepEqual(f.calls, [])
  const auth = await f.login()
  const state = await (await f.api('game', undefined, auth)).json()
  assert.equal(state.length, 6)
  await f.update({ message: { ...message(undefined, 23), caption: 'FRITUX fritux FRITUX', photo: [{}] } })
  await f.restart()
  await f.update({ message: base })
  assert.deepEqual(await stats(), { messages: 2, words: 1, links: 3 })
  assert.deepEqual(await (await f.api('game', undefined, auth)).json(), state)
  f.advance(31_000)
  assert.equal((await (await f.api('game', undefined, auth)).json()).unavailable, true)
})

test('concorrência, retomada por ID, placar por ordem de gravação e troca de dia', async t => {
  const f = await setup(t)
  await f.update({ message: message('Pírúckle!') })
  const users = await Promise.all(Array.from({ length: 12 }, (_, i) =>
    f.login({ id: 10000 + i, first_name: 'Jogador ' + i })))
  const open = async auth => (await f.api('game', undefined, auth)).json()
  const games = await Promise.all(users.map(open))
  const { day } = games[0]
  assert.ok(games.every(g => g.day === day && g.length === 8 && g.limit === 7))
  assert.doesNotMatch(JSON.stringify(games), /piruckle|Pírúckle|user_id|original|word/)
  const auth = users[0]
  const attempt = { day, guess: 'xxxxxxxx', attempt: 1 }
  const guess = (headers, body) => f.api('guesses', body, headers)
  assert.equal((await guess(auth, { ...attempt, guess: 'invalido!' })).status, 400)
  await Promise.all([guess(auth, attempt), guess(auth, attempt)])
  assert.equal((await open(auth)).guesses.length, 1)
  assert.deepEqual((await open(users[1])).guesses, [])
  const newSession = await f.login({ id: 10000, first_name: 'Nova 🍊 Pessoa' })
  assert.equal((await open(newSession)).guesses.length, 1)
  const win = { day, guess: 'piRUckLE', attempt: 2, score: 200, user_id: 10003, name: 'Forjado' }
  const replies = await Promise.all([1, 2, 3].map(async () => (await guess(newSession, win)).json()))
  assert.ok(replies.every(r => r.result.score === 6 && r.result.text === 'Pírúckle!' &&
    r.result.original === 'Pírúckle' && r.result.date === message().date))
  const ranking = async () => (await (await f.api('ranking', undefined, auth)).json()).scores
  assert.deepEqual(await ranking(), [{ name: 'Nova Pessoa', score: 6, mine: 1 }])
  for (const user of users.slice(1).reverse()) {
    assert.equal((await guess(user, { ...win, attempt: 1 })).status, 200)
  }
  const scores = await ranking()
  assert.equal(scores.length, 10)
  assert.deepEqual(scores.map(row => row.name), Array.from({ length: 10 }, (_, i) => 'Jogador ' + (11 - i)))
  assert.ok(scores.every(row => row.score === 7 && !('user_id' in row)))
  await f.restart()
  assert.deepEqual((await open(auth)).result, replies[0].result)
  assert.deepEqual(await ranking(), scores)
  await f.update({ message: message('Zumpa', 200) })
  f.advance(31_000)
  assert.equal((await guess(auth, win)).status, 409)
  assert.deepEqual(await ranking(), [])
  const tomorrow = await open(auth)
  assert.equal(tomorrow.length, 5)
  assert.deepEqual(tomorrow.guesses, [])
})

test('erros de banco e transporte não expõem texto ou impedem o Hugatto', async t => {
  const logs = []
  t.mock.method(console, 'error', (...args) => logs.push(args.join(' ')))
  const f = await setup(t)
  const path = join(f.directory, 'piruckle.sqlite')
  const db = new sqlite.Database(path)
  db.exec(`CREATE TRIGGER broken BEFORE INSERT ON messages BEGIN SELECT RAISE(FAIL, 'dado sigiloso'); END`)
  db.close()
  const data = message('/hugatto@fliperamagamesbot sigiloso')
  assert.equal((await f.update({ message: data })).status, 200)
  assert.equal(f.calls.at(-1).game_short_name, 'hugatto')
  await f.stopGame()
  assert.equal((await f.update({ message: { ...data, message_id: 25 } })).status, 200)
  assert.equal(f.calls.at(-1).game_short_name, 'hugatto')
  assert.equal(await f.launch(), undefined)
  assert.equal(f.calls.at(-1).show_alert, true)
  assert.ok(logs.filter(l => l.includes('coleta do Piruckle')).length >= 2)
  assert.doesNotMatch(logs.join(' '), /sigiloso|hugatto@|test-piruckle|fake/)
  assert.equal((await f.request('/api/scores', undefined, {}, f.shared)).status, 200)
})

test('o webhook distingue os três jogos e mantém o encaminhamento se o Piruckle cair', async t => {
  const f = await setup(t, { withVestiario: true })
  async function play(name) {
    await f.update({ message: message('/' + name + '@fliperamagamesbot') })
    await f.update({ callback_query: { id: 'query-' + name, game_short_name: name,
      from: { id: 123, first_name: 'Ana' } } })
    const [card, reply] = f.calls.slice(-2)
    assert.equal(card.game_short_name, name)
    assert.equal(reply.callback_query_id, 'query-' + name)
    assert.equal(new URL(reply.url).host, name + '.test')
  }
  await play('piruckle')
  await f.stopGame()
  await play('vestiario')
  await play('hugatto')
  assert.equal(f.calls.length, 6)
  assert.deepEqual(f.forwarded, [])
})

test('um nome curto em conflito desativa apenas a entrada do Piruckle', async t => {
  t.mock.method(console, 'error', () => {})
  for (const name of ['hugatto', 'vestiario']) {
    const f = await setup(t, { withVestiario: true, PIRUCKLE_TELEGRAM_GAME_SHORT_NAME: name })
    for (const command of ['piruckle', 'hugatto', 'vestiario']) await f.update({ message: message('/' + command) })
    assert.deepEqual(f.calls.map(call => call.game_short_name), ['hugatto', 'vestiario'])
  }
})
