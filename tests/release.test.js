import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareRelease } from '../tools/ci.mjs'
import { operational, pinnedFiles, planRelease } from '../infra/terraform/dns/release.mjs'
import { pushImages, tagReleaseImages } from '../tools/images.mjs'

const prefix = 'ghcr.io/vcaldo/fliperama'
const sha = 'a'.repeat(40)
const version = 'v1.2.3'
const digest = 'sha256:' + 'b'.repeat(64)
const names = ['bot', 'piruckle']
const images = Object.fromEntries(names.map(name => [name, prefix + '/' + name + '@' + digest]))
const config = JSON.stringify({ services: { bot: { build: {} }, piruckle: { build: {} }, proxy: { image: 'caddy:2' } } })

test('CI publica todos os builds apenas com o SHA completo', () => {
  pushImages(names, prefix, sha, (args, input) => {
    assert.deepEqual(args.slice(-4), ['build', '--push', ...names])
    const { services } = JSON.parse(input)
    assert.deepEqual(Object.keys(services), names)
    for (const name of names) assert.equal(services[name].image, prefix + '/' + name + ':' + sha)
  })
})

function git(...args) {
  switch (args.join(' ')) {
    case 'cat-file -t ' + sha: return 'commit'
    case 'merge-base --is-ancestor ' + sha + ' origin/main': return ''
    case 'tag --list ' + version: return ''
    case 'rev-parse refs/tags/' + version: return sha
    case 'show ' + sha + ':compose.yaml': return 'compose do commit'
    default: assert.fail(args.join(' '))
  }
}

test('release lê os serviços do commit e resolve digests sem build', () => {
  const inspected = []
  const manifest = prepareRelease(prefix, version, sha, { repository: git, run(args, input) {
    if (args.includes('config')) {
      assert.equal(input, 'compose do commit')
      return config
    }
    assert.deepEqual(args.slice(0, 3), ['buildx', 'imagetools', 'inspect'])
    inspected.push(args[3])
    return digest
  } })
  assert.deepEqual(inspected, names.map(name => prefix + '/' + name + ':' + sha))
  assert.deepEqual(manifest, { version, sha, images })
})

test('release recusa versão, SHA, histórico ou tag inválidos e lista todas as imagens pendentes', () => {
  assert.throws(() => prepareRelease(prefix, 'v1;id', sha, { repository: git }), /versão/)
  assert.throws(() => prepareRelease(prefix, version, 'abc', { repository: git }), /SHA/)
  assert.throws(() => prepareRelease(prefix, version, sha, { repository(...args) {
    if (args[0] === 'merge-base') throw Error()
    return git(...args)
  } }), /fora da main/)
  assert.throws(() => prepareRelease(prefix, version, sha, { repository: (...args) =>
    args[0] === 'tag' ? version : git(...args) }), /já existe/)
  assert.throws(() => prepareRelease(prefix, version, sha, { repository: git, run(args) {
    if (args.includes('config')) return config
    if (args[3].includes('/piruckle:')) throw Error('404')
    return 'sha256:abc'
  } }), /pendentes.*bot, piruckle/)
})

test('tags de release existente exigem o SHA da tag Git e o manifesto publicado', () => {
  const options = {
    repository: git,
    run: args => args.includes('config') ? config : digest,
    readPublished: () => ({ version, sha, images }),
  }
  assert.deepEqual(prepareRelease(prefix, version, sha, options), { version, sha, images })
  assert.throws(() => prepareRelease(prefix, version, sha, {
    ...options, repository: (...args) => args[0] === 'rev-parse' ? 'f'.repeat(40) : git(...args),
  }), /SHA diferente/)
  assert.throws(() => prepareRelease(prefix, version, sha, {
    ...options, readPublished: () => ({ version, sha, images: { ...images, bot: 'divergente' } }),
  }), /manifesto publicado/)
})

function missingTag(tag) {
  throw Object.assign(Error('ausente'), { stderr: 'ERROR: ' + tag + ': not found\n' })
}

