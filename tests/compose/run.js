import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pinnedFiles, planRelease } from '../../infra/terraform/dns/release.mjs'
import { buildServices, pushImages, resolveImages, tagReleaseImages } from '../../tools/images.mjs'
import { destinations, verifyAssets, verifyLaunch } from './launch.js'

const project = 'ensaio-' + randomUUID()
const games = Object.keys(destinations)
const services = ['bot', ...games]
const legacy = { hugatto: 'hugatto', frisbee: 'tabelinha', piruckle: 'piruckle', vestiario: 'vestiario' }
const oldHost = game => legacy[destinations[game].id] && legacy[destinations[game].id] + '.dibre.fun'
const shortName = game => game.replaceAll('-', '_')
const variables = services.map(name => shortName(name).toUpperCase() + '_')
const tmp = mkdtempSync(join(tmpdir(), project))
const env = { ...process.env }
for (const key of Object.keys(env)) {
  if (/^(COMPOSE|TELEGRAM|FLIPERAMA|LINODE|TF_|GH_TOKEN|GITHUB_TOKEN)/i.test(key) ||
      variables.some(prefix => key.toUpperCase().startsWith(prefix))) delete env[key]
}
env.COMPOSE_PROJECT_NAME = project
const overrides = {}
const testImages = []
for (const service of services) {
  const key = shortName(service).toUpperCase()
  env[key + '_PORT'] = '0'
  env[key + '_DATA_VOLUME'] = project + '_' + service
  const image = project + '-' + service + ':local'
  testImages.push(project + '-' + service, image)
  overrides[service] = { image, ports: ['127.0.0.1:0:8080'] }
  if (service !== 'piruckle') Object.assign(overrides[service], {
    environment: { NODE_OPTIONS: '--import=/mock.mjs' },
    volumes: ['./tests/compose/mock.mjs:/mock.mjs:ro'],
  })
}
const devEnv = { ...env }
Object.assign(env, {
  TELEGRAM_BOT_TOKEN: '999:fake', TELEGRAM_WEBHOOK_SECRET: 'fake-secret',
  PIRUCKLE_INTERNAL_SECRET: 'only-for-docker-tests'.repeat(2),
  PIRUCKLE_SOURCE_USER_ID: '100', PIRUCKLE_SOURCE_CHAT_ID: '-555555',
})
const caddy = join(tmp, 'Caddyfile')
writeFileSync(caddy, readFileSync('Caddyfile.fliperama', 'utf8')
  .replace(/^[a-z0-9., -]+(?= \{$)/gm, line => line.split(', ').map(host => 'http://' + host).join(', ')))
overrides.caddy = {
  image: readFileSync('compose.prod.yaml', 'utf8').match(/image: (caddy:\S+@sha256:[0-9a-f]{64})/)[1],
  ports: ['127.0.0.1:0:80'],
  volumes: [caddy + ':/etc/caddy/Caddyfile:ro'],
}
overrides.registry = {
  image: 'registry:2', ports: ['127.0.0.1:0:5000'],
  tmpfs: ['/var/lib/registry'],
}
const extra = join(tmp, 'test.json')
writeFileSync(extra, JSON.stringify({ services: overrides }))
const run = (args, input, stderr = 'inherit') => execFileSync('docker', args, {
  env, input, encoding: 'utf8', stdio: ['pipe', 'pipe', stderr],
}).trim()
const docker = (...args) => run(args)
const compose = (files, ...args) => docker('compose', '--env-file', '.env.example', '-p', project,
  '-f', 'compose.yaml', ...files.flatMap(file => ['-f', file]), ...args)
const local = (...args) => compose([extra], ...args)
const port = (service, internal = 8080) => Number(local('port', service, String(internal)).split(':').pop())
async function deployLocal() {
  const prefix = '127.0.0.1:' + port('registry', 5000) + '/' + project
  const sha = 'a'.repeat(40)
  const version = 'v1.0.0'
  const names = buildServices(readFileSync('compose.yaml'), run)
  assert.deepEqual(names, [...services].sort())
  testImages.push(...names.map(name => prefix + '/' + name + ':' + sha))
  pushImages(names, prefix, sha, run)
  const manifest = resolveImages(names, prefix, version, sha, run)
  tagReleaseImages(manifest, run)
  for (const name of names) {
    for (const tag of [sha, version]) {
      const image = prefix + '/' + name
      const digest = docker('buildx', 'imagetools', 'inspect', image + ':' + tag, '--format', '{{.Manifest.Digest}}')
      assert.equal(image + '@' + digest, manifest.images[name])
    }
  }
  const responses = {
    'releases/latest': { tag_name: version, draft: false, prerelease: false, published_at: '2026-01-01',
      assets: [{ name: 'manifest.json', id: 1 }] },
    ['git/ref/tags/' + version]: { object: { type: 'commit', sha } },
    'releases/assets/1': manifest,
  }
  const topology = { games: {}, legacy }
  for (const [service, { id, mount }] of Object.entries(destinations)) {
    topology.games[id] = { name: service, service, path: mount ? mount + '/telegram' : '/' }
  }
  const read = (commit, path) => {
    assert.equal(commit, sha)
    return readFileSync(path, 'utf8')
  }
  const pin = await planRelease(topology, { prefix, read, api: path => responses[path] })
  const files = await pinnedFiles(pin, read)
  const fake = Object.fromEntries(Object.entries(env).filter(([key]) =>
    key.startsWith('TELEGRAM_') || variables.some(prefix => key.startsWith(prefix))))
  const windows = process.platform === 'win32'
  execFileSync(windows ? 'wsl' : 'python3', [
    ...(windows ? ['--exec', 'python3'] : []), '-B', 'tests/compose/rehearse.py',
  ], {
    env, stdio: ['pipe', 'inherit', 'inherit'],
    input: JSON.stringify({ project, pin, files, fake, server: '127.0.0.1' }),
  })
  for (const name of names) {
    assert.equal(docker('inspect', '--format', '{{.Config.Image}}', local('ps', '-q', name)), manifest.images[name])
  }
}
let proxy
function http(game, path, body, headers = {}, target = proxy) {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port: target, path, method: body ? 'POST' : 'GET',
      headers: { Host: game + '.fliperama.fun', 'Content-Type': 'application/json', ...headers } }, res => {
      let text = ''
      res.setEncoding('utf8')
      res.on('data', chunk => { text += chunk })
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }))
    })
    req.on('error', reject)
    req.end(JSON.stringify(body))
  })
}
const webhook = '/api/telegram/webhook'
async function verifyDev() {
  const make = target => execFileSync('make', [target], {
    env: devEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  })
  const urls = make('dev-up')
  const status = make('dev-status')
  for (const service of services) {
    const direct = port(service)
    const address = '127.0.0.1:' + direct
    const row = status.split('\n').find(line => line.includes(address + '->8080'))
    assert.ok(row?.includes(service) && /\bhealthy\b/.test(row), service + ' — estado ou porta incorretos')
    const get = path => http(service, path, undefined, { Host: address }, direct)
    const health = await get('/healthz')
    assert.equal(health.status, 200)
    assert.equal(JSON.parse(health.text).ok, true)
    if (service === 'bot') {
      const disabled = await get(webhook)
      assert.equal(disabled.status, 404)
      assert.match(disabled.text, /Telegram indisponível/)
    } else {
      const root = 'games/' + destinations[service].id + '/'
      const name = {
        hugatto: 'Hugatto', piruckle: 'Piruckle', vestiario: 'Um Dia no Vestiário', tabelinha: 'Tabelinha', submare: 'Submaré',
      }[service]
      const link = name + '  http://' + address + '/' + root
      assert.ok(urls.includes(link), service + ' — URL incorreta em dev-up')
      assert.ok(status.includes(link), service + ' — URL incorreta em dev-status')
      const page = await get('/' + root)
      const session = await get('/' + root + 'api/telegram/session')
      assert.deepEqual(JSON.parse(session.text), { name: 'dev' })
      assert.equal(page.status, 200, service)
      assert.ok(page.text === readFileSync(root + 'game.html', 'utf8'), service + ' — HTML incorreto')
    }
    local('exec', '-T', service, 'touch', '/data/' + project + '-' + service)
  }
  make('dev-down')
  assert.equal(local('ps', '--all', '-q', ...services), '')
  compose(['compose.override.yaml'], 'up', '-d', '--wait')
  for (const service of services) local('exec', '-T', service, 'test', '-f', '/data/' + project + '-' + service)
  compose(['compose.override.yaml'], 'down', '--volumes')
  console.log('make dev-up sem credenciais, URLs, saúde, identidade dev e persistência após dev-down OK')
}

