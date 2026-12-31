import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { games } from '../server/games.js'
import { createFliperamaServer } from '../server/server.js'
import { piruckle } from '../games/piruckle/server.js'
import { vestiario } from '../games/vestiario/index.js'
import { defeat } from '../games/submare/tests/course.js'

const registry = [...games, vestiario, piruckle]
const fake = {
  TELEGRAM_BOT_TOKEN: '98765:fake', TELEGRAM_BOT_USERNAME: 'fliperamagamesbot',
  TELEGRAM_ORIGIN: 'https://bot.test', TELEGRAM_WEBHOOK_SECRET: 'test-secret',
  PIRUCKLE_INTERNAL_SECRET: 'fake-secret'.repeat(3),
}
const run = 'a'.repeat(32)
const shot = { speed: .5, angle: .5, controls: [] }
const plays = {
  hugatto: { score: 5, run },
  frisbee: { launcher: 'bobeto', attempts: [shot, shot, shot] },
  submare: defeat,
  vestiario: { run, goals: 2, conceded: 1, difficulty: 'facil' },
}

async function serve(t, env) {
  const calls = []
  const server = createFliperamaServer(env, { registry, send: async (...args) => { calls.push(args) } })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const request = (path, body) => fetch('http://127.0.0.1:' + server.address().port + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': fake.TELEGRAM_WEBHOOK_SECRET },
    body: JSON.stringify(body),
  })
  return { request, calls }
}

test('produção bloqueia dev, URLs diretas e ações sem sessão mesmo com parâmetro ou nome forjado', async t => {
  const root = await mkdtemp(join(tmpdir(), 'access-'))
  try {
    await t.test('as cinco APIs locais ignoram credenciais e nomes enviados pelo cliente', async t => {
      const { request, calls } = await serve(t, { ...fake, FLIPERAMA_DEV: '1', FLIPERAMA_DATA_DIR: root })
      const webhook = await request('/api/telegram/webhook', { update_id: 1, message: { text: '/hugatto', chat: { id: 1 } } })
      assert.equal(webhook.status, 404)
      assert.deepEqual(calls, [])
      for (const { id } of registry) {
        const api = '/games/' + id + '/api/'
        const forged = { name: 'Outro', user_id: 8 }
        assert.deepEqual(await (await request(api + 'telegram/session', forged)).json(), { name: 'dev' })
        if (id === 'piruckle') {
          const state = await (await request(api + 'game')).json()
          assert.equal(state.name, 'dev')
          for (let attempt = 1; attempt <= state.limit; attempt++) {
            const result = await request(api + 'guesses', { ...forged, attempt, day: state.day, guess: 'z'.repeat(state.length) })
            assert.equal(result.status, 200)
          }
          assert.equal((await (await request(api + 'ranking')).json()).scores[0].name, 'dev')
        } else {
          const result = await request(api + 'telegram/scores', { ...plays[id], ...forged })
          assert.equal((await result.json()).scores[0].name, 'dev')
        }
      }
    })
    await t.test('mesmo diretório base, placares separados e nenhum acesso por URL', async t => {
      const { request } = await serve(t, { ...fake, NODE_ENV: 'production', FLIPERAMA_DEV: '1', FLIPERAMA_DATA_DIR: root })
      for (const { id, title } of registry) {
        const mount = '/games/' + id
        for (const path of ['/', '/telegram', '/index.html']) {
          const response = await request(mount + path + '?dev=1')
          assert.equal(response.headers.get('cache-control'), 'no-store')
          const html = await response.text()
          assert.ok(html.includes('<h1>' + title + '</h1>'))
          assert.match(html, /Abra este jogo pelo Telegram/)
          assert.doesNotMatch(html, /main\.js/)
        }
        assert.equal((await request(mount + '/game.html')).status, 404)
        const api = mount + '/api/'
        assert.equal((await request(api + 'telegram/session')).status, 401)
        const action = id === 'piruckle' ? 'guesses' : 'telegram/scores'
        assert.equal((await request(api + action, { ...plays[id], name: 'dev' })).status, 401)
      }
      for (const prefix of ['', '/games/hugatto']) {
        assert.equal((await request(prefix + '/api/scores', { ...plays.hugatto, name: 'dev' })).status, 401)
        assert.deepEqual((await (await request(prefix + '/api/scores')).json()).scores, [])
      }
      assert.deepEqual((await (await request('/games/frisbee/api/telegram/scores')).json()).scores, [])
    })
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 3 })
  }
})
