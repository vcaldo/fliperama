import { once } from 'node:events'
import { createServer, request as httpRequest } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createVestiarioServer } from '../server.js'

export const config = {
  TELEGRAM_BOT_TOKEN: '98765:fake-token',
  TELEGRAM_WEBHOOK_SECRET: 'secret_for_local_tests',
  TELEGRAM_BOT_USERNAME: 'FliperamaTestBot',
  TELEGRAM_ORIGIN: 'https://bot.example.org',
  VESTIARIO_ORIGIN: 'https://jogar.example.org',
}
export const mount = '/games/vestiario'
export const session = mount + '/api/telegram/session'
export const scores = mount + '/api/telegram/scores'
export const person = { id: 7130000001234, first_name: '⚽ Joa\u0303o', last_name: "D'Ávila" }

// A real server with a fake Bot API. Matches only enter through a session opened by the bot.
export async function fixture(t, env = config) {
  const root = await mkdtemp(join(tmpdir(), 'vestiario-'))
  const directory = join(root, 'data')
  const calls = []
  let time = Date.now()
  let updateId = 0
  let server
  const send = async (url, options) => {
    calls.push({ method: url.split('/').pop(), params: JSON.parse(options.body) })
    return Response.json({ ok: true, result: true })
  }
  async function stop() {
    if (server?.listening) await new Promise(resolve => server.close(resolve))
  }
  async function start() {
    await stop()
    server = createVestiarioServer({ ...env, FLIPERAMA_DATA_DIR: directory }, { send, now: () => time })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
  }
  t.after(async () => {
    await stop()
    await rm(root, { recursive: true, force: true, maxRetries: 3 })
  })
  await start()
  const raw = (path, options) => fetch(`http://127.0.0.1:${server.address().port}${path}`, options)
  const request = (path, body, headers = {}) => raw(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
  const update = data => request('/api/telegram/webhook', { update_id: ++updateId, ...data },
    { 'X-Telegram-Bot-Api-Secret-Token': config.TELEGRAM_WEBHOOK_SECRET })
  async function launch(from = person, game = 'vestiario') {
    await update({ callback_query: { id: 'query-1', game_short_name: game, from } })
    return new URL(calls.at(-1).params.url)
  }
  async function login(from) {
    const opened = await request(session, { code: new URLSearchParams((await launch(from)).hash.slice(1)).get('code') })
    return { Cookie: opened.headers.get('set-cookie').split(';')[0] }
  }
  const address = () => `http://127.0.0.1:${server.address().port}`
  return { address, calls, directory, start, raw, request, update, launch, login, advance(ms) { time += ms } }
}

// Browsers only keep the game's cookie on HTTPS. This stands in for Caddy: the page
// uses plain HTTP on a local port and the server sees its public origin. It can also
// delay the WebSocket, in each direction, to play as if over a mobile network.
export async function gateway(t, target, { delay = 0, port = 0, open, origin = config.VESTIARIO_ORIGIN } = {}) {
  const sockets = new Set()
  const headers = req => ({
    ...req.headers,
    host: new URL(origin).host,
    ...req.headers.origin && { origin },
    ...req.headers.cookie && { cookie: req.headers.cookie.replace('local-', '__Secure-') },
  })
  const forward = (req, extra) => httpRequest(target() + req.url, { method: req.method, headers: headers(req), agent: false, ...extra })
  const server = createServer(async (req, res) => {
    const link = await open?.(req.url)
    if (link) return res.writeHead(302, { Location: link, 'Cache-Control': 'no-store' }).end()
    req.pipe(forward(req).on('response', answer => {
      const cookies = answer.headers['set-cookie']?.map(value => value.replace('__Secure-', 'local-').replace('; Secure', ''))
      res.writeHead(answer.statusCode, { ...answer.headers, ...cookies && { 'set-cookie': cookies } })
      answer.pipe(res)
    }).on('error', () => res.destroy()))
  })
  server.on('upgrade', (req, socket) => {
    forward(req).on('upgrade', (answer, remote, first) => {
      socket.write('HTTP/1.1 101 Switching Protocols\r\n' +
        Object.entries(answer.headers).map(([key, value]) => `${key}: ${value}\r\n`).join('') + '\r\n')
      socket.write(first)
      for (const [from, to] of [[socket, remote], [remote, socket]]) {
        sockets.add(from)
        from.on('data', data => delay ? setTimeout(() => to.writable && to.write(data), delay) : to.write(data))
        from.on('error', () => to.destroy())
        from.on('close', () => { sockets.delete(from); to.destroy() })
      }
    }).on('response', answer => socket.end(`HTTP/1.1 ${answer.statusCode} Refused\r\nConnection: close\r\n\r\n`))
      .on('error', () => socket.destroy()).end()
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  const cut = () => sockets.forEach(socket => socket.destroy())
  t.after(async () => {
    cut()
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  })
  return { url: `http://127.0.0.1:${server.address().port}`, cut }
}