const auth = { 'X-Telegram-Bot-Api-Secret-Token': env.TELEGRAM_WEBHOOK_SECRET }
const update = async data => assert.equal((await http('bot', webhook, data, auth)).status, 200)
const cookies = {}
let id = 0
const commands = {}
function calls(game) {
  return local('exec', '-T', game === 'piruckle' ? 'bot' : game, 'cat', '/tmp/calls').split('\n').map(line => JSON.parse(line))
}

async function verifyRouting() {
  proxy = port('caddy', 80)
  const home = await http('', '/', undefined, { Host: 'fliperama.fun' })
  assert.equal(home.status, 302)
  assert.equal(home.headers.location, 'https://t.me/fliperamagamesbot')
  assert.equal((await http('', webhook, {}, { ...auth, Host: 'fliperama.fun' })).status, 404)
  for (const path of ['/', '/healthz', '/games/hugatto/', '/api/telegram/session',
    '/internal/launch', '/internal/stats', '/internal/messages', webhook + '/']) {
    assert.equal((await http('bot', path)).status, 404)
    assert.equal((await http('bot', path, {}, auth)).status, 404)
  }
  assert.equal((await http('bot', webhook)).status, 404)
  assert.equal((await http('bot', webhook, {})).status, 403)
  const directBot = port('bot')
  assert.equal((await http('bot', webhook, {}, {}, directBot)).status, 403)
  const registration = JSON.parse(local('exec', '-T', 'bot', 'node', 'tools/telegram-webhook.js', 'set'))
  assert.equal(registration.url, 'https://bot.fliperama.fun' + webhook)
  assert.equal(registration.ip_address, '192.0.2.1')
  assert.equal(registration.last_error_message, undefined)
  assert.deepEqual(registration.allowed_updates, ['message', 'callback_query'])
  assert.equal(registration.pending_update_count, 2)
  for (const game of games) {
    for (const Host of [game + '.fliperama.fun', oldHost(game)].filter(Boolean)) {
      assert.equal((await http(game, '/healthz', undefined, { Host })).status, 200)
      const { id, mount } = destinations[game]
      if (['piruckle', 'vestiario', 'submare'].includes(game)) {
        assert.equal((await http(game, '/', undefined, { Host })).headers.location, mount + '/')
      }
      const routes = new Set([mount + '/', '/games/' + id + '/', mount + '/index.html', mount + '/telegram'])
      if (game === 'hugatto') for (const alias of ['/', '/telegram', '/index.html']) routes.add(alias)
      if (game === 'tabelinha') routes.delete('/telegram')
      for (const path of routes) {
        const page = await http(game, path, undefined, { Host })
        assert.equal(page.status, 200, Host + path)
        assert.ok(page.text === readFileSync('games/' + id + '/public/index.html', 'utf8'))
      }
      const action = game === 'piruckle' ? '/api/guesses' : '/api/telegram/scores'
      for (const prefix of new Set([mount, '/games/' + id, ...(game === 'hugatto' ? [''] : [])])) {
        assert.equal((await http(game, prefix + action, {}, { Host })).status, 401)
        if (game === 'hugatto') assert.equal((await http(game, prefix + '/api/scores', {}, { Host })).status, 401)
      }
      for (const path of ['/internal/launch', '/internal/stats', '/internal/messages']) {
        assert.equal((await http(game, path, {}, { Host })).status, 404)
      }
      assert.equal((await http(game, webhook, {}, { ...auth, Host })).status, 404)
      assert.equal((await http(game, webhook, {}, { ...auth, Host }, directBot)).status, 404)
    }
    const direct = port(game)
    const endpoint = game === 'piruckle' ? '/internal/launch' : webhook
    assert.equal((await http(game, endpoint, {}, {}, direct)).status, 403)
  }
  assert.equal((await http('hugatto', '/telegram')).status, 200)
  assert.match((await http('hugatto', '/games/frisbee/')).text, /<title>Tabelinha/)
  assert.match((await http('tabelinha', '/')).text, /<title>Tabelinha/)
  for (const asset of ['/js/main.js', '/mensagens.json']) assert.equal((await http('tabelinha', asset)).status, 200)
  for (const asset of ['js/dive.js', 'js/renderer.js', 'js/bay.js', 'js/hud.js', 'js/sprites.js',
    'assets/logo.png', 'assets/icone.png', 'assets/jersey-10.woff2']) {
    const response = await http('submare', '/games/submare/' + asset)
    assert.equal(response.status, 200, asset)
    if (asset.endsWith('.js')) {
      assert.match(response.headers['content-type'], /^(text|application)\/javascript\b/i)
      assert.ok(response.text === readFileSync('games/submare/public/' + asset, 'utf8'), asset)
    }
  }
  const mp3 = readFileSync('games/submare/public/sounds/fireTorpedo.mp3')
  const sound = await http('submare', '/games/submare/sounds/fireTorpedo.mp3?v=2', undefined, { Range: 'bytes=0-63' })
  assert.equal(sound.status, 206)
  assert.equal(sound.headers['content-type'], 'audio/mpeg')
  assert.equal(sound.headers['content-range'], 'bytes 0-63/' + mp3.length)
  assert.equal(sound.headers['content-length'], '64')
  for (const path of ['game.html', 'docs/demo.gif', 'tests/dive.test.js', 'api/telegram/webhook']) {
    assert.equal((await http('submare', '/games/submare/' + path)).status, 404, path)
  }
  for (const path of ['docs', 'tests', 'README.md']) {
    local('exec', '-T', 'submare', 'test', '!', '-e', '/srv/fliperama/games/submare/' + path)
  }
  assert.equal((await http('hugatto', '/', undefined, {}, port('bot'))).status, 404)
}
async function play(game) {
  commands[game] = { update_id: ++id, message: { text: '/' + shortName(game) + '@fliperamagamesbot', chat: { type: 'group', id: -1 } } }
  await update(commands[game])
  await update({ update_id: ++id, callback_query: { id: String(id), game_short_name: shortName(game), from: { id: 101, first_name: 'Teste' } } })
  const [send, answer] = calls(game).slice(-2)
  assert.equal(send.method, 'sendGame')
  assert.equal(send.game_short_name, shortName(game))
  assert.equal(answer.method, 'answerCallbackQuery')
  assert.equal(answer.callback_query_id, String(id))
  const { origin, code } = await verifyLaunch(game, answer.url, http)
  const path = destinations[game].mount + '/api/telegram/session'
  const exchange = () => http(game, path, { code }, { Origin: origin })
  const old = oldHost(game)
  if (old) {
    assert.equal((await http(game, path, { code }, { Host: old, Origin: origin })).status, 403)
    assert.equal((await http(game, path, { code }, { Origin: 'https://' + old })).status, 403)
  }
  const response = await exchange()
  assert.equal(response.status, 200, game + ' — falha ao iniciar sessão pelo Telegram')
  cookies[game] = { Cookie: response.headers['set-cookie'][0].split(';')[0] }
  const url = new URL(answer.url)
  const page = await http(game, url.pathname, undefined, cookies[game])
  assert.equal(page.status, 200)
  assert.ok(page.text === readFileSync('games/' + destinations[game].id + '/game.html', 'utf8'), game + ' — partida incorreta')
  await verifyAssets(game, page, url, http)
  assert.equal((await exchange()).status, 401)
  if (old) assert.equal((await http(game, path, { code }, { Host: old, Origin: 'https://' + old })).status, 401)
  console.log(game + ' — URL do Telegram, HTML, JS, CSS e sessão OK')
}
const scores = (game, body) => http(game, destinations[game].mount + '/api/telegram/scores', body, cookies[game])
let started = false
try {
  const endpoint = docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}')
  assert.match(env.DOCKER_HOST || endpoint, /^(unix|npipe):\/\//)
  assert.match(endpoint, /^(unix|npipe):\/\//)
  const bridge = JSON.parse(run(['run', '--rm', '--network', 'none', '-i', overrides.caddy.image, 'caddy',
    'adapt', '--config', '-', '--adapter', 'caddyfile', '--validate'], readFileSync('infra/terraform/dns/Caddyfile.bridge')))
  const relays = bridge.apps.http.servers.srv0.routes
  assert.deepEqual(relays.flatMap(route => route.match[0].host).sort(),
    ['hugatto.dibre.fun', 'piruckle.dibre.fun', 'tabelinha.dibre.fun', 'vestiario.dibre.fun'])
  for (const route of relays) {
    const host = route.match[0].host[0]
    const handler = route.handle[0].routes.flatMap(rule => rule.handle).find(h => h.handler === 'reverse_proxy')
    assert.equal(handler.upstreams[0].dial, '172.233.108.136:443')
    assert.equal(handler.transport.tls.server_name, host)
    assert.deepEqual(handler.headers.request.set.Host, [host])
  }
  for (const variant of ['override', 'prod']) compose(['compose.' + variant + '.yaml'], 'config', '--quiet')
  const prod = JSON.parse(compose(['compose.prod.yaml'], 'config', '--format', 'json'))
  const dev = JSON.parse(compose(['compose.override.yaml'], 'config', '--format', 'json'))
  assert.deepEqual(Object.keys(dev.services).sort(), [...services].sort())
  const model = JSON.parse(local('config', '--format', 'json'))
  assert.equal(model.name, project)
  assert.deepEqual(prod.services.bot.environment.TELEGRAM_REMOTE_GAMES.split(',').sort(),
    games.filter(game => game !== 'piruckle').map(game => shortName(game) + '=http://' + game + ':8080').sort(),
    'Destinos do bot incompatíveis com os serviços testados')
  assert.deepEqual(Object.keys(model.volumes).sort(), [...services].sort())
  for (const name of services) {
    assert.ok(!prod.services[name].ports && 'default' in prod.services[name].networks)
    assert.ok(prod.volumes[name].external)
    assert.equal(prod.services[name].environment.FLIPERAMA_DEV, '0')
    assert.equal(dev.services[name].environment.FLIPERAMA_DEV, '1')
    assert.equal(dev.volumes[name].name, project + '_dev_' + name)
    assert.notEqual(dev.volumes[name].name, prod.volumes[name].name)
    assert.equal(model.volumes[name].name, project + '_' + name)
    assert.ok(!model.volumes[name].external)
    const { ports, volumes } = dev.services[name]
    assert.equal(ports.length, 1)
    assert.equal(ports[0].host_ip, '127.0.0.1')
    assert.equal(ports[0].published, '0')
    assert.equal(volumes.find(v => v.target === '/data')?.source, name)
  }
  assert.deepEqual(Object.keys(prod.networks), ['default'])
  assert.ok(prod.volumes.caddy_data.external && prod.volumes.caddy_config.external)
  assert.deepEqual(prod.services.caddy.ports.map(p => p.published + '/' + p.protocol).sort(),
    ['443/tcp', '80/tcp'])
  started = true
  await verifyDev()
  local('up', '-d', '--build', '--wait')
  for (const service of services) local('exec', '-T', service, 'test', '!', '-e', '/data/' + project + '-' + service)
  await verifyRouting()
  for (const game of games) await play(game)
  assert.equal((await scores('hugatto', { run: 'a'.repeat(32), score: 8 })).status, 201)
  assert.equal((await scores('vestiario', { run: 'b'.repeat(32), goals: 3, conceded: 1, difficulty: 'facil' })).status, 201)
  const missed = { speed: .5, angle: .5, controls: [] }
  assert.equal((await scores('tabelinha', { launcher: 'bobeto', attempts: [missed, missed, missed] })).status, 200)
  const dive = { seed: 1, ticks: 1833, moves: [24] } // Hold down and fire until the fourth loss.
  assert.equal((await scores('submare', { ...dive, score: 10000 })).status, 400)
  const result = await scores('submare', dive)
  assert.equal(result.status, 200)
  assert.equal(JSON.parse(result.text).total, 220)
  await update({ update_id: ++id, message: { chat: { id: -555555, type: 'supergroup' }, from: { id: 100 },
    message_id: 1, date: 1762102800, text: 'zubnifo' } })
  const daily = () => http('piruckle', '/games/piruckle/api/game', undefined, cookies.piruckle)
  const before = await daily()
  assert.equal(before.status, 200)
  assert.match(before.text, /"length":7/)
  await deployLocal()
  await verifyRouting()
  for (const game of games) {
    await update(commands[game])
    const target = game === 'piruckle' ? 'bot' : game
    local('exec', '-T', target, 'test', '!', '-e', '/tmp/calls')
    if (game !== 'piruckle') {
      const session = await http(game, destinations[game].mount + '/api/telegram/session', undefined, cookies[game])
      assert.equal(JSON.parse(session.text).name, 'Teste')
    }
  }
  assert.match((await http('hugatto', '/api/scores')).text, /"score":8/)
  assert.match((await scores('vestiario')).text, /"best":3/)
  assert.match((await scores('tabelinha')).text, /"name":"Teste"/)
  assert.deepEqual(JSON.parse((await scores('submare')).text).scores, [{ position: 1, name: 'Teste', best: 220 }])
  assert.equal((await daily()).text, before.text)
  // Repeat with fresh callbacks on the images pulled by digest, after checking old sessions.
  for (const game of games) await play(game)
  assert.deepEqual(JSON.parse((await scores('submare', dive)).text).scores, [{ position: 1, name: 'Teste', best: 220 }])
  local('stop', 'bot', 'hugatto', 'tabelinha')
  // Exercise the rollback and split on actual SQLite files from the game images.
  docker('run', '--rm', '--network', 'none', '--user', '1000:1000',
    '-v', join(process.cwd(), 'tools/migrate.py') + ':/migrate.py:ro',
    ...['bot', 'hugatto', 'tabelinha'].flatMap(name => ['-v', project + '_' + name + ':/volumes/' + name + ':ro']),
    '--tmpfs', '/volumes/shared:mode=1777', 'python:3-alpine', 'sh', '-ec',
    'python /migrate.py merge; mkdir /tmp/shared /tmp/bot /tmp/hugatto /tmp/tabelinha; cp -R /volumes/shared/. /tmp/shared/; ' +
      'python -c "from migrate import *; migrate(Path(\'/tmp\'), \'split\')"')
  console.log('Compose local e produção, Caddy, webhook, sessões, recibos e dados dos jogos OK')
} finally {
  if (started) {
    local('down', '--volumes')
    compose(['compose.override.yaml'], 'down', '--volumes')
    for (const name of ['caddy_data', 'caddy_config']) {
      const volume = project + '_' + name
      if (docker('volume', 'ls', '-q').split('\n').includes(volume)) docker('volume', 'rm', volume)
    }
    for (const tag of testImages) {
      if (docker('image', 'ls', '-q', tag)) docker('image', 'rm', tag)
    }
  }
  rmSync(tmp, { recursive: true })
}
