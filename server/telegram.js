import { timingSafeEqual } from 'node:crypto'
import { json, readJson } from './http.js'

export const WEBHOOK_PATH = '/api/telegram/webhook'
export const updates = ['message', 'callback_query']
const graphemes = new Intl.Segmenter('pt', { granularity: 'grapheme' })

function cleanName(value) {
  const text = value.normalize('NFC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/[^\p{L}\p{M}\p{N}._'’-]+/gu, ' ')
    .replace(/^[^\p{L}\p{N}]+/u, '')
  let name = ''
  // Match the Hugatto leaderboard's 20 UTF-16 units without cutting a grapheme.
  for (const { segment } of graphemes.segment(text)) {
    if (name.length + segment.length > 20) break
    name += segment
  }
  return name.trim()
}

export function telegramName({ first_name, last_name, username }) {
  const display = [first_name, last_name].filter(part => typeof part === 'string').join(' ')
  return cleanName(display) || (typeof username === 'string' && cleanName(username)) || 'Jogador Telegram'
}

export function httpsOrigin(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.href !== url.origin + '/') {
    throw new Error('A origem precisa ser HTTPS e não pode incluir um caminho.')
  }
  return url.origin
}

// Cookies belong to one host. Never accept a POST from one alias on the other.
export function gameOrigins(name, configured) {
  const origin = httpsOrigin(configured)
  const hosts = [new URL(origin).hostname]
  if (origin === 'https://' + name + '.fliperama.fun') hosts.push(name + '.dibre.fun')
  return {
    origin, hosts,
    allows(req) {
      const supplied = req.headers.origin
      if (!supplied) return true
      if (hosts.length === 1) return supplied === origin
      const host = req.headers.host?.split(':', 1)[0].toLowerCase()
      return hosts.includes(host) && supplied === 'https://' + host
    },
  }
}

export function telegramConfig(env) {
  const token = env.TELEGRAM_BOT_TOKEN
  const secret = env.TELEGRAM_WEBHOOK_SECRET
  const username = env.TELEGRAM_BOT_USERNAME?.replace(/^@/, '').toLowerCase()
  if (!token && !secret) return null
  if (!/^\d+:[\w-]+$/.test(token || '') || !/^[\w-]{1,256}$/.test(secret || '') ||
      !/^\w+$/.test(username || '')) throw new Error('Configuração do Telegram inválida.')
  return { token, secret, username, origin: httpsOrigin(env.TELEGRAM_ORIGIN) }
}

// Games in their own containers, as "nome=http://servico:porta" separated by commas.
// The name is both the bot command and the BotFather short name.
export function remoteGames(value = '') {
  const remotes = new Map()
  for (const item of value.split(',').map(part => part.trim()).filter(Boolean)) {
    const [, name, address] = /^([a-z0-9_]{1,32})=(\S+)$/.exec(item) || []
    const url = name && new URL(address)
    if (!url || !/^https?:$/.test(url.protocol) || url.href !== url.origin + '/' || remotes.has(name)) {
      throw new Error('Lista de jogos remotos inválida.')
    }
    remotes.set(name, url.origin + WEBHOOK_PATH)
  }
  return remotes
}

export async function botRequest(token, method, params, send = fetch) {
  const response = await send(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(4000),
    redirect: 'error',
  })
  const data = await response.json()
  if (!response.ok || data?.ok !== true) throw new Error('Falha na Bot API.')
  return data.result
}

function commandName(message, username) {
  if (!Number.isSafeInteger(message?.chat?.id) || message.from?.is_bot || typeof message.text !== 'string' ||
      !['private', 'group', 'supergroup'].includes(message.chat.type)) return
  const match = /^\/([a-z0-9_]{1,32})(?:@(\w+))?(?:\s|$)/i.exec(message.text)
  if (!match || (match[2] && match[2].toLowerCase() !== username)) return
  const name = match[1].toLowerCase()
  if (name !== 'start') return { name }
  // Links as t.me/<bot>?start=<jogo>-<detalhe> work as the game's own command.
  const [, game, detail] = /^\/\S+ ([a-z0-9_]{1,32})(?:-([\w-]{1,48}))?$/.exec(message.text) || []
  return { name: game, detail }
}

