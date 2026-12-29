import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareRelease } from '../tools/ci.mjs'
import { deploy } from '../tools/deploy.mjs'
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

function fixture() {
  const release = { tag_name: version, draft: false, prerelease: false, published_at: '2026-01-01',
    assets: [{ id: 7, name: 'manifest.json' }] }
  const manifest = { version, sha, images: { ...images } }
  const calls = []
  const paths = []
  function api(path, binary) {
    paths.push(path)
    if (path === 'releases/latest' || path === 'releases/tags/' + version) return release
    if (path === 'git/ref/tags/' + version) return { object: { type: 'commit', sha } }
    assert.equal(path, 'releases/assets/7')
    assert.equal(binary, true)
    return manifest
  }
  function run(args, input) {
    if (args.includes('config')) return config
    calls.push({ args, input })
  }
  return { release, manifest, calls, paths, api, run }
}

test('deploy padrão e rollback explícito baixam tudo antes do único up em produção', async () => {
  for (const requested of [undefined, version]) {
    const f = fixture()
    await deploy(requested, f)
    assert.equal(f.paths[0], requested ? 'releases/tags/' + version : 'releases/latest')
    assert.deepEqual(f.calls.map(call => call.args), [
      ['pull', images.bot], ['pull', images.piruckle],
      ['compose', '-p', 'fliperama', '-f', 'compose.yaml', '-f', 'compose.prod.yaml', '-f', '-',
        'up', '-d', '--no-build', '--pull', 'never', '--no-deps', '--wait', ...names],
    ])
    assert.deepEqual(JSON.parse(f.calls[2].input), {
      services: { bot: { image: images.bot }, piruckle: { image: images.piruckle } },
    })
  }
})

test('deploy recusa releases e manifestos incompatíveis antes de baixar qualquer imagem', async () => {
  for (const change of [
    f => { f.release.draft = true },
    f => { f.release.prerelease = true },
    f => { f.release.tag_name = 'v2.0.0' },
    f => { f.release.assets = [] },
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
    await assert.rejects(deploy(version, f))
    assert.deepEqual(f.calls, [])
  }
})

test('falha no último pull impede o up e falha no up chega ao operador', async () => {
  for (const failure of [images.piruckle, 'up']) {
    const f = fixture()
    await assert.rejects(deploy(version, { api: f.api, run(args, input) {
      const result = f.run(args, input)
      if (args.includes(failure)) throw Error('falha simulada')
      return result
    } }), failure === 'up' ? /atualizar/ : /baixar piruckle/)
    assert.equal(f.calls.length, failure === 'up' ? 3 : 2)
  }
})