test('a versão copia cada digest sem rebuild, confere o resultado e permite repetir sem escrever', () => {
  const tags = new Map()
  const writes = []
  function run(args) {
    assert.deepEqual(args.slice(0, 2), ['buildx', 'imagetools'])
    if (args[2] === 'inspect') return tags.get(args[3]) ?? missingTag(args[3])
    assert.deepEqual(args.slice(2, 5), ['create', '--prefer-index=false', '--tag'])
    const [, , , , , tag, source] = args
    writes.push([tag, source])
    tags.set(tag, source.split('@')[1])
  }
  const manifest = { version, sha, images }
  tagReleaseImages(manifest, run)
  tagReleaseImages(manifest, run)
  assert.deepEqual(writes, names.map(name => [prefix + '/' + name + ':' + version, images[name]]))
  assert.throws(() => tagReleaseImages({ ...manifest, version: 'latest' }, run), /inválida/)
})

test('conflito no último serviço ou erro do registro impede qualquer escrita', () => {
  for (const conflict of [true, false]) {
    assert.throws(() => tagReleaseImages({ version, images }, args => {
      assert.equal(args[2], 'inspect')
      if (args[3].includes('/bot:')) missingTag(args[3])
      if (conflict) return 'sha256:' + 'd'.repeat(64)
      throw Object.assign(Error('acesso negado'), { stderr: 'unauthorized' })
    }), conflict ? /outra imagem.*piruckle/ : /acesso negado/)
  }
})

test('recusa digest divergente após a criação da tag', () => {
  let created = false
  assert.throws(() => tagReleaseImages({ version, images }, args => {
    if (args[2] === 'create') created = true
    if (!created) missingTag(args[3])
    return 'sha256:' + 'd'.repeat(64)
  }), /Digest divergente/)
})

function fixture(tag = version) {
  const request = { games: {}, legacy: { hugatto: 'hugatto' } }
  const release = { tag_name: tag, draft: false, prerelease: false, published_at: '2026-01-01',
    assets: [{ id: 7, name: 'manifest.json' }] }
  const manifest = { version: tag, sha, images: {} }
  const paths = []
  function api(path, binary) {
    paths.push(path)
    if (path === 'releases/latest' || path === 'releases/tags/' + tag) return release
    if (path === 'git/ref/tags/' + tag) return { object: { type: 'commit', sha } }
    assert.equal(path, 'releases/assets/7')
    assert.equal(binary, true)
    return manifest
  }

  const model = { services: {}, volumes: {} }
  const routes = []
  const caddy = { apps: { http: { servers: { main: { listen: [':443'], routes } } } } }
  const site = (host, children) => ({
    match: [{ host }], handle: [{ handler: 'subroute', routes: [...children, {
      handle: [{ handler: 'static_response', status_code: 404 }],
    }] }],
  })
  routes.push(site(['fliperama.fun'], [{ match: [{ path: ['/'] }],
    handle: [{ handler: 'static_response', status_code: 302 }] }]))
  model.services.caddy = {
    image: 'caddy:2.11.9-alpine@' + digest, volumes: [{ type: 'volume', target: '/data' }],
    ports: ['80/tcp', '443/tcp'].map(port => {
      const [published, protocol] = port.split('/')
      return { published, protocol }
    }),
  }
  function service(name, environment) {
    model.services[name] = { build: {}, environment, healthcheck: {}, volumes: [{ source: name, target: '/data' }] }
    model.volumes[name] = { external: true, name: 'test_' + name }
    manifest.images[name] = prefix + '/' + name + '@' + digest
  }
  const historical = ['v1.1.0', 'v1.1.1'].includes(tag)
  const bot = { TELEGRAM_ORIGIN: historical ? 'https://hugatto.dibre.fun' : 'https://bot.fliperama.fun',
    TELEGRAM_BOT_USERNAME: 'fliperamagamesbot',
    TELEGRAM_REMOTE_GAMES: '', TELEGRAM_BOT_TOKEN: 'never-forward-this' }
  service('bot', bot)
  const proxy = (match, upstream) => ({ match: [match], handle: [{
    handler: 'reverse_proxy', upstreams: [{ dial: upstream + ':8080' }],
  }] })
  function add(name) {
    const host = name + '.fliperama.fun'
    const old = name === 'hugatto'
    service(name, { [name.toUpperCase() + '_ORIGIN']: 'https://' + host })
    bot.TELEGRAM_REMOTE_GAMES += ',' + name + '=http://' + name + ':8080'
    request.games[name] = { name, service: name, path: '/games/' + name + '/telegram' }
    const handlers = [proxy({ path: ['/games/' + name + '/*', '/healthz'] }, name)]
    if (old && historical) handlers.push(proxy({ host: ['hugatto.dibre.fun'], path: ['/api/telegram/webhook'] }, 'bot'))
    routes.push(site([host, ...(old ? ['hugatto.dibre.fun'] : [])], handlers))
  }
  add('hugatto')
  if (tag !== 'v1.1.0') routes.push(site(['bot.fliperama.fun'], historical ? [] : [
    proxy({ path: ['/api/telegram/webhook'], method: ['POST'] }, 'bot'),
  ]))
  const read = (commit, path) => {
    assert.equal(commit, sha)
    return 'pinned ' + path
  }
  return { request, release, manifest, paths, api, read, model, routes, add, inspect: () => ({ model, caddy }) }
}

