import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { json, readJson } from '../../server/http.js'
import { gameAccess } from '../../server/access.js'
import { gameOrigins, telegramName } from '../../server/telegram.js'
import { leaderboard } from './leaderboard.js'
import { replay } from './public/js/flight.js'

const root = fileURLToPath(new URL('./public/', import.meta.url))
const reopen = 'Volte ao Telegram e toque em Jogar para renovar a sessão.'

export const frisbee = {
  id: 'frisbee',
  title: 'Tabelinha',
  create({ dataDir, store, env }) {
    const { origin, hosts, allows } = gameOrigins('tabelinha', env.TABELINHA_ORIGIN || 'https://tabelinha.fliperama.fun')
    const sessions = store?.sessions('frisbee')
    const access = gameAccess(env, 'tabelinha', sessions, allows)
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
        if (path === '/api/telegram/session') return access.session(req, res, prefix)
        if (path !== '/api/telegram/scores') return access.page(req, res, root, path)
        if (!['GET', 'POST'].includes(req.method)) {
          res.setHeader('Allow', 'GET, POST')
          return json(res, 405, { error: 'Método inválido.' })
        }
        if (req.method === 'POST' && !access.sameOrigin(req)) return json(res, 403, { error: 'Origem inválida.' })
        const player = access.player(req)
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
