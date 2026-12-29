import { json, readJson } from '../../server/http.js'
import { SESSION_SECONDS } from '../../server/telegram-store.js'
import { httpsOrigin } from '../../server/telegram.js'
import { MAX_NAME, playerName } from './public/js/score-rules.js'

const COOKIE = '__Secure-vestiario'
const REOPEN = 'Sessão inválida ou expirada. Volte ao Telegram e toque em Jogar.'
const graphemes = new Intl.Segmenter('pt', { granularity: 'grapheme' })

function cleanName(value) {
  const text = value.normalize('NFC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/[^\p{L}\p{M}\p{N}._'’-]+/gu, ' ')
    .replace(/^[^\p{L}\p{N}]+/u, '')
  let name = ''
  // The shared rule counts UTF-16 units. Stop before a whole grapheme would overflow.
  for (const { segment } of graphemes.segment(text)) {
    if (name.length + segment.length > MAX_NAME) break
    name += segment
  }
  return playerName(name)
}

export function telegramName({ first_name, last_name, username }) {
  const display = [first_name, last_name].filter(part => typeof part === 'string').join(' ')
  return cleanName(display) || (typeof username === 'string' && cleanName(username)) || 'Jogador Telegram'
}

export function vestiarioTelegram({ mount, env, config, sessions, board }) {
  const origin = httpsOrigin(env.VESTIARIO_ORIGIN || config.origin)

  return {
    entry: {
      // The Fliperama bot forwards by this name. It must match the one in BotFather.
      command: 'vestiario',
      gameShortName: 'vestiario',
      launch(from) {
        const code = sessions.launch(from.id, telegramName(from))
        // The fragment stays out of HTTP requests and proxy logs.
        return `${origin}${mount}/telegram#code=${code}`
      },
    },
    async handle(req, res, path, prefix) {
      const session = path === '/api/telegram/session'
      if (!['GET', 'POST'].includes(req.method)) {
        res.setHeader('Allow', 'GET, POST')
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
      if (!body) return board.own(res, player.user_id)
      board.submit(res, body, player.name, player.user_id)
    },
  }
}
