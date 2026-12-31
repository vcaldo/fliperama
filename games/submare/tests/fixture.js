import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createFliperamaServer } from '../../../server/server.js'

export const mount = '/games/submare/'
export const origin = 'https://submare.test'

export async function fixture({ dev = false, telegram = false } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'submare-'))
  const env = {
    FLIPERAMA_SERVICE: 'submare', FLIPERAMA_DATA_DIR: dir,
    FLIPERAMA_DEV: dev ? '1' : '0',
    SUBMARE_ORIGIN: origin,
  }
  if (telegram) Object.assign(env, {
    TELEGRAM_BOT_TOKEN: '98765:fake', TELEGRAM_BOT_USERNAME: 'fliperamagamesbot',
    TELEGRAM_ORIGIN: 'https://bot.test', TELEGRAM_WEBHOOK_SECRET: 'test-secret',
  })
  const calls = []
  let server, host, id = 0, time = Date.UTC(2026, 9, 20)
  const send = async (url, options) => {
    calls.push({ method: url.split('/').pop(), ...JSON.parse(options.body) })
    return Response.json({ ok: true, result: true })
  }
  const stop = () => server?.listening && new Promise(resolve => server.close(resolve))
  async function restart() {
    await stop()
    server = createFliperamaServer(env, { now: () => time, send })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    host = 'http://127.0.0.1:' + server.address().port
  }
  const request = (path, body, headers = {}) => fetch(host + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  const api = (path, body, headers) => request(mount + 'api/telegram/' + path, body, headers)
  const update = data => request('/api/telegram/webhook', { update_id: ++id, ...data },
    { 'X-Telegram-Bot-Api-Secret-Token': env.TELEGRAM_WEBHOOK_SECRET })
  async function launch(user = 200, first_name = 'Bia') {
    const queryId = 'play-' + id
    await update({ callback_query: {
      id: queryId, game_short_name: 'submare', from: { id: user, first_name },
      message: { message_id: 15, chat: { id: -10, type: 'group' } },
    } })
    return new URL(calls.find(c => c.callback_query_id === queryId).url)
  }
  async function close() {
    await stop()
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
  await restart()
  return {
    api, request, update, calls, launch, restart, close,
    get host() { return host },
    get url() { return host + mount },
    advance(ms) { time += ms },
  }
}
