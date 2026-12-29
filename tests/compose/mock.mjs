import { appendFileSync } from 'node:fs'

const request = globalThis.fetch
globalThis.fetch = async (url, options) => {
  const target = new URL(url)
  if (target.origin === 'https://api.telegram.org') {
    const method = target.pathname.split('/').pop()
    appendFileSync('/tmp/calls', JSON.stringify({ method, ...JSON.parse(options.body) }) + '\n')
    return Response.json({ ok: true, result: true })
  }
  if (!['hugatto', 'tabelinha', 'vestiario', 'piruckle'].includes(target.hostname)) throw Error('Destino externo')
  return request(url, options)
}
