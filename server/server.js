import { createServer } from 'node:http'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { games } from './games.js'
import { json } from './http.js'
import { createTelegramBot, remoteGames, telegramConfig, WEBHOOK_PATH } from './telegram.js'
import { telegramStore } from './telegram-store.js'
import { piruckleBot } from './piruckle.js'

export function createFliperamaServer(env = process.env, { send, now, registry = games } = {}) {
  const service = env.FLIPERAMA_SERVICE
  const hub = service === 'bot' || (!service && registry === games)
  if (service === 'bot') registry = []
  else if (service) {
    registry = registry.filter(game => game.id === service)
    if (!registry.length) throw new Error('FLIPERAMA_SERVICE inválido.')
  }
  const dataDir = env.FLIPERAMA_DATA_DIR || env.HUGATTO_DATA_DIR ||
    fileURLToPath(new URL('../data/', import.meta.url))
  let config
  try {
    config = telegramConfig(env)
  } catch {
    console.error('Bot do Telegram desativado. Verifique as variáveis TELEGRAM_*.')
  }
  const store = config && telegramStore(dataDir, config.token.split(':')[0], now)
  const ids = new Set()
  const apps = registry.map(game => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(game.id) || ids.has(game.id)) {
      throw new Error(`Identificador de jogo inválido ou duplicado: ${game.id}`)
    }
    ids.add(game.id)
    const mount = '/games/' + game.id
    return { mount, ...game.create({ mount, env, dataDir, config, store }) }
  })
  let remotes
  try {
    remotes = remoteGames(hub ? env.TELEGRAM_REMOTE_GAMES : '')
    if (service === 'bot') {
      const shortName = env.HUGATTO_TELEGRAM_GAME_SHORT_NAME || 'hugatto'
      if (shortName !== 'hugatto' && remotes.has('hugatto')) {
        if (!/^\w+$/.test(shortName) || remotes.has(shortName)) throw new Error('Nome curto inválido.')
        remotes.set(shortName, remotes.get('hugatto'))
      }
    }
  } catch {
    if (service === 'bot') throw new Error('Verifique os destinos e nomes curtos do bot.')
    console.error('Jogos remotos desativados. Verifique TELEGRAM_REMOTE_GAMES.')
  }
  const entries = apps.flatMap(app => app.telegram ?? [])
  // Only the shared webhook handles Piruckle, never a remote game's server.
  const piruckle = config && hub && piruckleBot(env, entries, remotes)
  if (piruckle?.entry) entries.push(piruckle.entry)
  const bot = config && createTelegramBot(config, store, entries, send, remotes, piruckle?.collect)

  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    const pathname = req.url.split('?')[0]
    try {
      if (pathname === WEBHOOK_PATH) {
        if (service === 'bot' && config && req.headers.host?.split(':', 1)[0].toLowerCase() !== new URL(config.origin).hostname) {
          return json(res, 404, { error: 'Rota desconhecida.' })
        }
        return bot ? await bot(req, res) : json(res, 404, { error: 'Telegram indisponível.' })
      }
      if (pathname === '/healthz' && ['GET', 'HEAD'].includes(req.method)) {
        return json(res, 200, { ok: true })
      }
      // Serve a game at the root of its own domain, keeping its usual mount
      // available for local development and links on the shared site.
      const host = req.headers.host?.split(':', 1)[0].toLowerCase()
      const site = apps.find(app => app.hosts?.includes(host) || (app.hostname && app.hostname === host))
      if (site && pathname !== site.mount && !pathname.startsWith(site.mount + '/')) {
        return await site.handle(req, res, pathname, '')
      }
      for (const app of apps) {
        if (pathname === app.mount && ['GET', 'HEAD'].includes(req.method)) {
          res.writeHead(308, { Location: app.mount + '/' + req.url.slice(pathname.length) }).end()
          return
        }
        if (pathname.startsWith(app.mount + '/')) {
          return await app.handle(req, res, pathname.slice(app.mount.length), app.mount)
        }
      }
      for (const app of apps) {
        if (app.legacyPath?.(pathname)) return await app.handle(req, res, pathname, '')
      }
      json(res, 404, { error: 'Rota desconhecida.' })
    } catch {
      if (req.aborted) return
      // Requests and fetch errors may contain credentials.
      console.error('Falha ao atender uma requisição do Fliperama.')
      json(res, 503, { error: 'Serviço indisponível.' })
    }
  })
  server.on('close', () => {
    store?.close()
    for (const app of apps) app.close?.()
  })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createFliperamaServer()
  const port = Number(process.env.PORT ?? 4173)
  const host = process.env.HOST || '127.0.0.1'
  server.listen(port, host, () => console.log(`Fliperama em http://${host}:${server.address().port}`))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close())
}
