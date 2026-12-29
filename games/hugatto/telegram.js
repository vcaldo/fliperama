import { json, readJson } from '../../server/http.js'
import { SESSION_SECONDS } from '../../server/telegram-store.js'
import { httpsOrigin, telegramName } from '../../server/telegram.js'

export { telegramName }

const COOKIE = '__Secure-hugatto'
const REOPEN = 'Sessão inválida ou expirada. Volte ao Telegram e toque em Jogar.'

export function hugattoTelegram({ mount, env, config, sessions, board }) {
  const origin = httpsOrigin(env.HUGATTO_ORIGIN || config.origin)
  const gameShortName = env.HUGATTO_TELEGRAM_GAME_SHORT_NAME || env.TELEGRAM_GAME_SHORT_NAME || 'hugatto'
  if (!/^\w+$/.test(gameShortName)) throw new Error('Nome curto do Hugatto inválido.')

  return {
    entry: {
      command: 'hugatto',
      gameShortName,
      launch(from) {
        const code = sessions.launch(from.id, telegramName(from))
        // The fragment stays out of HTTP requests and proxy logs.
        return `${origin}${mount}/telegram#code=${code}`
      },
    },
    async handle(req, res, path, prefix) {
      const session = path === '/api/telegram/session'
      if (req.method !== 'POST' && !(session && req.method === 'GET')) {
        res.setHeader('Allow', session ? 'GET, POST' : 'POST')
        return json(res, 405, { error: 'Método inválido.' })
      }
      if (req.headers.origin && req.headers.origin !== origin) return json(res, 403, { error: 'Origem inválida.' })
      const body = req.method === 'POST' && await readJson(req, res)
      if (req.method === 'POST' && !body) return
      if (session && body) {
        const result = sessions.exchange(body.code)
        if (!result) return json(res, 401, { error: REOPEN })
        res.setHeader('Set-Cookie', `${COOKIE}=${result.cookie}; Path=${prefix}/api/telegram; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`)
        return json(res, 200, { name: result.name })
      }
      const cookie = req.headers.cookie?.split(';').map(part => part.trim())
        .find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
      const player = sessions.session(cookie)
      if (!player) return json(res, 401, { error: REOPEN })
      if (session) return json(res, 200, { name: player.name })
      board.submit(res, body, player.name)
    },
  }
}
