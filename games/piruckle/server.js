import { timingSafeEqual } from 'node:crypto'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { json, readJson } from '../../server/http.js'
import { development, gameAccess } from '../../server/access.js'
import { gameOrigins } from '../../server/telegram.js'
import { telegramStore } from '../../server/telegram-store.js'
import { openGame } from './database.js'
import { sourceConfig } from './source.js'

const ROOT = fileURLToPath(new URL('./public/', import.meta.url))
const MOUNT = '/games/piruckle'
const REOPEN = 'Volte ao Telegram e toque em Jogar para abrir o Piruckle.'
const assets = new Set(['/style.css', '/main.js', '/letters.js', '/logo.png', '/fredoka.woff2', '/OFL.txt', '/tiles.svg'])

function methodError(res, allow) {
  res.setHeader('Allow', allow)
  json(res, 405, { error: 'Método inválido.' })
}

function createGame(env, directory, { known, now = Date.now } = {}) {
  const local = development(env)
  const { allows } = gameOrigins('piruckle', (!local && env.PIRUCKLE_ORIGIN) || 'https://piruckle.fliperama.fun')
  const secret = !local && env.PIRUCKLE_INTERNAL_SECRET
  if (secret && !/^[\w-]{32,}$/.test(secret)) throw new Error('PIRUCKLE_INTERNAL_SECRET inválido.')
  const expected = secret && Buffer.from('Bearer ' + secret)
  const source = !local && (env.PIRUCKLE_SOURCE_USER_ID || env.PIRUCKLE_SOURCE_CHAT_ID) ? sourceConfig(env) : null
  const store = expected ? telegramStore(directory, env.TELEGRAM_BOT_USERNAME || 'fliperamagamesbot', now) : null
  const sessions = store?.sessions('piruckle')
  const access = gameAccess(env, 'piruckle', sessions, allows)
  const game = openGame({ directory, source, known, timeZone: env.PIRUCKLE_TIMEZONE || undefined, now, local })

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
    if (path === '/api/telegram/session') return access.session(req, res, MOUNT)
    if (!access.sameOrigin(req)) return json(res, 403, { error: 'Origem inválida.' })
    const player = access.player(req)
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

  return {
    internal,
    handle(req, res, route) {
      if (route.startsWith('/api/')) return api(req, res, route)
      if (['/', '/telegram', '/index.html', '/js/access.js', '/js/access.css'].includes(route) || assets.has(route)) {
        return access.page(req, res, ROOT, route)
      }
      res.writeHead(404).end()
    },
    close() {
      game.close()
      store?.close()
    },
  }
}

export const piruckle = {
  id: 'piruckle',
  title: 'Piruckle',
  create: ({ env, dataDir }) => createGame(env, join(dataDir, 'piruckle')),
}

export function createPiruckleServer(env, options) {
  const directory = env.FLIPERAMA_DATA_DIR || fileURLToPath(new URL('../../data/piruckle/', import.meta.url))
  const app = createGame(env, development(env) ? join(directory, 'dev') : directory, options)
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    const path = req.url.split('?')[0]
    try {
      if (path === '/healthz' && ['GET', 'HEAD'].includes(req.method)) return json(res, 200, { ok: true })
      if (path.startsWith('/internal/')) return await app.internal(req, res, path)
      if ((path === '/' || path === MOUNT) && ['GET', 'HEAD'].includes(req.method)) {
        return res.writeHead(308, { Location: MOUNT + '/' }).end()
      }
      if (path.startsWith(MOUNT + '/')) return await app.handle(req, res, path.slice(MOUNT.length))
      res.writeHead(404).end()
    } catch {
      if (req.aborted) return
      console.error('Falha ao atender uma requisição do Piruckle.')
      json(res, 503, { error: 'Piruckle indisponível. Tente novamente.' })
    }
  })
  server.on('close', app.close)
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const known = development(process.env) ? undefined : (await import('./dictionary/index.js')).dictionary()
  const server = createPiruckleServer(process.env, { known })
  const port = Number(process.env.PORT ?? 4176)
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Piruckle na porta ${server.address().port}`))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close())
}
