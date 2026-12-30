import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createFliperamaServer } from '../../../server/server.js'
import { remoteGames } from '../../../server/telegram.js'
import { createVestiarioServer } from '../server.js'

const env = {
  TELEGRAM_BOT_TOKEN: '98765:fake-token',
  TELEGRAM_WEBHOOK_SECRET: 'secret_for_local_tests',
  TELEGRAM_BOT_USERNAME: 'fliperamagamesbot',
  TELEGRAM_ORIGIN: 'https://hugatto.example.org',
  VESTIARIO_ORIGIN: 'https://vestiario.example.org',
}

// Two real servers, as in production: only the Fliperama one has the webhook.
async function fixture(t, settings) {
  const root = await mkdtemp(join(tmpdir(), 'vestiario-forward-'))
  const calls = []
  const servers = []
  t.after(async () => {
    await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))))
    await rm(root, { recursive: true, force: true, maxRetries: 3 })
  })
  async function listen(from, create, extra) {
    const send = async (url, options) => {
      if (!url.startsWith('https://api.telegram.org/')) return fetch(url, options)
      calls.push([from, url.split('/').pop(), JSON.parse(options.body)])
      return Response.json({ ok: true, result: true })
    }
    const server = create({ ...env, ...extra, FLIPERAMA_DATA_DIR: join(root, from) }, { send })
    servers.push(server)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return `http://127.0.0.1:${server.address().port}`
  }
  const vestiario = await listen('vestiario', createVestiarioServer)
  const hub = await listen('fliperama', createFliperamaServer, settings?.(vestiario) ??
    { TELEGRAM_REMOTE_GAMES: 'vestiario=' + vestiario })
  let id = 0
  const update = async data => {
    const response = await fetch(hub + '/api/telegram/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': env.TELEGRAM_WEBHOOK_SECRET },
      body: JSON.stringify({ update_id: ++id, ...data }),
    })
    assert.equal(response.status, 200)
  }
  const command = text => update({ message: { chat: { id: -9, type: 'group' }, text } })
  const press = game => update({ callback_query: { id: 'q', game_short_name: game, from: { id: 7, first_name: 'Ana' } } })
  return { calls, command, press }
}

test('o mesmo bot leva cada comando e botão ao container do seu jogo', async t => {
  const { calls, command, press } = await fixture(t)
  await command('/hugatto@fliperamagamesbot')
  await command('/vestiario@fliperamagamesbot')
  await command('/vestiario@outrobot')
  await command('/start vestiario-a1b2c3d4e5f6')
  await press('hugatto')
  await press('vestiario')
  assert.deepEqual(calls.map(([from, method, params]) => [from, method, params.game_short_name ?? new URL(params.url).host]), [
    ['fliperama', 'sendGame', 'hugatto'],
    ['vestiario', 'sendGame', 'vestiario'],
    ['vestiario', 'sendGame', 'vestiario'],
    ['fliperama', 'answerCallbackQuery', 'hugatto.example.org'],
    ['vestiario', 'answerCallbackQuery', 'vestiario.example.org'],
  ])
})

test('com o Vestiário fora do ar, o Hugatto responde e o botão avisa', async t => {
  const { calls, command, press } = await fixture(t, () => ({ TELEGRAM_REMOTE_GAMES: 'vestiario=http://127.0.0.1:9' }))
  await command('/vestiario')
  assert.deepEqual(calls, [])
  await press('vestiario')
  assert.equal(calls[0][2].show_alert, true)
  assert.match(calls[0][2].text, /fora do ar/)
  await command('/hugatto')
  assert.equal(calls[1][2].game_short_name, 'hugatto')
})

test('sem a configuração, ou com ela errada, o Fliperama fica como antes', async t => {
  for (const TELEGRAM_REMOTE_GAMES of ['', 'vestiario', 'vestiario=ftp://x', 'a=http://x/caminho', 'a=http://x,a=http://y']) {
    if (TELEGRAM_REMOTE_GAMES) assert.throws(() => remoteGames(TELEGRAM_REMOTE_GAMES))
    const { calls, command } = await fixture(t, () => ({ TELEGRAM_REMOTE_GAMES }))
    await command('/vestiario')
    await command('/hugatto')
    assert.deepEqual(calls.map(([from, , params]) => [from, params.game_short_name]), [['fliperama', 'hugatto']])
  }
})
