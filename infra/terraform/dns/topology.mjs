import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildNames } from '../../../tools/images.mjs'

const caddyImage = /^caddy:\d+\.\d+\.\d+-alpine@sha256:[a-f0-9]{64}$/
const label = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const webhook = '/api/telegram/webhook'
const botHost = 'bot.fliperama.fun'

// Never read a developer's .env or interpolate real service credentials into a plan.
export function inspectFiles(files) {
  const cwd = mkdtempSync(join(tmpdir(), 'fliperama-plan-'))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(PATH|SystemRoot|ProgramFiles|ProgramData|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|TMP|TEMP|DOCKER_.+)$/i.test(key)))
  const run = (args, input) => execFileSync('docker', args, {
    cwd, env, input, encoding: 'utf8', stdio: 'pipe', timeout: 120_000,
  })
  try {
    for (const name of ['compose.yaml', 'compose.prod.yaml', '.env.example']) {
      writeFileSync(join(cwd, name), files[name])
    }
    const model = JSON.parse(run(['compose', '--env-file', '.env.example', '-f', 'compose.yaml',
      '-f', 'compose.prod.yaml', 'config', '--format', 'json']))
    const image = model.services.caddy?.image
    if (!caddyImage.test(image)) throw Error('Caddy sem digest')
    const caddy = JSON.parse(run(['run', '--rm', '--network', 'none', '-i', image, 'caddy',
      'adapt', '--config', '-', '--adapter', 'caddyfile', '--validate'], files['Caddyfile.fliperama']))
    return { model, caddy }
  } catch {
    throw Error('Confira o Compose, a imagem por digest e o Caddyfile da revisão')
  } finally {
    rmSync(cwd, { force: true, recursive: true })
  }
}

// Follow nested Caddy "handle" blocks in their adapted order. Reject new matcher
// types until they are explicitly supported here and exercised by the probe.
function destination(routes, host, path, method = 'GET') {
  for (const route of routes) {
    if (route.match && !route.match.some(match => {
      if (Object.keys(match).some(key => !['host', 'path', 'method'].includes(key)) ||
          (match.method && match.method.join() !== 'POST')) throw Error('Matcher não validado')
      return (!match.method || match.method.includes(method)) && (!match.host || match.host.includes(host)) &&
        (!match.path || match.path.some(p => p === path || (p.endsWith('/*') && path.startsWith(p.slice(0, -1)))))
    })) continue
    for (const action of route.handle) {
      if (action.handler === 'reverse_proxy') {
        const value = action.headers?.request?.set?.Host
        if (value && value.join() !== '{http.request.host}') throw Error('Host alterado no Caddy')
        return action.upstreams.map(upstream => upstream.dial).join()
      }
      if (action.handler === 'static_response') return action.status_code
      if (action.handler === 'subroute') {
        const result = destination(action.routes, host, path, method)
        if (result !== undefined) return result
      }
    }
  }
}

export function validateTopology(games, legacy, { model, caddy }, requested) {
  const { services, volumes } = model
  const names = buildNames(services)
  const expected = ['bot', ...Object.values(games).map(game => game.service)].sort()
  if (names.join() !== expected.join() || Object.keys(services).length !== names.length + 1) {
    throw Error('Jogos solicitados incompatíveis com os serviços da release')
  }
  const proxy = services.caddy
  if (!caddyImage.test(proxy?.image) || proxy.ports.map(p => p.published + '/' + p.protocol).sort().join() !==
      '443/tcp,80/tcp' || !proxy.volumes.some(v => v.target === '/data' && v.type === 'volume')) {
    throw Error('Caddy sem digest, portas ou volume persistente')
  }
  const owned = new Set()
  for (const name of names) {
    const service = services[name]
    const mounts = service.volumes?.filter(v => v.target === '/data')
    if (service.ports?.length || !service.healthcheck || mounts?.length !== 1 || mounts[0].source !== name ||
        mounts[0].read_only || !volumes[name]?.external || owned.has(volumes[name].name)) {
      throw Error('Portas, saúde ou volume exclusivo inválido para ' + name)
    }
    owned.add(volumes[name].name)
  }
  const servers = Object.values(caddy.apps.http.servers)
  if (servers.length !== 1 || servers[0].listen.join() !== ':443') throw Error('Listener inesperado no Caddy')
  const { routes } = servers[0]
  const hosts = new Set(['fliperama.fun'])
  // Only an explicit rollback may re-enable the historical receiver.
  const receiver = ['v1.1.0', 'v1.1.1'].includes(requested) ? 'hugatto.dibre.fun' : botHost
  if (requested !== 'v1.1.0') {
    hosts.add(botHost)
    for (const path of ['/', '/healthz', '/games/hugatto/', '/api/telegram/session', webhook + '/']) {
      if (['GET', 'POST'].some(method => destination(routes, botHost, path, method) !== 404)) {
        throw Error('Rota indevida no host do bot')
      }
    }
  }
  const bot = services.bot.environment
  if (bot.TELEGRAM_ORIGIN !== 'https://' + receiver || bot.TELEGRAM_BOT_USERNAME !== 'fliperamagamesbot' ||
      legacy.hugatto !== 'hugatto' || Object.keys(legacy).some(id => !games[id])) throw Error('Webhook ou alias inválido')
  for (const [id, { name, service, path }] of Object.entries(games)) {
    if (!label.test(id) || ['apex', 'bot'].includes(id) || !label.test(name) || name === 'bot' ||
        !label.test(service) || service === 'bot' ||
        (path !== '/' && path !== '/games/' + id + '/telegram') || (legacy[id] && legacy[id] !== name)) {
      throw Error('ID, domínio ou rota inválida para ' + id)
    }
    const host = name + '.fliperama.fun'
    const env = services[service].environment
    const key = service.toUpperCase().replaceAll('-', '_') + '_ORIGIN'
    if (env[key] !== 'https://' + host || (env.FLIPERAMA_SERVICE && env.FLIPERAMA_SERVICE !== id) ||
        (service === 'piruckle' ? bot[key] !== env[key] :
          !bot.TELEGRAM_REMOTE_GAMES.split(',').includes(service.replaceAll('-', '_') + '=http://' + service + ':8080'))) {
      throw Error('Origem ou integração do bot divergente para ' + service)
    }
    for (const alias of [host, ...(legacy[id] ? [name + '.dibre.fun'] : [])]) {
      if (hosts.has(alias) || [path, '/healthz'].some(p => destination(routes, alias, p) !== service + ':8080')) {
        throw Error('Host, rota ou upstream divergente para ' + alias)
      }
      hosts.add(alias)
    }
  }
  const configured = routes.flatMap(r => r.match.flatMap(m => m.host))
  if (configured.sort().join() !== [...hosts].sort().join() || destination(routes, 'fliperama.fun', '/') !== 302) {
    throw Error('Hosts do Caddy divergentes do DNS')
  }
  for (const host of hosts) {
    if (destination(routes, host, webhook, 'POST') !== (host === receiver ? 'bot:8080' : 404) ||
        (receiver === botHost && destination(routes, host, webhook) !== 404) ||
        ['/internal/launch', '/internal/stats', '/internal/messages'].some(p =>
          ['GET', 'POST'].some(method => destination(routes, host, p, method) !== 404))) {
      throw Error('Webhook ou API interna exposta em ' + host)
    }
  }
  return { names, caddy: proxy.image }
}
