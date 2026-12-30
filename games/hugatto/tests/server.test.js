import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import sqlite from 'node-sqlite3-wasm'
import { MAX_SCORE } from '../public/js/score-rules.js'
import { SKINS } from '../public/js/skins.js'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'hugatto-'))
  const directory = join(root, 'dev')
  let child
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return
    const closed = once(child, 'close')
    child.kill()
    await closed
  }
  t.after(async () => {
    await stop()
    await rm(root, { recursive: true, force: true, maxRetries: 3 })
  })
  async function start() {
    await stop()
    child = spawn(process.execPath, ['server/server.js'], {
      windowsHide: true,
      env: { ...process.env, HOST: '127.0.0.1', PORT: '0', FLIPERAMA_SERVICE: 'hugatto', FLIPERAMA_DATA_DIR: root, FLIPERAMA_DEV: '1', NODE_ENV: 'development' },
    })
    const [line] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(8000) })
    const url = new URL('/api/scores', line.toString().match(/http:\/\/\S+/)[0])
    return {
      get: () => fetch(url),
      post: (entry, headers = {}) => fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
        body: typeof entry === 'string' ? entry : JSON.stringify({ run: crypto.randomUUID().replaceAll('-', ''), ...entry }),
      }),
      url,
    }
  }
  return { start, directory }
}

test('dois clientes compartilham um top 10 ordenado, inclusive após trocar o processo', async t => {
  const { start, directory } = await fixture(t)
  const client = await start()
  assert.deepEqual(await (await client.get()).json(), { scores: [] })
  const entries = [4, 9, 18, 30, 2, 0, 3, 5, 23, 8, 11, 6, 12, 14]
  const responses = await Promise.all(entries.map(score => client.post({ name: 'Piloto ' + score, score })))
  for (const response of responses) assert.equal(response.status, 201)
  const tie = await client.post({ name: "  Joa\u0303o   D'Ávila  ", score: 30 })
  const { scores } = await tie.json()
  assert.deepEqual(scores.map(row => row.score), [30, 30, 23, 18, 14, 12, 11, 9, 8, 6])
  assert.equal(scores[0].name, 'dev')
  assert.equal(scores[1].name, 'dev')
  assert.ok((await stat(join(directory, 'scores.sqlite'))).size > 0)
  const second = await start()
  const response = await second.get()
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { scores })
  assert.equal((await second.post({ name: 'Máximo', score: MAX_SCORE })).status, 201)
})

test('reenvio da mesma partida é idempotente e partidas distintas com o mesmo nome contam', async t => {
  const { start } = await fixture(t)
  const { post, get } = await start()
  const entry = { name: 'Ana-Maria 1', score: 0, run: '0123'.repeat(8) }
  const first = await post(entry)
  const again = await post(entry)
  assert.equal(first.status, 201)
  assert.equal(again.status, 200)
  assert.deepEqual(await again.json(), await first.json())
  assert.equal((await post({ ...entry, score: 25 })).status, 409)
  assert.equal((await post({ ...entry, run: 'abcd'.repeat(8) })).status, 201)
  const { scores } = await (await get()).json()
  assert.equal(scores.length, 2)
  assert.ok(scores.every(row => row.score === 0 && !('run' in row)))
})

test('migração preserva partidas antigas e guarda o Hugo de cada voo, inclusive no reenvio', async t => {
  const { directory, start } = await fixture(t)
  await mkdir(directory)
  const old = new sqlite.Database(join(directory, 'scores.sqlite'))
  old.exec(`CREATE TABLE scores (
    id INTEGER PRIMARY KEY, run TEXT UNIQUE, name TEXT NOT NULL, score INTEGER NOT NULL
  ) STRICT; INSERT INTO scores(id, name, score) VALUES (10, 'Veterana', 99);`)
  old.close()
  const { get, post } = await start()
  const previous = { id: 10, name: 'Veterana', score: 99 }
  assert.deepEqual(await (await get()).json(), { scores: [previous] })
  for (const skin of [null, 1, [], 'inexistente', 'taxi.webp', '../taxi', '<img>']) {
    assert.equal((await post({ name: 'André', score: 0, skin })).status, 400)
  }
  for (const [i, { id: skin }] of SKINS.entries()) {
    const entry = { name: 'André', score: i, skin, run: i.toString(16).padStart(32, '0') }
    const saved = await post(entry)
    assert.equal(saved.status, 201)
    const data = await saved.json()
    assert.deepEqual(data.scores[1], { id: i + 11, name: 'dev', score: i, skin })
    assert.deepEqual(await (await post(entry)).json(), data)
    assert.equal((await post({ ...entry, skin: SKINS[(i + 1) % SKINS.length].id })).status, 409)
  }
  const restarted = await start()
  const { scores } = await (await restarted.get()).json()
  assert.deepEqual(scores[0], previous)
  assert.equal(scores.length, 10)
  assert.deepEqual(scores.slice(1).map(row => row.skin), SKINS.slice(-9).reverse().map(s => s.id))
})

test('a API rejeita dados inválidos, corpos grandes e métodos indevidos sem gravar', async t => {
  const { start } = await fixture(t)
  const { url, post, get } = await start()
  const ok = { name: 'Léo', score: 6 }
  const scores = [undefined, null, false, {}, [], '7', -1, 0.1, MAX_SCORE + 1, Number.MAX_SAFE_INTEGER + 1]
  for (const entry of [
    ...scores.map(score => ({ ...ok, score })),
    { ...ok, run: ['a'.repeat(32)] }, { ...ok, run: '' }, '{', 'null', '[]',
  ]) {
    const response = await post(entry)
    assert.equal(response.status, 400, JSON.stringify(entry))
    assert.ok((await response.json()).error)
  }
  assert.equal((await post('a'.repeat(1100))).status, 413)
  assert.equal((await post(ok, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post(ok, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await fetch(url, { method: 'DELETE' })).status, 405)
  assert.deepEqual((await (await get()).json()).scores, [])
})

test('jogo e áudio continuam disponíveis mesmo sem acesso ao armazenamento privado', async t => {
  const { start, directory } = await fixture(t)
  await writeFile(directory, 'local indisponível')
  const { url, get, post } = await start()
  assert.equal((await get()).status, 503)
  assert.equal((await post({ name: 'Léo', score: 6 })).status, 503)
  for (const path of ['/', '/assets/hello-moto.mp3', '/assets/scenes/itau.webp', '/assets/fonts/OFL.txt']) {
    const asset = new URL(path, url)
    const response = await fetch(asset, { method: 'HEAD' })
    assert.equal(response.status, 200, path)
    assert.ok(response.headers.get('content-security-policy').includes("default-src 'self'"))
    if (path.endsWith('.mp3')) assert.equal(response.headers.get('content-type'), 'audio/mpeg')
    const cached = await fetch(asset, { headers: { 'If-None-Match': response.headers.get('etag') } })
    assert.equal(cached.status, path === '/' ? 200 : 304, path)
  }
  for (const path of ['/server/server.js', '/data/scores.sqlite', '/package.json', '/..%2fserver%2fserver.js',
    '/games/hugatto/leaderboard.js', '/games/hugatto/docs/arte.md', '/games/hugatto/public/index.html']) {
    assert.equal((await fetch(new URL(path, url))).status, 404, path)
  }
  assert.equal((await fetch(new URL('/', url), { method: 'POST' })).status, 405)
  await rm(directory)
  assert.equal((await get()).status, 200)
})