test('última estável e versão explícita produzem o mesmo plano e o apply não resolve a versão outra vez', async () => {
  const f = fixture()
  const pin = await planRelease(f.request, f)
  assert.equal(f.paths[0], 'releases/latest')
  assert.deepEqual(pin.images, f.manifest.images)
  assert.ok(!JSON.stringify(pin).includes('never-forward-this'))
  f.paths.length = 0
  assert.deepEqual(await planRelease({ ...f.request, version }, f), pin)
  assert.equal(f.paths[0], 'releases/tags/' + version)
  f.release.tag_name = 'v9.0.0'
  f.paths.length = 0
  assert.deepEqual(Object.keys(await pinnedFiles(pin, f.read)), operational)
  assert.deepEqual(f.paths, [])
  await assert.rejects(pinnedFiles(pin, () => 'working tree'), /diverge do plano/)
})

test('recusa release, tag ou manifesto incompatível antes de entregar qualquer plano ao servidor', async () => {
  for (const change of [
    f => { f.release.draft = true },
    f => { f.release.prerelease = true },
    f => { f.release.published_at = null },
    f => { f.release.tag_name = 'v2.0.0' },
    f => { f.release.assets = [] },
    f => { f.release.assets.push(f.release.assets[0]) },
    f => { const api = f.api; f.api = path => path.startsWith('git/') ? { object: { type: 'tag', sha } } : api(path) },
    f => { const api = f.api; f.api = path => path.startsWith('git/') ? { object: { type: 'commit', sha: 'abc' } } : api(path) },
    f => { f.manifest.version = 'v0.0.1' },
    f => { f.manifest.sha = 'e'.repeat(40) },
    f => { delete f.manifest.images.bot },
    f => { f.manifest.images.extra = images.bot },
    f => { f.manifest.images.bot = images.piruckle },
    f => { f.manifest.images.bot = 'outro.invalid/bot@' + digest },
    f => { f.manifest.images.bot = prefix + '/bot:' + sha },
    f => { f.manifest.images.bot = images.bot.slice(0, -1) },
  ]) {
    const f = fixture()
    change(f)
    await assert.rejects(planRelease({ ...f.request, version }, f))
  }
})

