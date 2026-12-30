import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createFliperamaServer } from '../../../server/server.js'
import { games } from '../../../server/games.js'
import { telegramConfig } from '../../../server/telegram.js'
import { telegramName } from '../telegram.js'
import { MAX_NAME, playerName } from '../public/js/score-rules.js'

const config = {
  TELEGRAM_BOT_TOKEN: '98765:fake-token',
  TELEGRAM_WEBHOOK_SECRET: 'secret_for_local_tests',
  TELEGRAM_GAME_SHORT_NAME: 'voo_teste',
  TELEGRAM_BOT_USERNAME: '@HugattoTestBot',
  TELEGRAM_ORIGIN: 'https://jogar.example.org/',
}
const webhook = '/api/telegram/webhook'
const session = '/api/telegram/session'
const scores = '/api/telegram/scores'
const secret = { 'X-Telegram-Bot-Api-Secret-Token': config.TELEGRAM_WEBHOOK_SECRET }
const person = { id: 7130000001234, first_name: '🛩️  Joa\u0303o', last_name: "D'Ávila" }
const callback = (user = person) => ({
  id: 'query-1', game_short_name: config.TELEGRAM_GAME_SHORT_NAME, from: user,
  message: { from: { id: 123, first_name: 'Outro' }, chat: { id: -10, type: 'group' } },
})
const message = (text, type = 'private') => ({ chat: { id: type === 'private' ? 22 : -93, type }, text })

async function fixture(t, env = config, registry = games) {
  const directory = await mkdtemp(join(tmpdir(), 'hugatto-telegram-'))
  const calls = []
  let time = Date.now()
  let server, base, updateId = 100
  const send = async (url, options) => {
    const method = url.split('/').pop()
    assert.equal(url, `https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/${method}`)
    assert.equal(options.method, 'POST')
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
    const params = JSON.parse(options.body)
    calls.push({ method, params })
    if (client.failure) return client.failure()
    return Response.json({ ok: true, result: true })
  }
  async function stop() {
    if (server?.listening) await new Promise(resolve => server.close(resolve))
  }
  t.after(async () => {
    await stop()
    await rm(directory, { recursive: true, force: true, maxRetries: 3 })
  })
  async function start() {
    await stop()
    server = createFliperamaServer({ ...env, HUGATTO_DATA_DIR: directory }, { send, now: () => time, registry })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = `http://127.0.0.1:${server.address().port}`
  }
  const request = (path, body, headers = {}) => fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
  const update = data => request(webhook, { update_id: ++updateId, ...data }, secret)
  async function launch(user) {
    const response = await update({ callback_query: callback(user) })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { ok: true })
    const { method, params } = calls.at(-1)
    assert.equal(method, 'answerCallbackQuery')
    assert.deepEqual(params, { callback_query_id: 'query-1', cache_time: 0, url: params.url })
    assert.match(params.url, /^https:\/\/jogar\.example\.org\/games\/hugatto\/telegram#code=[\w-]{43}$/)
    return params.url.split('#code=')[1]
  }
  const client = { start, calls, directory, request, update, launch, advance(ms) { time += ms } }
  await start()
  return client
}

