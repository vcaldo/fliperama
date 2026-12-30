import { json, readJson } from '../../server/http.js'
import { gameAccess } from '../../server/access.js'
import { gameOrigins, telegramName } from '../../server/telegram.js'

export { telegramName }

const REOPEN = 'Sessão inválida ou expirada. Volte ao Telegram e toque em Jogar.'

export function hugattoTelegram({ mount, env, config, sessions, board }) {
  const { origin, allows } = gameOrigins('hugatto', env.HUGATTO_ORIGIN || config?.origin || 'https://hugatto.fliperama.fun')
  const gameShortName = env.HUGATTO_TELEGRAM_GAME_SHORT_NAME || env.TELEGRAM_GAME_SHORT_NAME || 'hugatto'
  if (!/^\w+$/.test(gameShortName)) throw new Error('Nome curto do Hugatto inválido.')

  const access = gameAccess(env, 'hugatto', sessions, allows)
  return {
    access,
    entry: sessions && {
      command: 'hugatto',
      gameShortName,
      launch(from) {
        const code = sessions.launch(from.id, telegramName(from))
        // The fragment stays out of HTTP requests and proxy logs.
        return `${origin}${mount}/telegram#code=${code}`
      },
    },
    async handle(req, res, path, prefix) {
      if (path === '/api/telegram/session') return access.session(req, res, prefix)
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        return json(res, 405, { error: 'Método inválido.' })
      }
      if (!access.sameOrigin(req)) return json(res, 403, { error: 'Origem inválida.' })
      const player = access.player(req)
      if (!player) return json(res, 401, { error: REOPEN })
      const body = await readJson(req, res)
      if (body) board.submit(res, body, player.name)
    },
  }
}
