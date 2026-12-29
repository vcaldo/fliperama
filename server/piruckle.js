import { fromTelegram, sourceConfig } from '../games/piruckle/source.js'
import { httpsOrigin, telegramName } from './telegram.js'

// The shared bot never opens Piruckle's files or passes its Telegram token on.
export function piruckleBot(env, entries, remotes) {
  const secret = env.PIRUCKLE_INTERNAL_SECRET
  if (!secret) return
  const service = env.PIRUCKLE_SERVICE_URL || 'http://piruckle:8080'
  const gameShortName = env.PIRUCKLE_TELEGRAM_GAME_SHORT_NAME || 'piruckle'
  let origin
  try {
    origin = httpsOrigin(env.PIRUCKLE_ORIGIN || 'https://piruckle.fliperama.fun')
    const url = new URL(service)
    if (!/^https?:$/.test(url.protocol) || url.href !== url.origin + '/' ||
        !/^[\w-]{32,}$/.test(secret) || !/^\w+$/.test(gameShortName) ||
        remotes?.has('piruckle') || remotes?.has(gameShortName) ||
        entries.some(entry => entry.command === 'piruckle' || entry.gameShortName === gameShortName)) {
      throw new Error()
    }
  } catch {
    console.error('Piruckle desativado no bot. Confira a configuração PIRUCKLE_*.')
    return
  }

  async function post(path, body) {
    const response = await fetch(new URL('/internal/' + path, service), {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(2000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + secret },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error('Serviço do Piruckle indisponível.')
    return response.json()
  }

  let source
  try {
    source = sourceConfig(env)
  } catch {
    console.error('Coleta do Piruckle desativada. Confira PIRUCKLE_SOURCE_*.')
  }
  return {
    entry: {
      command: 'piruckle',
      gameShortName,
      async launch(from) {
        try {
          const { code } = await post('launch', { user_id: from.id, name: telegramName(from) })
          if (typeof code !== 'string' || !/^[\w-]{43}$/.test(code)) throw new Error()
          return `${origin}/games/piruckle/telegram#code=${code}`
        } catch {
          console.error('Falha ao abrir o Piruckle.')
          throw new Error('Piruckle indisponível.')
        }
      },
    },
    async collect(message) {
      try {
        const row = source && fromTelegram(source, message)
        if (row) await post('messages', { messages: [row] })
      } catch {
        // Even a transport error can include the original request or token.
        console.error('Falha na coleta do Piruckle.')
      }
    },
  }
}
