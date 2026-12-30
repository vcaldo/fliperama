import { fileURLToPath } from 'node:url'
import { json } from '../../server/http.js'
import { development, gameAccess } from '../../server/access.js'
import { leaderboard } from './leaderboard.js'
import { hugattoTelegram } from './telegram.js'

const publicRoot = fileURLToPath(new URL('./public/', import.meta.url))

export const hugatto = {
  id: 'hugatto',
  title: 'Hugatto',
  create({ mount, env, dataDir, config, store }) {
    const board = leaderboard(env.HUGATTO_DATA_DIR || dataDir)
    let telegram
    if (config || development(env)) {
      try {
        telegram = hugattoTelegram({ mount, env, config, sessions: store?.sessions(), board })
      } catch {
        console.error('Hugatto desativado no Telegram. Verifique a origem e o nome curto do jogo.')
      }
    }

    const access = telegram?.access || gameAccess(env, 'hugatto')
    return {
      telegram: telegram?.entry,
      legacyPath(path) {
        return ['/', '/index.html', '/telegram', '/api/scores', '/style.css'].includes(path) ||
          ['/api/telegram/', '/assets/', '/js/'].some(prefix => path.startsWith(prefix))
      },
      async handle(req, res, path, prefix) {
        if (path === '/api/scores' && req.method !== 'POST') return board.handle(req, res)
        if (path === '/api/scores') path = '/api/telegram/scores'
        if (path === '/api/telegram/session' || path === '/api/telegram/scores') {
          if (!telegram) return json(res, 404, { error: 'Telegram indisponível.' })
          return telegram.handle(req, res, path, prefix)
        }
        if (path.startsWith('/api/')) return json(res, 404, { error: 'Rota desconhecida.' })
        return access.page(req, res, publicRoot, path)
      },
      close: board.close,
    }
  },
}