test('configuração opcional, origem HTTPS fixa e isolamento do jogo web', async t => {
  assert.equal(telegramConfig({}), null)
  for (const origin of ['http://example.org', 'https://example.org/path', 'https://user@example.org', 'https://example.org/?x=1']) {
    assert.throws(() => telegramConfig({ ...config, TELEGRAM_ORIGIN: origin }))
  }
  assert.throws(() => telegramConfig({ ...config, TELEGRAM_WEBHOOK_SECRET: 'invalid!' }))
  const { request } = await fixture(t, {})
  assert.equal((await request(webhook, { update_id: 1 }, secret)).status, 404)
  assert.equal((await request('/api/scores', { name: 'Web', score: 0 })).status, 404)
  const web = await request('/')
  const tg = await request('/telegram')
  assert.equal(tg.status, 200)
  assert.equal(tg.headers.get('cache-control'), 'no-store')
  assert.equal(tg.headers.get('referrer-policy'), 'no-referrer')
  assert.equal(tg.headers.get('content-security-policy'), web.headers.get('content-security-policy'))
  assert.match(tg.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.equal(await tg.text(), await web.text())
})

test('o webhook exige POST, segredo exato e JSON limitado antes de chamar a Bot API', async t => {
  const { request, calls } = await fixture(t)
  const update = { update_id: 5, message: message('/hugatto') }
  assert.equal((await request(webhook)).status, 405)
  assert.equal((await request(webhook, update)).status, 403)
  assert.equal((await request(webhook, update, { 'X-Telegram-Bot-Api-Secret-Token': 'secret_for_local_testz' })).status, 403)
  assert.equal((await request(webhook, update, { ...secret, 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await request(webhook, '{', secret)).status, 400)
  assert.equal((await request(webhook, { message: update.message }, secret)).status, 400)
  assert.equal((await request(webhook, { ...update, text: 'á'.repeat(35_000) }, secret)).status, 413)
  assert.deepEqual(calls, [])
})

test('sendGame em privado, grupo e tópico, com deduplicação concorrente e após reinício', async t => {
  const { calls, update, start } = await fixture(t)
  const msg = { update_id: 42, message: message('/hugatto') }
  const results = await Promise.all([update(msg), update(msg), update(msg)])
  assert.ok(results.every(response => response.status === 200))
  await start()
  await update(msg)
  await update({ message: message('/hugatto@HugattoTestBot', 'group') })
  await update({ message: { ...message('/HUGATTO@hugattotestbot', 'supergroup'), is_topic_message: true, message_thread_id: 9 } })
  for (const command of ['/start', '/start campanha', '/jogar', '/hugatto2', 'oi /hugatto', '/outro']) {
    await update({ message: message(command) })
  }
  for (const command of ['/start@HugattoTestBot', '/jogar@HugattoTestBot', '/hugatto@outro_bot']) {
    await update({ message: message(command, 'group') })
  }
  await update({ message: message('/hugatto', 'channel') })
  await update({ message: { ...message('/hugatto'), from: { is_bot: true } } })
  const params = {
    chat_id: 22, game_short_name: config.TELEGRAM_GAME_SHORT_NAME,
    reply_markup: { inline_keyboard: [[{ text: 'Jogar', callback_game: {} }]] },
  }
  assert.deepEqual(calls, [
    { method: 'sendGame', params },
    { method: 'sendGame', params: { ...params, chat_id: -93 } },
    { method: 'sendGame', params: { ...params, chat_id: -93, message_thread_id: 9 } },
  ])
})

test('erros de lançamento respondem no próprio callback e nunca devolvem a URL ao webhook', async t => {
  const client = await fixture(t)
  const { update, calls } = client
  for (const query of [{ ...callback(), game_short_name: 'outro' }, callback({ first_name: 'Nome' })]) {
    assert.equal((await update({ callback_query: query })).status, 200)
    const { method, params } = calls.at(-1)
    assert.equal(method, 'answerCallbackQuery')
    assert.match(params.text, query.game_short_name === callback().game_short_name ? /\/hugatto/ : /Fliperama/)
    assert.deepEqual(params, { callback_query_id: query.id, cache_time: 0, show_alert: true, text: params.text })
  }
  client.failure = () => {
    client.failure = null
    return Response.json({ ok: false, description: 'Falha ao abrir' })
  }
  const data = { callback_query: callback(), update_id: 66 }
  assert.deepEqual(await (await update(data)).json(), { ok: true })
  assert.ok(calls.at(-2).params.url)
  assert.equal(calls.at(-1).params.show_alert, true)
  assert.equal(calls.at(-1).params.url, undefined)
  await update(data)
  assert.equal(calls.length, 4)
})

test('um código opaco só pode ser trocado uma vez, expira e nunca é uma sessão', async t => {
  const { launch, request, advance, start, directory } = await fixture(t)
  const code = await launch()
  const next = await launch()
  assert.notEqual(code, next)
  await start()
  const exchanges = await Promise.all([request(session, { code }), request(session, { code })])
  assert.deepEqual(exchanges.map(r => r.status).sort(), [200, 401])
  const result = exchanges.find(r => r.ok)
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await result.json(), { name: "João D'Ávila" })
  const header = result.headers.get('set-cookie')
  for (const attr of ['Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/', 'Max-Age=43200']) {
    assert.ok(header.split('; ').includes(attr), attr)
  }
  assert.doesNotMatch(header, /Domain=/i)
  const Cookie = header.split(';')[0]
  const [key, cookie] = Cookie.split('=')
  assert.equal((await request(session, undefined, { Cookie: key + '=' + code })).status, 401)
  assert.equal((await request(session, { code: cookie })).status, 401)
  assert.equal((await request(session, { code: next }, { Origin: 'https://outro.example' })).status, 403)
  const database = await readFile(join(directory, 'telegram.sqlite'))
  for (const value of [code, next, cookie, config.TELEGRAM_BOT_TOKEN, config.TELEGRAM_WEBHOOK_SECRET]) {
    assert.equal(database.includes(value), false)
  }
  advance(90_000)
  assert.equal((await request(session, { code: next })).status, 401)
  assert.equal((await request(session, { code }, { Cookie })).status, 401)
  await start()
  assert.deepEqual(await (await request(session, undefined, { Cookie })).json(), { name: "João D'Ávila" })
  advance(12 * 60 * 60 * 1000)
  assert.equal((await request(session, undefined, { Cookie })).status, 401)
  assert.equal((await request(scores, { score: 4, run: 'a'.repeat(32) }, { Cookie })).status, 401)
})

test('o jogador do callback sem username entra no mesmo ranking web, com desempate e run idempotente', async t => {
  const { request, launch, directory } = await fixture(t)
  const browser = { name: 'Web', score: 18, skin: 'mago' }
  assert.equal((await request('/api/scores', browser)).status, 401)
  const web = await request(session, { code: await launch({ id: 2, first_name: 'Web' }) })
  const other = { Cookie: web.headers.get('set-cookie').split(';')[0] }
  assert.equal((await request('/api/scores', { ...browser, run: 'f'.repeat(32) }, other)).status, 201)
  const entry = { run: 'a'.repeat(32), score: 18, skin: 'taxi' }
  assert.equal((await request(scores, entry)).status, 401)
  const result = await request(session, { code: await launch() })
  const auth = { Cookie: result.headers.get('set-cookie').split(';')[0] }
  assert.equal((await request(scores, undefined, auth)).status, 405)
  for (const invalid of [{ score: 0 }, { ...entry, run: 'X' }, { ...entry, score: -1 }, { ...entry, score: 0.1 }]) {
    assert.equal((await request(scores, invalid, auth)).status, 400)
  }
  assert.equal((await request(scores, entry, { ...auth, 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await request(scores, { ...entry, skin: 'desconhecido' }, auth)).status, 400)
  const first = await request(scores, { ...entry, name: 'Forjado', user_id: 42 }, auth)
  assert.equal(first.status, 201)
  const retry = await request(scores, entry, auth)
  assert.equal(retry.status, 200)
  assert.deepEqual(await retry.json(), await first.json())
  assert.equal((await request(scores, { ...entry, score: 22 }, auth)).status, 409)
  assert.equal((await request(scores, { ...entry, skin: 'hugo' }, auth)).status, 409)
  assert.equal((await request('/api/scores', { ...browser, run: entry.run }, other)).status, 409)
  assert.equal((await request(scores, { ...entry, run: 'b'.repeat(32), score: 22, skin: 'mit' }, auth)).status, 201)
  for (let i = 0; i < 10; i++) await request('/api/scores', { run: String(i).padStart(32, '0'), score: i }, other)
  const data = await (await request('/api/scores')).json()
  assert.equal(data.scores.length, 10)
  assert.deepEqual(data.scores.slice(0, 3), [
    { id: 3, name: "João D'Ávila", score: 22, skin: 'mit' },
    { id: 1, ...browser },
    { id: 2, name: "João D'Ávila", score: 18, skin: 'taxi' },
  ])
  assert.equal((await readFile(join(directory, 'scores.sqlite'))).includes('tickets'), false)
})

test('nome do Telegram usa NFC, espaços, alfabetos diversos e fallback sem partir grafemas', () => {
  for (const [user, expected] of [
    [person, "João D'Ávila"],
    [{ first_name: 'Eva ❤️ Maia', username: 'apelido' }, 'Eva Maia'],
    [{ first_name: '  李  ', last_name: '\t小龍  ', username: 'no' }, '李 小龍'],
    [{ first_name: 'Αλίκη\u202e   Иванова' }, 'Αλίκη Иванова'],
    [{ first_name: 'نور', last_name: '✨سعيد' }, 'نور سعيد'],
    [{ first_name: '😸', username: '@gatinho_123' }, 'gatinho_123'],
    [{ first_name: '💕', username: '!!!' }, 'Jogador Telegram'],
    [{ first_name: '𐐀'.repeat(12) }, '𐐀'.repeat(10)],
    [{ first_name: 'a'.repeat(19) + '𐐀' }, 'a'.repeat(19)],
    [{ first_name: 'a'.repeat(19) + 'कु' }, 'a'.repeat(19)],
  ]) {
    const name = telegramName(user)
    assert.ok(name.length <= MAX_NAME)
    assert.equal(playerName(name), expected)
    assert.equal(name, expected)
  }
})

test('um webhook distingue comandos de jogos e Mini Apps, e callbacks usam o nome curto', async t => {
  const secondGame = {
    id: 'corrida',
    create: () => ({ telegram: {
      command: 'corrida',
      gameShortName: 'corrida_teste',
      launch: from => `https://outro.example.org/games/corrida/#player=${from.id}`,
    } }),
  }
  const miniApp = {
    id: 'catalogo',
    create: () => ({ telegram: {
      command: 'catalogo',
      title: 'Catálogo',
      miniAppUrl: 'https://t.me/HugattoTestBot/catalogo',
    } }),
  }
  const { calls, update, launch, request } = await fixture(t, config, [...games, secondGame, miniApp])
  await update({ message: message('/hugatto') })
  await update({ message: message('/corrida@HugattoTestBot', 'group') })
  await update({ message: message('/catalogo', 'group') })
  await update({ callback_query: { ...callback(), game_short_name: 'corrida_teste' } })
  assert.deepEqual(calls.map(call => call.method), ['sendGame', 'sendGame', 'sendMessage', 'answerCallbackQuery'])
  assert.equal(calls[0].params.game_short_name, 'voo_teste')
  assert.equal(calls[1].params.game_short_name, 'corrida_teste')
  assert.deepEqual(calls[2].params, {
    chat_id: -93,
    text: 'Catálogo',
    reply_markup: { inline_keyboard: [[{ text: 'Abrir', url: 'https://t.me/HugattoTestBot/catalogo' }]] },
  })
  assert.equal(calls[3].params.url, 'https://outro.example.org/games/corrida/#player=' + person.id)
  const mountedSession = '/games/hugatto' + session
  const result = await request(mountedSession, { code: await launch() })
  assert.equal(result.status, 200)
  assert.match(result.headers.get('set-cookie'), /Path=\/games\/hugatto\/;/)
  const Cookie = result.headers.get('set-cookie').split(';')[0]
  assert.equal((await request('/games/hugatto' + scores, { score: 1, run: 'c'.repeat(32) }, { Cookie })).status, 201)
  const legacy = await (await request('/api/scores')).json()
  assert.deepEqual(await (await request('/games/hugatto/api/scores')).json(), legacy)
  assert.equal(legacy.scores[0].name, "João D'Ávila")
})
