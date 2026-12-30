import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { json } from '../../server/http.js'
import { development, gameAccess } from '../../server/access.js'
import { leaderboard } from './leaderboard.js'
import { createRooms } from './rooms.js'
import { roomSockets } from './sockets.js'
import { vestiarioTelegram } from './telegram.js'

const publicRoot = fileURLToPath(new URL('./public/', import.meta.url))

export const vestiario = {
  id: 'vestiario',
  title: 'Um Dia no Vestiário',
  create({ mount, env, dataDir, config, store }) {
    const board = leaderboard(env.VESTIARIO_DATA_DIR || join(dataDir, 'vestiario'))
    let telegram
    let sockets
    if (config || development(env)) {
      try {
        const rooms = createRooms({
          save: board.duel,
          // The local server has no bot to deliver invitations.
          invite: code => config ? `https://t.me/${config.username}?start=vestiario-${code}` : null,
        })
        telegram = vestiarioTelegram({ mount, env, config, sessions: store?.sessions('vestiario'), board, rooms })
        sockets = roomSockets({ telegram, rooms })
      } catch {
        console.error('Vestiário desativado no Telegram. Verifique a origem do jogo.')
      }
    }

    const access = telegram?.access || gameAccess(env, 'vestiario')
    return {
      telegram: telegram?.entry,
      // On its own domain, the root address opens the game.
      legacyPath: path => path === '/',
      async handle(req, res, path, prefix) {
        if (!prefix) return res.writeHead(302, { Location: mount + '/' }).end()
        if (['session', 'scores', 'duels', 'rooms', 'arrival'].some(name => path === '/api/telegram/' + name)) {
          if (!telegram) return json(res, 404, { error: 'Telegram indisponível.' })
          return telegram.handle(req, res, path, prefix)
        }
        if (path.startsWith('/api/')) return json(res, 404, { error: 'Rota desconhecida.' })
        // Older WebKit does not match 'self' with WebSocket addresses.
        if (telegram && !development(env)) {
          res.setHeader('Content-Security-Policy', res.getHeader('Content-Security-Policy') +
            `; connect-src 'self' ${telegram.hosts.map(host => 'wss://' + host).join(' ')}`)
        }
        return access.page(req, res, publicRoot, path)
      },
      upgrade: sockets && ((req, socket, head, path) =>
        path === '/api/telegram/rooms' && sockets.upgrade(req, socket, head)),
      // Open sockets would keep the server, and the container, from stopping.
      drain: () => sockets?.close(),
      close: board.close,
    }
  },
}
