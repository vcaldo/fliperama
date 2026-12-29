import assert from 'node:assert/strict'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import { MAX_GOALS, TOP } from '../public/js/score-rules.js'
import { fixture, mount, scores } from './fixture.js'

let runs = 0
const match = (goals, conceded = 0, difficulty = 'medio') =>
  ({ goals, conceded, difficulty, run: (++runs).toString(16).padStart(32, '0') })

// One Telegram account per name, each with its own session.
async function players(t) {
  const game = await fixture(t)
  const accounts = new Map()
  async function auth(name) {
    if (!accounts.has(name)) accounts.set(name, await game.login({ id: accounts.size + 1, first_name: name }))
    return accounts.get(name)
  }
  return {
    ...game,
    post: async (name, entry, headers) => game.request(scores, entry, { ...await auth(name), ...headers }),
    get: async name => game.request(scores, undefined, await auth(name)),
  }
}

test('artilharia soma vitórias por conta, ordena pelo recorde e sobrevive ao reinício', async t => {
  const { start, directory, get, post } = await players(t)
  assert.deepEqual(await (await get('Ana')).json(), { scores: [] })
  for (const [name, entry] of [
    ['Ana', match(3, 1, 'facil')], ['Ana', match(2, 0, 'dificil')], ['Ana', match(1, 1, 'dificil')],
    ['Beto', match(5, 6)], ['Caio', match(3, 0, 'dificil')], ['Duda', match(3, 0, 'dificil')], ['Duda', match(0, 4)],
  ]) assert.equal((await post(name, entry)).status, 201)
  const expected = { player: { best: 3, position: 2 }, scores: [
    { name: 'Beto', best: 5, wins: { facil: 0, medio: 0, dificil: 0 } },
    { name: 'Ana', best: 3, wins: { facil: 1, medio: 0, dificil: 1 } },
    { name: 'Caio', best: 3, wins: { facil: 0, medio: 0, dificil: 1 } },
    { name: 'Duda', best: 3, wins: { facil: 0, medio: 0, dificil: 1 } },
  ] }
  assert.deepEqual(await (await get('Ana')).json(), expected)
  assert.ok((await stat(join(directory, 'vestiario', 'scores.sqlite'))).size > 0)
  await assert.rejects(stat(join(directory, 'scores.sqlite')))
  await start()
  assert.deepEqual(await (await get('Ana')).json(), expected)
})

test('a resposta traz recorde e posição, e o reenvio da mesma partida não conta duas vezes', async t => {
  const { post, get } = await players(t)
  const player = async (name, entry) => (await (await post(name, entry)).json()).player
  assert.deepEqual(await player('Ana', match(0, 2)), { best: 0, position: 1, record: false })
  const entry = match(4, 2)
  assert.deepEqual(await player('Ana', entry), { best: 4, position: 1, record: true })
  assert.deepEqual(await player('Beto', match(6, 2)), { best: 6, position: 1, record: true })
  assert.deepEqual(await player('Ana', match(4, 0)), { best: 4, position: 2, record: false })
  const retry = await post('Ana', entry)
  assert.equal(retry.status, 200)
  assert.deepEqual((await retry.json()).player, { best: 4, position: 2, record: true })
  for (const change of [{ goals: 5 }, { conceded: 3 }, { difficulty: 'facil' }]) {
    assert.equal((await post('Ana', { ...entry, ...change })).status, 409)
  }
  assert.equal((await post('Beto', entry)).status, 409)
  const data = await (await get('Ana')).json()
  assert.deepEqual(data.scores[1], { name: 'Ana', best: 4, wins: { facil: 0, medio: 2, dificil: 0 } })
})

test('quem fica fora da lista ainda recebe a própria posição', async t => {
  const { post } = await players(t)
  for (let i = 0; i < TOP; i++) await post('Craque ' + i, match(9))
  const { player, scores } = await (await post('Reserva', match(1))).json()
  assert.equal(scores.length, TOP)
  assert.equal(player.position, TOP + 1)
})

test('a API rejeita dados inválidos, corpos grandes e métodos indevidos sem gravar', async t => {
  const { raw, get, post } = await players(t)
  const ok = match(6)
  for (const entry of [
    ...[undefined, null, '7', -1, .1, MAX_GOALS + 1].flatMap(goals => [{ ...ok, goals }, { ...ok, conceded: goals }]),
    ...[undefined, 'impossivel', ['facil']].map(difficulty => ({ ...ok, difficulty })),
    ...[undefined, '', 'X'.repeat(32), ['a'.repeat(32)]].map(run => ({ ...ok, run })),
    '{', 'null', '[]',
  ]) assert.equal((await post('Léo', entry)).status, 400, JSON.stringify(entry))
  assert.equal((await post('Léo', 'a'.repeat(1100))).status, 413)
  assert.equal((await post('Léo', ok, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post('Léo', ok, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await raw(scores, { method: 'DELETE' })).status, 405)
  assert.deepEqual(await (await get('Léo')).json(), { scores: [] })
})

test('sem o armazenamento a página abre, e os arquivos privados ficam fora da web', async t => {
  const { raw, get, directory } = await players(t)
  // Only the ranking file is unavailable, so the session still works.
  await mkdir(directory)
  await writeFile(join(directory, 'vestiario'), 'local indisponível')
  assert.equal((await get('Ana')).status, 503)
  const root = await raw('/', { redirect: 'manual' })
  assert.equal(root.status, 302)
  assert.equal(root.headers.get('location'), mount + '/')
  // Hugatto has its own container and never answers here.
  assert.equal((await raw('/games/hugatto/')).status, 404)
  for (const path of ['', 'style.css', 'js/main.js', 'assets/cenario.webp', 'assets/musica.mp3', 'assets/fonts/OFL.txt']) {
    assert.equal((await raw(mount + '/' + path, { method: 'HEAD' })).status, 200, path)
  }
  for (const path of ['leaderboard.js', 'telegram.js', 'docs/telegram.md', 'public/index.html', 'scores.sqlite']) {
    assert.equal((await raw(mount + '/' + path)).status, 404, path)
  }
  await rm(join(directory, 'vestiario'))
  assert.equal((await get('Ana')).status, 200)
})

test('os áudios aceitam faixas de bytes, exigidas pelo WebKit do iPhone', async t => {
  const { raw } = await fixture(t)
  const file = mount + '/assets/apito-fim.mp3'
  const content = await readFile(new URL('../public/assets/apito-fim.mp3', import.meta.url))
  const size = content.length
  for (const [range, start, end] of [
    ['bytes=0-1', 0, 1], ['bytes=100-', 100, size - 1], ['bytes=-50', size - 50, size - 1], [`bytes=10-${size * 2}`, 10, size - 1],
  ]) {
    const response = await raw(file, { headers: { Range: range } })
    assert.equal(response.status, 206, range)
    assert.equal(response.headers.get('content-range'), `bytes ${start}-${end}/${size}`)
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(content.subarray(start, end + 1)))
  }
  for (const range of [`bytes=${size}-`, 'bytes=-0']) {
    const response = await raw(file, { headers: { Range: range } })
    assert.equal(response.status, 416, range)
    assert.equal(response.headers.get('content-range'), 'bytes */' + size)
  }
  for (const headers of [{}, { Range: 'bytes=5-2' }, { Range: 'bytes=0-1,4-5' }, { Range: 'bytes=0-1', 'If-Range': 'W/"x"' }]) {
    const response = await raw(file, { headers })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('accept-ranges'), 'bytes')
    assert.equal((await response.arrayBuffer()).byteLength, size)
  }
})