test('só a reversão explícita aceita o receptor histórico com ou sem o host preparado', async () => {
  for (const tag of ['v1.1.0', 'v1.1.1']) {
    const f = fixture(tag)
    await assert.rejects(planRelease(f.request, f))
    const pin = await planRelease({ ...f.request, version: tag }, f)
    assert.equal(pin.version, tag)
    f.model.services.bot.environment.TELEGRAM_ORIGIN = 'https://bot.fliperama.fun'
    await assert.rejects(planRelease({ ...f.request, version: tag }, f), /Webhook/)
  }
})

test('só o POST exato no host dedicado pode chegar ao bot', async () => {
  for (const path of ['/', '/healthz', '/games/hugatto/', '/api/telegram/session', '/api/telegram/webhook',
    '/internal/launch', '/internal/stats', '/internal/messages']) {
    const f = fixture()
    f.routes[2].handle[0].routes.unshift({
      match: [{ path: [path] }],
      handle: [{ handler: 'reverse_proxy', upstreams: [{ dial: 'bot:8080' }] }],
    })
    await assert.rejects(planRelease(f.request, f), /host do bot|Webhook ou API/)
  }
  const missing = fixture()
  missing.routes.pop()
  await assert.rejects(planRelease(missing.request, missing), /host do bot/)
  for (const change of [
    f => { f.routes[2].handle[0].routes[0].match[0].method = ['GET'] },
    f => { delete f.routes[2].handle[0].routes[0].match[0].method },
    f => { f.routes[2].handle[0].routes[0].match[0].path = ['/api/telegram/*'] },
    f => { f.routes[1].handle[0].routes.unshift(f.routes[2].handle[0].routes[0]) },
    f => { f.model.services.bot.environment.TELEGRAM_ORIGIN = 'https://hugatto.dibre.fun' },
  ]) {
    const f = fixture()
    change(f)
    await assert.rejects(planRelease(f.request, f))
  }
  const reserved = fixture()
  reserved.add('bot')
  await assert.rejects(planRelease(reserved.request, reserved))
})

test('o mapa do Submaré bloqueia o plano da revisão anterior e fixa a imagem da revisão compatível', async () => {
  const f = fixture()
  f.request.games.submare = { name: 'submare', service: 'submare', path: '/games/submare/telegram' }
  await assert.rejects(planRelease(f.request, f), /incompatíveis/)
  f.add('submare')
  const pin = await planRelease(f.request, f)
  assert.equal(pin.images.submare, prefix + '/submare@' + digest)
  assert.match(pin.html.submare, /^[a-f0-9]{64}$/)
})

test('um novo jogo exige entrada, volume exclusivo, build, imagem, origem e rota na mesma revisão', async () => {
  const f = fixture()
  f.request.games.novo = { name: 'novo', service: 'novo', path: '/games/novo/telegram' }
  await assert.rejects(planRelease(f.request, f), /incompatíveis/)
  f.add('novo')
  const pin = await planRelease(f.request, f)
  assert.equal(pin.images.novo, prefix + '/novo@' + digest)
  assert.match(pin.html.novo, /^[a-f0-9]{64}$/)
  for (const change of [
    f => { f.request.games.novo.name = 'errado' },
    f => { f.request.games.novo.path = '/' },
    f => { f.request.games.novo.service = 'hugatto' },
    f => { f.model.volumes.novo.name = f.model.volumes.bot.name },
    f => { f.model.services.novo.ports = [{ published: '8099' }] },
    f => { f.model.services.novo.environment.NOVO_ORIGIN = 'https://exemplo.org' },
    f => { f.model.services.caddy.image = 'caddy:2' },
    f => { f.routes.at(-1).handle[0].routes[0].handle[0].upstreams[0].dial = 'hugatto:8080' },
    f => { f.routes.at(-1).handle[0].routes[0].match[0].path.push('/internal/*') },
    f => { f.routes[2].handle[0].routes[0].handle[0].upstreams[0].dial = 'hugatto:8080' },
    f => { delete f.model.services.novo.build },
    f => { delete f.manifest.images.novo },
  ]) {
    const bad = fixture()
    bad.add('novo')
    change(bad)
    await assert.rejects(planRelease(bad.request, bad))
  }
})
