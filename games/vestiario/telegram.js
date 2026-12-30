import { json, readJson } from '../../server/http.js'
import { gameAccess } from '../../server/access.js'
import { gameOrigins } from '../../server/telegram.js'
import { MAX_NAME, playerName } from './public/js/score-rules.js'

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
  const { origin, hosts, allows } = gameOrigins('vestiario', env.VESTIARIO_ORIGIN || config?.origin || 'https://vestiario.fliperama.fun')

  const access = gameAccess(env, 'vestiario', sessions, allows)

  return {
    hosts, access,
    // WebSockets skip CORS, so a missing or foreign Origin is refused before the cookie counts.
    player: req => req.headers.origin && access.sameOrigin(req) ? access.player(req) : undefined,
    entry: sessions && {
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
      if (path === '/api/telegram/session') return access.session(req, res, prefix)
      const duels = path === '/api/telegram/duels'
      const methods = duels ? ['GET'] : ['GET', 'POST']
      if (!methods.includes(req.method)) {
        res.setHeader('Allow', methods.join(', '))
        return json(res, 405, { error: 'Método inválido.' })
      }
      if (!access.sameOrigin(req)) return json(res, 403, { error: 'Origem inválida.' })
      const player = access.player(req)
      if (!player) return json(res, 401, { error: REOPEN })
      const body = req.method === 'POST' && await readJson(req, res)
      if (req.method === 'POST' && !body) return
      if (duels) return board.ownDuels(res, player.user_id)
      if (!body) return board.own(res, player.user_id)
      board.submit(res, body, player.name, player.user_id)
    },
  }
}
