import { appendFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const request = globalThis.fetch
let registration
globalThis.fetch = async (url, options) => {
  const target = new URL(url)
  if (target.origin === 'https://api.telegram.org') {
    const method = target.pathname.split('/').pop()
    // The operator CLI runs once in its own process. Never persist its secret.
    if (method === 'getMe') return Response.json({ ok: true, result: { username: 'fliperamagamesbot' } })
    if (method === 'setWebhook') {
      const { url, secret_token, allowed_updates, drop_pending_updates } = JSON.parse(options.body)
      assert.equal(url, 'https://bot.fliperama.fun/api/telegram/webhook')
      assert.equal(secret_token, 'fake-secret')
      assert.equal(drop_pending_updates, false)
      registration = { url, allowed_updates, pending_update_count: 2, ip_address: '192.0.2.1',
        last_error_message: 'fake diagnostic that must stay private' }
      return Response.json({ ok: true, result: true })
    }
    if (method === 'getWebhookInfo') return Response.json({ ok: true, result: registration })
    appendFileSync('/tmp/calls', JSON.stringify({ method, ...JSON.parse(options.body) }) + '\n')
    return Response.json({ ok: true, result: true })
  }
  if (!['hugatto', 'tabelinha', 'vestiario', 'piruckle', 'submare'].includes(target.hostname)) throw Error('Destino externo')
  return request(url, options)
}
