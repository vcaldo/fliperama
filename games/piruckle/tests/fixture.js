import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createFliperamaServer } from '../../../server/server.js'
import { createVestiarioServer } from '../../vestiario/server.js'
import { createPiruckleServer } from '../server.js'

export const origin = 'https://piruckle.test'
export const mount = '/games/piruckle'
export const message = (text, id = 21) => ({
  chat: { id: -555555, type: 'supergroup' }, from: { id: 100 }, message_id: id, date: 1762102800, text,
})

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return 'http://127.0.0.1:' + server.address().port
}

function stop(server) {
  if (!server?.listening) return
  return new Promise(resolve => server.close(resolve))
}

export async function fixture({ withVestiario = false, ...override } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'piruckle-telegram-'))
  const directory = join(root, 'game')
  const env = {
    TELEGRAM_BOT_TOKEN: '98765:fake', TELEGRAM_BOT_USERNAME: 'fliperamagamesbot',
    TELEGRAM_ORIGIN: 'https://hugatto.test', TELEGRAM_WEBHOOK_SECRET: 'test-secret',
    PIRUCKLE_SOURCE_USER_ID: '100', PIRUCKLE_SOURCE_CHAT_ID: '-555555',
    PIRUCKLE_INTERNAL_SECRET: 'test-piruckle'.repeat(3), PIRUCKLE_ORIGIN: origin,
  }
  const auth = { Authorization: 'Bearer ' + env.PIRUCKLE_INTERNAL_SECRET }
  const calls = [], forwarded = []
  let time = Date.parse('2026-03-02T02:59:30Z')
  const now = () => time
  const send = async (url, options) => {
    if (!url.startsWith('https://api.telegram.org/')) return fetch(url, options)
    calls.push({ method: url.split('/').pop(), ...JSON.parse(options.body) })
    return Response.json({ ok: true, result: true })
  }
  const known = word => ['muito', 'teste', 'hello', 'coracao'].includes(word)
  let bot, game, host, shared, vestiario, id = 0
  if (withVestiario) {
    vestiario = createVestiarioServer({
      ...env, FLIPERAMA_DATA_DIR: join(root, 'vestiario'), VESTIARIO_ORIGIN: 'https://vestiario.test',
    }, { send, now })
    override.TELEGRAM_REMOTE_GAMES = 'vestiario=' + await listen(vestiario)
  }

  async function restart() {
    await Promise.all([stop(bot), stop(game)])
    game = createPiruckleServer({ ...env, FLIPERAMA_DATA_DIR: directory }, { known, now })
    game.on('request', req => {
      if (req.url === '/internal/messages') forwarded.push(req.url)
    })
    host = await listen(game)
    bot = createFliperamaServer({
      ...env, PIRUCKLE_SERVICE_URL: host, FLIPERAMA_DATA_DIR: join(root, 'bot'), ...override,
    }, { send, now })
    shared = await listen(bot)
  }

  const request = (path, body, headers = {}, base = host) => fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  const update = data => request('/api/telegram/webhook', { update_id: ++id, ...data },
    { 'X-Telegram-Bot-Api-Secret-Token': env.TELEGRAM_WEBHOOK_SECRET }, shared)
  async function launch(user = { id: 7123456789012, first_name: '🧁 JoãO', last_name: 'Silva' }) {
    const queryId = 'query-' + id
    await update({ callback_query: { id: queryId, game_short_name: 'piruckle', from: user } })
    return calls.find(call => call.callback_query_id === queryId)?.url
  }
  const api = (path, body, headers) => request(mount + '/api/' + path, body, headers)
  async function login(user) {
    const code = (await launch(user)).split('#code=')[1]
    const session = await api('telegram/session', { code })
    return { Cookie: session.headers.get('set-cookie').split(';')[0] }
  }
  await restart()
  return {
    api, request, update, launch, login, calls, auth, forwarded, directory, restart,
    get vest() { return override.TELEGRAM_REMOTE_GAMES?.split('=')[1] },
    get host() { return host },
    get shared() { return shared },
    advance(ms) { time += ms },
    stopGame() { return stop(game) },
    async close() {
      await Promise.all([stop(bot), stop(game), stop(vestiario)])
      await rm(root, { recursive: true, force: true, maxRetries: 3 })
    },
  }
}
