import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { eligible, sourceConfig } from '../source.js'

// By default talk only to the service on the private Compose network. For
// offline verification, use a dedicated volume with no other writer.
const env = process.env

async function request(path, messages) {
  const response = await fetch('http://piruckle:8080/internal/' + path, {
    method: messages ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + env.PIRUCKLE_INTERNAL_SECRET, 'Content-Type': 'application/json' },
    body: messages && JSON.stringify({ messages }),
    redirect: 'error', signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error()
  return response.json()
}

export async function importMessages(input, source, save) {
  let read = 0, inserted = 0, bytes = 0
  let batch = []
  async function flush() {
    inserted += await save(batch)
    batch = []
    bytes = 0
  }
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    // PowerShell may add a UTF-8 BOM and a final blank line to a pipe.
    const json = line.trim()
    if (!json) continue
    const row = JSON.parse(json)
    read++
    if (!eligible(source, row)) continue
    const size = Buffer.byteLength(JSON.stringify(row)) + 1
    if (batch.length && (batch.length === 50 || bytes + size > 500 * 1024)) await flush()
    batch.push(row)
    bytes += size
  }
  if (!read) throw new Error()
  if (batch.length) await flush()
  return { read, inserted }
}

async function run(mode) {
  if (mode === '--stats') return console.log(await request('stats'))
  if (mode && mode !== '--offline') throw new Error()
  const source = sourceConfig(env)
  let game
  if (mode === '--offline') {
    const { openGame } = await import('../database.js')
    const { dictionary } = await import('../dictionary/index.js')
    game = openGame({ directory: env.FLIPERAMA_DATA_DIR, source, known: dictionary() })
  }
  try {
    const save = game ? rows => game.collect(rows) : async rows => (await request('messages', rows)).inserted
    const result = await importMessages(process.stdin, source, save)
    const totals = game ? game.stats() : await request('stats')
    console.log({ ...result, ...totals })
  } finally {
    game?.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await run(process.argv[2])
  } catch {
    // JSON parsing errors can quote parts of a private message.
    console.error('Falha na importação do Piruckle. Confira a origem e o serviço antes de repetir.')
    process.exitCode = 1
  }
}