export function createTelegramBot(config, store, entries, send = fetch, remotes = new Map(), collect) {
  const commands = new Map()
  const games = new Map()
  for (const entry of entries) {
    if (!/^[a-z0-9_]{1,32}$/.test(entry.command) || commands.has(entry.command)) {
      throw new Error(`Comando do Telegram inválido ou duplicado: ${entry.command}`)
    }
    if (entry.gameShortName) {
      if (!/^\w+$/.test(entry.gameShortName) || games.has(entry.gameShortName) || typeof entry.launch !== 'function') {
        throw new Error(`Jogo do Telegram inválido ou duplicado: ${entry.gameShortName}`)
      }
      games.set(entry.gameShortName, entry)
    } else {
      const link = new URL(entry.miniAppUrl)
      const appLink = new RegExp(`^/${config.username}/[a-z0-9_]+$`, 'i')
      if (link.origin !== 'https://t.me' || link.username || link.password || !appLink.test(link.pathname)) {
        throw new Error(`Link de Mini App inválido para /${entry.command}.`)
      }
    }
    commands.set(entry.command, entry)
  }
  for (const name of remotes.keys()) {
    if (commands.has(name) || games.has(name)) throw new Error(`Jogo remoto duplicado: ${name}`)
  }
  const expected = Buffer.from(config.secret)
  const call = (method, params) => botRequest(config.token, method, params, send)

  async function answer(query) {
    const reply = params => call('answerCallbackQuery', { callback_query_id: query.id, cache_time: 0, ...params })
    const game = games.get(query.game_short_name)
    const { from } = query
    try {
      if (game && Number.isSafeInteger(from?.id) && from.id > 0 && !from.is_bot) {
        const url = await game.launch(from)
        await reply({ url })
        return
      }
    } catch { /* Do not log launch URLs or Bot API responses. */ }
    const text = game ? `Não foi possível abrir o jogo. Envie /${game.command} e tente novamente.` :
      'Este jogo não está disponível no Fliperama.'
    await reply({ show_alert: true, text })
  }

  // The game's own container answers with the same bot. If it is down, only this
  // update is lost: Telegram still gets its 200 and the other games keep playing.
  async function forward(url, update) {
    try {
      const response = await send(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': config.secret },
        body: JSON.stringify(update),
        signal: AbortSignal.timeout(9000),
        redirect: 'error',
      })
      if (!response.ok) throw new Error()
    } catch {
      console.error('Um jogo remoto do Fliperama não respondeu.')
      if (!update.callback_query) return
      await call('answerCallbackQuery', {
        callback_query_id: update.callback_query.id, cache_time: 0, show_alert: true,
        text: 'O jogo está fora do ar. Tente novamente em alguns minutos.',
      }).catch(() => { /* The query may have been answered already. */ })
    }
  }

  async function sendEntry(entry, message) {
    const chat = {
      chat_id: message.chat.id,
      message_thread_id: message.is_topic_message ? message.message_thread_id : undefined,
    }
    if (entry.gameShortName) {
      await call('sendGame', {
        ...chat, game_short_name: entry.gameShortName,
        reply_markup: { inline_keyboard: [[{ text: 'Jogar', callback_game: {} }]] },
      })
    } else {
      await call('sendMessage', {
        ...chat, text: entry.title,
        reply_markup: { inline_keyboard: [[{ text: 'Abrir', url: entry.miniAppUrl }]] },
      })
    }
  }

  return async (req, res) => {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return json(res, 405, { error: 'Método inválido.' })
    }
    const supplied = Buffer.from(req.headers['x-telegram-bot-api-secret-token'] || '')
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return json(res, 403, { error: 'Segredo inválido.' })
    }
    const update = await readJson(req, res, 64 * 1024)
    if (!update) return
    const { update_id, message, callback_query: query } = update
    if (!Number.isSafeInteger(update_id) || update_id < 0) return json(res, 400, { error: 'Update inválido.' })
    const isQuery = typeof query?.id === 'string' && query.id && typeof query.game_short_name === 'string'
    const collection = !isQuery && message && collect?.(message)
    const { name: command, detail } = (!isQuery && commandName(message, config.username)) || {}
    const remote = remotes.get(isQuery ? query.game_short_name : command)
    if (remote) {
      await forward(remote, update)
    } else if (isQuery) {
      if (store.claim(update_id)) await answer(query)
    } else {
      const entry = commands.get(command)
      if (entry && store.claim(update_id)) {
        if (detail) entry.started?.(message.from, detail)
        await sendEntry(entry, message)
      }
    }
    await collection
    json(res, 200, { ok: true })
  }
}
