import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { json } from '../../server/http.js'
import { serveFile } from '../../server/static.js'
import { leaderboard } from './leaderboard.js'
import { vestiarioTelegram } from './telegram.js'

const publicRoot = fileURLToPath(new URL('./public/', import.meta.url))

export const vestiario = {
  id: 'vestiario',
  create({ mount, env, dataDir, config, store }) {
    const board = leaderboard(env.VESTIARIO_DATA_DIR || join(dataDir, 'vestiario'))
    let telegram
    if (config) {
      try {
        telegram = vestiarioTelegram({ mount, env, config, sessions: store.sessions('vestiario'), board })
      } catch {
        console.error('Vestiário desativado no Telegram. Verifique a origem do jogo.')
      }
    }

    return {
      telegram: telegram?.entry,
      // On its own domain, the root address opens the game.
      legacyPath: path => path === '/',
      async handle(req, res, path, prefix) {
        if (!prefix) return res.writeHead(302, { Location: mount + '/' }).end()
        if (path === '/api/telegram/session' || path === '/api/telegram/scores') {
          if (!telegram) return json(res, 404, { error: 'Telegram indisponível.' })
          return telegram.handle(req, res, path, prefix)
        }
        if (path.startsWith('/api/')) return json(res, 404, { error: 'Rota desconhecida.' })
        // Only the bot's link starts a match. The bare address shows how to open it.
        const launch = path === '/telegram'
        return serveFile(req, res, publicRoot, path === '/' || launch ? '/index.html' : path, { noStore: launch })
      },
      close: board.close,
    }
  },
}
