import { pathToFileURL } from 'node:url'
import { createFliperamaServer } from '../../server/server.js'
import { vestiario } from './index.js'

// Vestiário runs in its own container, with its own domain and volume.
// The other games keep their process and never load this module.
export const createVestiarioServer = (env = process.env, options = {}) =>
  createFliperamaServer(env, { ...options, registry: [vestiario] })

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--dev')) process.env.FLIPERAMA_DEV ??= '1'
  const server = createVestiarioServer()
  const port = Number(process.env.PORT ?? 4175)
  const host = process.env.HOST || '127.0.0.1'
  server.listen(port, host, () => console.log(`Vestiário em http://${host}:${server.address().port}`))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close())
}
