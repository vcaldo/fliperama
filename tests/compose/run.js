import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deploy } from '../../tools/deploy.mjs'
import { buildServices, pushImages, resolveImages } from '../../tools/images.mjs'

const project = 'ensaio-' + randomUUID()
const games = ['hugatto', 'tabelinha', 'piruckle', 'vestiario']
const services = ['bot', ...games]
const tmp = mkdtempSync(join(tmpdir(), project))
const env = { ...process.env }
for (const key of Object.keys(env)) {
  if (/^(COMPOSE|TELEGRAM|BOT|FLIPERAMA|HUGATTO|TABELINHA|VESTIARIO|PIRUCKLE|PROXY_NETWORK|GH_TOKEN|GITHUB_TOKEN)/i.test(key)) delete env[key]
}
Object.assign(env, {
  COMPOSE_PROJECT_NAME: project,
  TELEGRAM_BOT_TOKEN: '999:fake', TELEGRAM_WEBHOOK_SECRET: 'fake-secret',
  PIRUCKLE_INTERNAL_SECRET: 'only-for-docker-tests'.repeat(2),
  PIRUCKLE_SOURCE_USER_ID: '100', PIRUCKLE_SOURCE_CHAT_ID: '-555555',
})
const overrides = {}
const testImages = []
for (const service of services) {
  env[service.toUpperCase() + '_PORT'] = '0'
  env[service.toUpperCase() + '_DATA_VOLUME'] = project + '_' + service
  const image = project + '-' + service + ':local'
  testImages.push(image)
  overrides[service] = { image }
  if (service !== 'piruckle') Object.assign(overrides[service], {
    environment: { NODE_OPTIONS: '--import=/mock.mjs' },
    volumes: ['./tests/compose/mock.mjs:/mock.mjs:ro'],
  })
}
const caddy = join(tmp, 'Caddyfile')
writeFileSync(caddy, readFileSync('Caddyfile.fliperama', 'utf8').replace(/^(\w+\.dibre\.fun) /gm, 'http://$1 '))
overrides.proxy = {
  image: 'caddy:2-alpine', ports: ['127.0.0.1:0:80'],
  volumes: [caddy + ':/etc/caddy/Caddyfile:ro'],
}
overrides.registry = {
  image: 'registry:2', ports: ['127.0.0.1:0:5000'],
  tmpfs: ['/var/lib/registry'],
}
const extra = join(tmp, 'test.json')
writeFileSync(extra, JSON.stringify({ services: overrides }))
const run = (args, input) => execFileSync('docker', args, {
  env, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'],
}).trim()
const docker = (...args) => run(args)
const compose = (files, ...args) => docker('compose', '--env-file', '.env.example', '-p', project,
  '-f', 'compose.yaml', ...files.flatMap(file => ['-f', file]), ...args)
