import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { json, readJson } from '../../server/http.js'
import { serveFile } from '../../server/static.js'
import { SESSION_SECONDS } from '../../server/telegram-store.js'
import { gameOrigins, telegramName } from '../../server/telegram.js'
import { leaderboard } from './leaderboard.js'
import { replay } from './public/js/flight.js'

const root = fileURLToPath(new URL('./public/', import.meta.url))
const cookieName = '__Secure-tabelinha'
const reopen = 'Volte ao Telegram e toque em Jogar para renovar a sessão.'

function account(req, sessions) {
  const part = req.headers.cookie?.split(';').map(value => value.trim())
    .find(value => value.startsWith(cookieName + '='))
  return sessions?.session(part?.slice(cookieName.length + 1))
}

export const frisbee = {
  id: 'frisbee',
  create({ dataDir, store, env }) {
    const { origin, hosts, allows } = gameOrigins('tabelinha', env.TABELINHA_ORIGIN || 'https://tabelinha.fliperama.fun')
    const sessions = store?.sessions('frisbee')
    const board = leaderboard(join(dataDir, 'frisbee'))

    return {
      hosts,
      telegram: sessions && {
        command: 'tabelinha',
        gameShortName: 'tabelinha',
        launch(from) {
          const code = sessions.launch(from.id, telegramName(from))
          return origin + '/#code=' + code
        },
      },
      close: board.close,
      async handle(req, res, path, prefix) {
        if (path === '/mensagens.json' && ['GET', 'HEAD'].includes(req.method)) {
          const data = await readFile(new URL('./mensagens.json', import.meta.url), 'utf8')
          return json(res, 200, JSON.parse(data))
        }
        const session = path === '/api/telegram/session'
        if (!session && path !== '/api/telegram/scores') {
          return serveFile(req, res, root, path === '/' ? '/index.html' : path)
        }

        if (!['GET', 'POST'].includes(req.method)) {
          res.setHeader('Allow', 'GET, POST')
          return json(res, 405, { error: 'Método inválido.' })
        }
        if (req.method === 'POST' && !allows(req)) {
          return json(res, 403, { error: 'Origem inválida.' })
        }
        if (session && req.method === 'POST') {
          const body = await readJson(req, res)
          if (!body) return
          const issued = sessions?.exchange(body.code)
          if (!issued) return json(res, 401, { error: reopen })
          res.setHeader('Set-Cookie', `${cookieName}=${issued.cookie}; Path=${prefix}/api/telegram; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`)
          return json(res, 200, { name: issued.name })
        }

        const player = account(req, sessions)
        if (session) return json(res, 200, { name: player?.name ?? null })
        if (req.method === 'GET') return json(res, 200, board.standings(player))
        if (!player) return json(res, 401, { error: reopen })
        const body = await readJson(req, res, 32 * 1024)
        if (!body) return
        const total = replay(body)
        if (total === undefined) return json(res, 400, { error: 'Partida inválida.' })
        return json(res, 200, { ...board.standings(player, total), total })
      },
    }
  },
}
