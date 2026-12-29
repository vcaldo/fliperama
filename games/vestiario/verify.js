import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, relative, sep } from 'node:path'

const site = new URL('/games/vestiario/', process.argv[2] ?? 'https://vestiario.fliperama.fun')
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

let total = 0
for await (const path of files(root)) {
  const filename = relative(root, path).split(sep).join('/')
  const url = new URL(filename === 'index.html' ? './' : filename, site)
  const response = await fetch(url, options())
  assert.equal(response.status, 200, filename)
  const local = await readFile(path)
  assert.ok(local.equals(Buffer.from(await response.arrayBuffer())), 'Arquivo divergente: ' + filename)
  total++
}
const launch = await fetch(new URL('telegram', site), options())
assert.equal(launch.status, 200, 'Entrada do Telegram')
assert.match(launch.headers.get('cache-control') || '', /no-store/)
assert.match(launch.headers.get('content-security-policy') || '', /frame-ancestors 'none'/)
assert.ok((await readFile(join(root, 'index.html'))).equals(Buffer.from(await launch.arrayBuffer())))
for (const name of ['Dockerfile', 'compose.yaml', 'README.md', 'server/server.js', 'server/telegram.js',
  'games/vestiario/public/index.html', 'games/vestiario/telegram.js', '.env',
  'data/vestiario/scores.sqlite', 'scores.sqlite', 'data/telegram.sqlite', 'telegram.sqlite', 'package.json']) {
  for (const base of [site, site.origin]) {
    const response = await fetch(new URL(name, base), { ...options(), method: 'HEAD' })
    assert.equal(response.status, 404, name)
  }
}
const ranking = await fetch(new URL('api/telegram/scores', site), options())
// A local server without the bot's credentials has no Telegram routes.
assert.ok(ranking.status === 401 || (site.protocol === 'http:' && ranking.status === 404), 'Ranking sem sessão do Telegram')
assert.match(ranking.headers.get('cache-control') || '', /no-store/)
assert.equal((await fetch(new URL('api/scores', site), options())).status, 404, 'Ranking fora do Telegram')
console.log(`${site.href} — ${total} arquivos idênticos. Banco e configuração privados. Ranking fechado para quem não veio do Telegram.`)
