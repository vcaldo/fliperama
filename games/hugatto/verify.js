import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, relative, sep } from 'node:path'
import { playerName, validScore, TOP } from './public/js/score-rules.js'
import { skinById } from './public/js/skins.js'

const site = new URL('/games/hugatto/', process.argv[2] ?? 'https://hugatto.fliperama.fun')
const options = () => ({ signal: AbortSignal.timeout(10000), redirect: 'error' })
const root = fileURLToPath(new URL('./public/', import.meta.url))

async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isFile()) yield path
    if (entry.isDirectory()) yield* files(path)
  }
}

if (site.protocol === 'https:') {
  const insecure = new URL(site)
  insecure.protocol = 'http:'
  const redirect = await fetch(insecure, { ...options(), method: 'HEAD', redirect: 'manual' })
  assert.equal(redirect.headers.get('location'), site.href)
  assert.ok([301, 302, 307, 308].includes(redirect.status))
}

const local = site.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(site.hostname)
const dev = local && (await fetch(site, options())).headers.get('x-fliperama-game') === 'hugatto'
const entry = dev ? join(root, '..', 'game.html') : join(root, 'index.html')
let total = 0
for await (const path of files(root)) {
  const filename = relative(root, path).split(sep).join('/')
  const url = new URL(filename === 'index.html' ? './' : filename, site)
  const response = await fetch(url, options())
  assert.equal(response.status, 200, filename)
  const expected = await readFile(filename === 'index.html' ? entry : path)
  assert.ok(expected.equals(Buffer.from(await response.arrayBuffer())), 'Arquivo divergente: ' + filename)
  total++
}
const launch = await fetch(new URL('telegram', site), options())
assert.equal(launch.status, 200, 'Entrada do Telegram')
assert.match(launch.headers.get('cache-control') || '', /no-store/)
assert.match(launch.headers.get('content-security-policy') || '', /frame-ancestors 'none'/)
assert.ok((await readFile(entry)).equals(Buffer.from(await launch.arrayBuffer())))
for (const name of ['game.html', 'Dockerfile', 'compose.yaml', 'README.md', 'server/server.js', 'server/telegram.js',
  'games/hugatto/public/index.html', 'games/hugatto/telegram.js', '.env',
  'data/scores.sqlite', 'scores.sqlite', 'data/telegram.sqlite', 'telegram.sqlite', 'package.json']) {
  for (const base of [site, site.origin]) {
    const response = await fetch(new URL(name, base), { ...options(), method: 'HEAD' })
    assert.equal(response.status, 404, name)
  }
}
const response = await fetch(new URL('api/scores', site), options())
assert.equal(response.status, 200, 'API do placar')
assert.match(response.headers.get('cache-control') || '', /no-store/)
const { scores } = await response.json()
assert.ok(Array.isArray(scores) && scores.length <= TOP)
for (const [i, row] of scores.entries()) {
  assert.ok(playerName(row.name) && validScore(row.score))
  assert.ok(row.skin === undefined || skinById(row.skin))
  assert.ok(i === 0 || scores[i - 1].score >= row.score)
}
console.log(`${site.href} — ${total} arquivos idênticos. Banco e configuração privados. Ranking verificado sem enviar partidas.`)