const local = (...args) => compose(['compose.override.yaml', extra], ...args)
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
  const responses = {
    'releases/latest': { tag_name: version, draft: false, prerelease: false, published_at: '2026-01-01',
      assets: [{ name: 'manifest.json', id: 1 }] },
    ['git/ref/tags/' + version]: { object: { type: 'commit', sha } },
    'releases/assets/1': manifest,
  }
  await deploy(undefined, {
    prefix, run, api: path => responses[path],
    compose: ['compose', '--env-file', '.env.example', '-p', project, '-f', 'compose.yaml',
      '-f', 'compose.override.yaml', '-f', extra],
  })
  for (const name of names) {
    assert.equal(docker('inspect', '--format', '{{.Config.Image}}', local('ps', '-q', name)), manifest.images[name])
  }
}
let proxy
function http(game, path, body, headers = {}, target = proxy) {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port: target, path, method: body ? 'POST' : 'GET',
      headers: { Host: game + '.dibre.fun', 'Content-Type': 'application/json', ...headers } }, res => {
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
const auth = { 'X-Telegram-Bot-Api-Secret-Token': env.TELEGRAM_WEBHOOK_SECRET }
const update = async data => assert.equal((await http('hugatto', webhook, data, auth)).status, 200)
const paths = { hugatto: '/games/hugatto', tabelinha: '', vestiario: '/games/vestiario', piruckle: '/games/piruckle' }
const cookies = {}
let id = 0
const commands = {}
function calls(game) {
  return local('exec', '-T', game === 'piruckle' ? 'bot' : game, 'cat', '/tmp/calls').split('\n').map(line => JSON.parse(line))
}

async function verifyRouting() {
  proxy = port('proxy', 80)
  for (const game of games) {
    assert.equal((await http(game, '/healthz')).status, 200)
    assert.equal((await http(game, '/internal/launch', {})).status, 404)
    assert.equal((await http(game, webhook, {})).status, game === 'hugatto' ? 403 : 404)
    const page = await http(game, paths[game] + (game === 'tabelinha' ? '/' : '/telegram'))
    assert.equal(page.status, 200, game)
    assert.match(page.text, /<title>/i)
    const direct = port(game)
    const endpoint = game === 'piruckle' ? '/internal/launch' : webhook
    assert.equal((await http(game, endpoint, {}, {}, direct)).status, 403)
  }
  assert.equal((await http('hugatto', '/telegram')).status, 200)
  assert.match((await http('hugatto', '/games/frisbee/')).text, /<title>Tabelinha/)
  assert.match((await http('tabelinha', '/')).text, /<title>Tabelinha/)
  for (const asset of ['/js/main.js', '/mensagens.json']) assert.equal((await http('tabelinha', asset)).status, 200)
  assert.equal((await http('hugatto', '/', undefined, {}, port('bot'))).status, 404)
}
async function play(game) {
  commands[game] = { update_id: ++id, message: { text: '/' + game + '@fliperamagamesbot', chat: { type: 'group', id: -1 } } }
  await update(commands[game])
  await update({ update_id: ++id, callback_query: { id: String(id), game_short_name: game, from: { id: 101, first_name: 'Teste' } } })
  const [send, answer] = calls(game)
  assert.equal(send.method, 'sendGame')
  assert.equal(send.game_short_name, game)
  assert.equal(answer.method, 'answerCallbackQuery')
  const url = new URL(answer.url)
  assert.equal(url.origin, 'https://' + game + '.dibre.fun')
  assert.equal(url.pathname, paths[game] + (game === 'tabelinha' ? '/' : '/telegram'))
  const code = new URLSearchParams(url.hash.slice(1)).get('code')
  const path = paths[game] + '/api/telegram/session'
  const response = await http(game, path, { code })
  assert.equal(response.status, 200)
  cookies[game] = { Cookie: response.headers['set-cookie'][0].split(';')[0] }
  assert.equal((await http(game, path, { code })).status, 401)
}
const scores = (game, body) => http(game, paths[game] + '/api/telegram/scores', body, cookies[game])
let started = false
try {
  const endpoint = docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}')
  assert.match(env.DOCKER_HOST || endpoint, /^(unix|npipe):\/\//)
  assert.match(endpoint, /^(unix|npipe):\/\//)
  for (const variant of ['override', 'prod']) compose(['compose.' + variant + '.yaml'], 'config', '--quiet')
  const prod = JSON.parse(compose(['compose.prod.yaml'], 'config', '--format', 'json'))
  const model = JSON.parse(local('config', '--format', 'json'))
  assert.equal(model.name, project)
  assert.deepEqual(Object.keys(model.volumes).sort(), [...services].sort())
  for (const name of services) {
    assert.ok(!prod.services[name].ports && 'proxy' in prod.services[name].networks)
    assert.ok(prod.volumes[name].external)
    assert.equal(model.volumes[name].name, project + '_' + name)
    assert.ok(!model.volumes[name].external)
    assert.equal(model.services[name].ports[0].host_ip, '127.0.0.1')
  }
  started = true
  local('up', '-d', '--build', '--wait')
  await verifyRouting()
  for (const game of games) await play(game)
  assert.equal((await scores('hugatto', { run: 'a'.repeat(32), score: 8 })).status, 201)
  assert.equal((await scores('vestiario', { run: 'b'.repeat(32), goals: 3, conceded: 1, difficulty: 'facil' })).status, 201)
  const missed = { speed: .5, angle: .5, controls: [] }
  assert.equal((await scores('tabelinha', { launcher: 'bobeto', attempts: [missed, missed, missed] })).status, 200)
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
      const session = await http(game, paths[game] + '/api/telegram/session', undefined, cookies[game])
      assert.equal(JSON.parse(session.text).name, 'Teste')
    }
  }
  assert.match((await http('hugatto', '/api/scores')).text, /"score":8/)
  assert.match((await scores('vestiario')).text, /"best":3/)
  assert.match((await scores('tabelinha')).text, /"name":"Teste"/)
  assert.equal((await daily()).text, before.text)
  local('stop', 'bot', 'hugatto', 'tabelinha')
  // Exercise the rollback and split on actual SQLite files from the game images.
  docker('run', '--rm', '--network', 'none', '--user', '1000:1000',
    '-v', join(process.cwd(), 'tools/migrate.py') + ':/migrate.py:ro',
    ...['bot', 'hugatto', 'tabelinha'].flatMap(name => ['-v', project + '_' + name + ':/volumes/' + name + ':ro']),
    '--tmpfs', '/volumes/shared:mode=1777', 'python:3-alpine', 'sh', '-ec',
    'python /migrate.py merge; mkdir /tmp/shared /tmp/bot /tmp/hugatto /tmp/tabelinha; cp -R /volumes/shared/. /tmp/shared/; ' +
      'python -c "from migrate import *; migrate(Path(\'/tmp\'), \'split\')"')
  console.log('Compose local e produção, Caddy, webhook, sessões, recibos e dados dos quatro jogos OK')
} finally {
  if (started) {
    local('down', '--volumes')
    for (const tag of testImages) {
      if (docker('image', 'ls', '-q', tag)) docker('image', 'rm', tag)
    }
  }
  rmSync(tmp, { recursive: true })
}
