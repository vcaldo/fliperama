import { timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { json, readJson } from '../../server/http.js'
import { serveFile } from '../../server/static.js'
import { httpsOrigin } from '../../server/telegram.js'
import { SESSION_SECONDS, telegramStore } from '../../server/telegram-store.js'
import { openGame } from './database.js'
import { sourceConfig } from './source.js'

const ROOT = fileURLToPath(new URL('./public/', import.meta.url))
const MOUNT = '/games/piruckle'
const COOKIE = '__Secure-piruckle'
const REOPEN = 'Volte ao Telegram e toque em Jogar para abrir o Piruckle.'
const assets = new Set(['/style.css', '/main.js', '/letters.js', '/logo.png', '/fredoka.woff2', '/OFL.txt', '/tiles.svg'])

function methodError(res, allow) {
  res.setHeader('Allow', allow)
  json(res, 405, { error: 'Método inválido.' })
}

export function createPiruckleServer(env, { known, now = Date.now }) {
  const directory = env.FLIPERAMA_DATA_DIR || fileURLToPath(new URL('../../data/piruckle/', import.meta.url))
  const origin = httpsOrigin(env.PIRUCKLE_ORIGIN || 'https://piruckle.dibre.fun')
  const secret = env.PIRUCKLE_INTERNAL_SECRET
  if (secret && !/^[\w-]{32,}$/.test(secret)) throw new Error('PIRUCKLE_INTERNAL_SECRET inválido.')
  const expected = secret && Buffer.from('Bearer ' + secret)
  const ticket = (value, seconds) =>
    `${COOKIE}=${value}; Path=${MOUNT}/api; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`
  const source = (env.PIRUCKLE_SOURCE_USER_ID || env.PIRUCKLE_SOURCE_CHAT_ID) ? sourceConfig(env) : null
  const store = telegramStore(directory, env.TELEGRAM_BOT_USERNAME || 'fliperamagamesbot', now)
  const sessions = store.sessions('piruckle')
  const game = openGame({ directory, source, known, timeZone: env.PIRUCKLE_TIMEZONE || undefined, now })

  async function internal(req, res, path) {
    const auth = Buffer.from(req.headers.authorization || '')
    if (!expected || auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
      return json(res, 403, { error: 'Acesso negado.' })
    }
    if (path === '/internal/stats' && req.method === 'GET') return json(res, 200, game.stats())
    if (req.method !== 'POST') return methodError(res, 'POST')
    if (path === '/internal/launch') {
      const body = await readJson(req, res)
      if (!body) return
      const { user_id, name } = body
      if (!Number.isSafeInteger(user_id) || user_id <= 0 ||
          typeof name !== 'string' || !name.trim() || name.length > 20) {
        return json(res, 400, { error: 'Jogador inválido.' })
      }
      return json(res, 200, { code: sessions.launch(user_id, name) })
    }
    if (path === '/internal/messages' && source) {
      const body = await readJson(req, res, 512 * 1024)
      if (!body) return
      if (!Array.isArray(body.messages) || !body.messages.length || body.messages.length > 50) {
        return json(res, 400, { error: 'Lote inválido.' })
      }
      return json(res, 200, { inserted: game.collect(body.messages) })
    }
    json(res, 404, { error: 'Rota indisponível.' })
  }

  async function api(req, res, path) {
    if (req.headers.origin && req.headers.origin !== origin) return json(res, 403, { error: 'Origem inválida.' })
    if (!expected) return json(res, 401, { error: REOPEN })
    if (path === '/api/telegram/session') {
      if (req.method !== 'POST') return methodError(res, 'POST')
      const body = await readJson(req, res)
      if (!body) return
      const result = sessions.exchange(body.code)
      // A stale link must not fall back to an earlier account on reload.
      if (!result) {
        res.setHeader('Set-Cookie', ticket('', 0))
        return json(res, 401, { error: REOPEN })
      }
      res.setHeader('Set-Cookie', ticket(result.cookie, SESSION_SECONDS))
      return json(res, 200, { name: result.name })
    }

    const cookie = req.headers.cookie?.split(';').map(part => part.trim())
      .find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
    const player = sessions.session(cookie)
    if (!player) return json(res, 401, { error: REOPEN })
    if (path === '/api/guesses') {
      if (req.method !== 'POST') return methodError(res, 'POST')
      const body = await readJson(req, res)
      if (!body) return
      const state = game.game(player, body)
      if (state.error) return json(res, state.status, { error: state.error })
      return json(res, 200, state)
    }
    if (req.method !== 'GET') return methodError(res, 'GET')
    if (path === '/api/game') return json(res, 200, game.game(player))
    if (path === '/api/ranking') return json(res, 200, game.ranking(player))
    json(res, 404, { error: 'Rota desconhecida.' })
  }

  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    const path = req.url.split('?')[0]
    try {
      if (path === '/healthz' && ['GET', 'HEAD'].includes(req.method)) return json(res, 200, { ok: true })
      if (path.startsWith('/internal/')) return await internal(req, res, path)
      if (path.startsWith(MOUNT + '/')) {
        const route = path.slice(MOUNT.length)
        if (route.startsWith('/api/')) return await api(req, res, route)
        if (route === '/telegram') return await serveFile(req, res, ROOT, '/index.html', { noStore: true })
        if (assets.has(route)) return await serveFile(req, res, ROOT, route)
      }
      res.writeHead(404).end()
    } catch {
      if (req.aborted) return
      console.error('Falha ao atender uma requisição do Piruckle.')
      json(res, 503, { error: 'Piruckle indisponível. Tente novamente.' })
    }
  })
  server.on('close', () => {
    game.close()
    store.close()
  })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { dictionary } = await import('./dictionary/index.js')
  const server = createPiruckleServer(process.env, { known: dictionary() })
  const port = Number(process.env.PORT ?? 4176)
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Piruckle na porta ${server.address().port}`))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close())
}
