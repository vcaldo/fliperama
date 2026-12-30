import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { json, readJson } from './http.js'
import { serveFile } from './static.js'
import { SESSION_SECONDS } from './telegram-store.js'

const shared = fileURLToPath(new URL('./public/', import.meta.url))
const developer = Object.freeze({ name: 'dev', user_id: 1 })
const reopen = 'Sessão inválida ou expirada. Volte ao Telegram e toque em Jogar.'

export const development = env => env.NODE_ENV !== 'production' && env.FLIPERAMA_DEV === '1'

export function gameAccess(env, game, sessions, allows) {
  const local = development(env)
  const key = '__Secure-' + game
  function cookie(req) {
    return req.headers.cookie?.split(';').map(part => part.trim())
      .find(part => part.startsWith(key + '='))?.slice(key.length + 1)
  }

  function player(req) {
    return local ? developer : sessions?.session(cookie(req))
  }

  function sameOrigin(req) {
    if (!local) return allows(req)
    return !req.headers.origin || req.headers.origin === 'http://' + req.headers.host
  }

  function ticket(req, res, prefix, value) {
    const format = (path, token) => `${key}=${token}; Path=${path}; Max-Age=${token ? SESSION_SECONDS : 0}; HttpOnly; Secure; SameSite=Strict`
    const cookies = [format(prefix + '/', value)]
    // Old cookies scoped to the API would shadow a new account on that path.
    if (cookie(req)) cookies.push(format(prefix + (game === 'piruckle' ? '/api' : '/api/telegram'), ''))
    res.setHeader('Set-Cookie', cookies)
  }

  async function session(req, res, prefix) {
    if (!['GET', 'POST'].includes(req.method)) {
      res.setHeader('Allow', 'GET, POST')
      return json(res, 405, { error: 'Método inválido.' })
    }
    if (!sameOrigin(req)) return json(res, 403, { error: 'Origem inválida.' })
    if (local) return json(res, 200, { name: developer.name })
    let account
    if (req.method === 'POST') {
      const body = await readJson(req, res)
      if (!body) return
      account = sessions?.exchange(body.code)
      ticket(req, res, prefix, account?.cookie || '')
    } else {
      account = player(req)
      // Promote an existing API-only cookie without extending its database expiry.
      if (account && req.headers['x-fliperama-resume'] === '1') ticket(req, res, prefix, cookie(req))
    }
    if (!account) return json(res, 401, { error: reopen })
    return json(res, 200, { name: account.name })
  }

  function page(req, res, root, path) {
    if (path === '/js/access.js' || path === '/js/access.css') return serveFile(req, res, shared, path)
    if (['/', '/index.html', '/telegram'].includes(path)) {
      if (player(req)) {
        res.setHeader('X-Fliperama-Game', game)
        return serveFile(req, res, dirname(root), '/game.html', { noStore: true })
      }
      return serveFile(req, res, root, '/index.html', { noStore: true })
    }
    return serveFile(req, res, root, path)
  }

  return { player, sameOrigin, session, page }
}
