import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createFliperamaServer } from '../../../server/server.js'
import { DIVE, LEFT, RIGHT } from '../public/js/flight.js'

const origin = 'https://tabelinha.fliperama.fun'
const webhook = '/api/telegram/webhook'
const session = '/api/telegram/session'
const scores = '/api/telegram/scores'
const secret = 'secret_for_local_tests'
const user = { id: 7000000000001, first_name: 'Joa\u0303o', last_name: "D'Ávila" }
const missed = { speed: .5, angle: .5, controls: [] }
const caught = { ...missed, controls: [[600, RIGHT], [910, 0], [1215, LEFT | DIVE]] }
const game = (...attempts) => ({ launcher: 'bobeto', attempts })

async function fixture(t, environment = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'tabelinha-'))
  let server, port, time = Date.now(), counter = 0
  const calls = []
  async function stop() {
    if (server?.listening) await new Promise(resolve => server.close(resolve))
  }
  async function start() {
    await stop()
    server = createFliperamaServer({
      TELEGRAM_BOT_TOKEN: '98765:fake', TELEGRAM_BOT_USERNAME: 'fliperamagamesbot',
      TELEGRAM_WEBHOOK_SECRET: secret, TELEGRAM_ORIGIN: 'https://bot.fliperama.fun',
      HUGATTO_ORIGIN: 'https://hugatto.fliperama.fun',
      FLIPERAMA_DATA_DIR: dir,
      ...environment,
    }, {
      now: () => time,
      send: async (url, opts) => {
        calls.push({ method: url.split('/').pop(), ...JSON.parse(opts.body) })
        return Response.json({ ok: true, result: true })
      },
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    port = server.address().port
  }
  t.after(async () => {
    await stop()
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  })
  await start()

  function request(path, body, headers = {}) {
    return new Promise((resolve, reject) => {
      const req = httpRequest({
        hostname: '127.0.0.1', port, path, method: body === undefined ? 'GET' : 'POST',
        headers: { Host: 'tabelinha.fliperama.fun', Origin: origin, 'Content-Type': 'application/json', ...headers },
      }, async res => {
        const chunks = []
        for await (const chunk of res) chunks.push(chunk)
        const text = Buffer.concat(chunks).toString()
        const data = res.headers['content-type']?.startsWith('application/json') ? JSON.parse(text) : null
        resolve({ status: res.statusCode, headers: res.headers, data, text })
      })
      req.on('error', reject)
      req.end(body === undefined ? undefined : JSON.stringify(body))
    })
  }
  const update = data => request(webhook, { update_id: ++counter, ...data },
    { Host: 'bot.fliperama.fun', 'X-Telegram-Bot-Api-Secret-Token': secret })
  async function launch(from = user) {
    await update({ callback_query: { id: 'query', game_short_name: 'tabelinha', from } })
    const answer = calls.at(-1)
    assert.equal(answer.method, 'answerCallbackQuery')
    assert.match(answer.url, /^https:\/\/tabelinha\.fliperama\.fun\/#code=[\w-]{43}$/)
    assert.ok(!answer.url.includes(String(from.id)))
    return answer.url.split('#code=')[1]
  }
  async function login(from) {
    const code = await launch(from)
    const result = await request(session, { code })
    assert.equal(result.status, 200)
    const cookie = result.headers['set-cookie'][0]
    assert.match(cookie, /^__Secure-tabelinha=[\w-]{43}; Path=\/api\/telegram; Max-Age=43200; HttpOnly; Secure; SameSite=Strict$/)
    return { Cookie: cookie.split(';')[0] }
  }
  return { request, update, launch, login, calls, start, advance: ms => { time += ms } }
}

test('domínio próprio, pasta local e JSON de falas sem publicar os pacotes privados', async t => {
  const { request } = await fixture(t)
  const home = await request('/')
  assert.equal(home.status, 200)
  assert.match(home.text, /Tabelinha no Telegram com Bobeto e Rotário/)
  assert.match(home.text, /fliperamagamesbot\?game=tabelinha/)
  const shared = { Host: 'localhost:4173' }
  assert.equal((await request('/games/frisbee/', undefined, shared)).text, home.text)
  assert.match((await request('/', undefined, shared)).text, /Hugatto/)
  assert.equal((await request('/games/hugatto/', undefined, shared)).status, 200)
  const messages = await request('/mensagens.json')
  assert.equal(messages.headers['cache-control'], 'no-store')
  assert.ok(messages.data.length >= 4)
  assert.deepEqual(messages.data.slice(0, 4), [
    { mensagem: 'fzd?', resposta: 'sentado ponte e vc' },
    { mensagem: 'e a foto do almoço?', resposta: { tipo: 'emoji_comida_aleatorio' } },
    { mensagem: 'ql a boa', resposta: 'ytb' },
    { mensagem: 'botou na chapa?', resposta: 'nada mein, so paguei o uber' },
  ])
  for (const path of ['/index.js', '/tabelinha-originais.zip', '/prompt.md', '/../mensagens.json', '/scores.sqlite']) {
    assert.equal((await request(path)).status, 404)
  }
  for (const name of ['louie-louie', 'flying-disk', 'voo', 'pegada', 'queda', 'aterrissagem', 'acerto', 'erro']) {
    const clip = await request('/assets/audio/' + name + '.mp3', undefined, { Range: 'bytes=0-31' })
    assert.equal(clip.status, 206)
    assert.match(clip.headers['content-type'], /^audio\/mpeg/)
  }
  assert.equal((await request('/assets/audio/menu.mp3')).status, 404)
})

test('mantém a raiz antiga e separa os dois hosts ao trocar um código', async t => {
  const { request, launch } = await fixture(t)
  const old = { Host: 'tabelinha.dibre.fun', Origin: 'https://tabelinha.dibre.fun' }
  assert.match((await request('/', undefined, old)).text, /<title>Tabelinha/)
  const code = await launch()
  assert.equal((await request(session, { code }, { Origin: old.Origin })).status, 403)
  assert.equal((await request(session, { code }, { Host: old.Host })).status, 403)
  assert.equal((await request(session, { code }, old)).status, 200)
})

test('a origem configurada define a raiz e a abertura, sem confiar nos aliases em outro ambiente', async t => {
  const { request, update, calls } = await fixture(t, { TABELINHA_ORIGIN: 'https://jogar.example.org/' })
  await update({ callback_query: { id: 'query', game_short_name: 'tabelinha', from: user } })
  assert.ok(calls.at(-1).url.startsWith('https://jogar.example.org/#code='))
  assert.match((await request('/', undefined, { Host: 'jogar.example.org' })).text, /<title>Tabelinha/)
  assert.doesNotMatch((await request('/')).text, /<title>Tabelinha/)
})

test('/tabelinha envia o cartão, com Jogar em grupos, e a sessão vem da conta que clicou', async t => {
  const { request, update, calls, login } = await fixture(t)
  const message = { text: '/tabelinha@fliperamagamesbot', chat: { id: -22, type: 'supergroup' } }
  await update({ message: { ...message, is_topic_message: true, message_thread_id: 7 } })
  await update({ message: { text: '/tabelinha', chat: { id: 42, type: 'private' } } })
  await update({ message: { ...message, text: '/frisbee' } })
  const card = {
    method: 'sendGame', chat_id: -22, game_short_name: 'tabelinha',
    reply_markup: { inline_keyboard: [[{ text: 'Jogar', callback_game: {} }]] },
  }
  assert.deepEqual(calls, [{ ...card, message_thread_id: 7 }, { ...card, chat_id: 42 }])
  const headers = await login()
  const profile = await request(session, undefined, headers)
  assert.deepEqual(profile.data, { name: "João D'Ávila" })
  assert.equal(profile.headers['cache-control'], 'no-store')
})

test('somente a sessão isolada e válida pode pontuar e o código vale uma vez', async t => {
  const { launch, request, login, advance } = await fixture(t)
  const code = await launch()
  assert.equal((await request(session, { code }, { Origin: 'https://example.org' })).status, 403)
  const hugatto = { Host: 'hugatto.dibre.fun', Origin: 'https://hugatto.dibre.fun' }
  const bot = { Host: 'bot.fliperama.fun', Origin: 'https://bot.fliperama.fun' }
  assert.equal((await request('/games/hugatto' + session, { code }, bot)).status, 403)
  assert.equal((await request('/games/hugatto' + session, { code }, hugatto)).status, 401)
  assert.equal((await request(session, { code })).status, 200)
  assert.equal((await request(session, { code })).status, 401)
  const payload = game(caught, caught, caught)
  assert.equal((await request(scores, payload)).status, 401)
  const headers = await login()
  assert.equal((await request(scores, payload, { ...headers, Origin: 'https://example.org' })).status, 403)
  advance(12 * 60 * 60 * 1000)
  assert.equal((await request(scores, payload, headers)).status, 401)
})

test('ranking persistente agrupa por conta, separa homônimos e nunca expõe o ID', async t => {
  const { login, request, start } = await fixture(t)
  const headers = await login()
  const homonym = await login({ ...user, id: user.id + 1 })
  const low = game(missed, caught, missed)
  const high = game(caught, caught, caught)
  assert.equal((await request(scores, { ...low, name: 'Outro', id: 5, total: 9999 }, headers)).data.total, 350)
  const result = await request(scores, high, homonym)
  assert.equal(result.data.total, 1050)
  assert.equal(result.data.player.position, 1)
  assert.equal(result.data.scores.length, 2)
  assert.equal(result.data.scores[0].name, result.data.scores[1].name)
  assert.ok(!result.text.includes(String(user.id)))
  await request(scores, high, homonym)
  await start()
  const current = await request(scores, undefined, headers)
  assert.deepEqual(current.data.player, { position: 2, name: "João D'Ávila", best: 350 })
  const renamed = await login({ ...user, first_name: 'Bia', last_name: '' })
  const worse = await request(scores, game(missed, missed, missed), renamed)
  assert.equal(worse.data.total, 0)
  assert.deepEqual(worse.data.player, { position: 2, name: 'Bia', best: 350 })
  const board = (await request(scores)).data
  assert.deepEqual(board, { scores: [
    { position: 1, name: "João D'Ávila", best: 1050 },
    { position: 2, name: 'Bia', best: 350 },
  ] })
})

test('o servidor rejeita pontuações avulsas e jogadas incompletas ou impossíveis', async t => {
  const { login, request } = await fixture(t)
  const headers = await login()
  for (const payload of [
    { score: 1050 }, game(missed, missed), game(missed, missed, missed, missed),
    { launcher: 'outro', attempts: [missed, missed, missed] },
    ...[null, { ...missed, speed: 2 }, { ...caught, angle: '0.5' }, { ...caught, controls: [[-1, 2]] },
      { ...caught, controls: [[6666, 2]] }, { ...caught, controls: [[0, 18]] },
      { ...caught, controls: [[0, 1], [0, 2]] }].map(bad => game(missed, missed, bad)),
  ]) assert.equal((await request(scores, payload, headers)).status, 400)
  assert.deepEqual((await request(scores)).data.scores, [])
})
