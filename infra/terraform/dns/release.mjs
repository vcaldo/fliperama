import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { assetName, shaPattern, validateManifest, versionPattern } from '../../../tools/images.mjs'
import { inspectFiles, validateTopology } from './topology.mjs'

const repository = 'vcaldo/fliperama'
const registry = 'ghcr.io/' + repository
const root = fileURLToPath(new URL('../../../', import.meta.url))
const runner = 'infra/terraform/dns/rollout.py'
export const operational = ['compose.yaml', 'compose.prod.yaml', '.env.example', 'Caddyfile.fliperama', runner, 'tools/volumes.py']
const hash = text => createHash('sha256').update(text).digest('hex')

async function github(path, binary = false) {
  const headers = { Accept: binary ? 'application/octet-stream' : 'application/vnd.github+json' }
  if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN
  const result = await fetch('https://api.github.com/repos/' + repository + '/' + path, {
    headers, signal: AbortSignal.timeout(30_000),
  })
  if (!result.ok) throw Error('GitHub ' + path + ' — HTTP ' + result.status)
  return result.json()
}

async function revisionFile(sha, path) {
  // A local Git object is an immutable cache. Never use working-tree files.
  try {
    return execFileSync('git', ['--no-replace-objects', 'cat-file', 'blob', sha + ':' + path],
      { cwd: root, encoding: 'utf8', stdio: 'pipe' })
  } catch {
    const blob = await github('contents/' + path + '?ref=' + sha)
    if (blob.type !== 'file' || blob.encoding !== 'base64') throw Error('Arquivo inválido — ' + path)
    return Buffer.from(blob.content, 'base64').toString('utf8')
  }
}

async function readFiles(sha, read) {
  const entries = await Promise.all(operational.map(async path => [path, await read(sha, path)]))
  return Object.fromEntries(entries)
}

export async function planRelease({ version: requested, games, legacy }, {
  api = github, read = revisionFile, inspect = inspectFiles, prefix = registry,
} = {}) {
  if (requested && !versionPattern.test(requested)) throw Error('Versão inválida')
  const release = await api(requested ? 'releases/tags/' + requested : 'releases/latest')
  const version = release.tag_name
  if (release.draft !== false || release.prerelease !== false || !release.published_at ||
      typeof version !== 'string' || !versionPattern.test(version) || (requested && requested !== version)) {
    throw Error('Esperada uma release estável publicada')
  }
  const assets = release.assets.filter(asset => asset.name === assetName)
  if (assets.length !== 1 || !Number.isSafeInteger(assets[0].id)) throw Error('Esperado um único ' + assetName)
  const { object } = await api('git/ref/tags/' + version)
  if (object.type !== 'commit' || !shaPattern.test(object.sha)) throw Error('Tag Git sem commit completo')
  const sha = object.sha
  const manifest = await api('releases/assets/' + assets[0].id, true)
  const files = await readFiles(sha, read)
  const { names, caddy } = validateTopology(games, legacy, inspect(files), requested)
  validateManifest(manifest, names, prefix, version, sha)
  const html = {}
  for (const id of Object.keys(games)) html[id] = hash(await read(sha, 'games/' + id + '/public/index.html'))
  const checksums = Object.fromEntries(operational.map(path => [path, hash(files[path])]))
  // Do not forward other asset fields, API headers, or the resolved Compose environment.
  return { version, sha, images: manifest.images, caddy, checksums, games, legacy, html }
}

export async function pinnedFiles(pin, read = revisionFile) {
  if (!shaPattern.test(pin.sha)) throw Error('SHA inválido')
  const files = await readFiles(pin.sha, read)
  for (const path of operational) {
    if (hash(files[path]) !== pin.checksums[path]) throw Error('Arquivo diverge do plano — ' + path)
  }
  return files
}

async function apply(action) {
  if (!['stage', 'install', 'publish'].includes(action)) throw Error('Etapa desconhecida')
  const server = process.env.FLIPERAMA_SERVER
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(server)) throw Error('Servidor inválido')
  const pin = JSON.parse(process.env.FLIPERAMA_PIN)
  const files = await pinnedFiles(pin)
  const bundle = JSON.stringify({ pin, files, action, server })
  // SSH receives only versioned public files. Secrets stay in the host's 0600 .env.
  const input = files[runner] + '\nrun_release(json.loads(' + JSON.stringify(bundle) + '))\n'
  try {
    execFileSync('ssh', ['-T', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
      '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=20', 'admin@' + server, 'python3 -'],
    { input, stdio: ['pipe', 'inherit', 'inherit'] })
  } catch {
    throw Error('Falha em ' + action + ' — ' + pin.version)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const action = process.argv[2]
    if (action === 'plan') {
      const { version, games, legacy } = JSON.parse(readFileSync(0, 'utf8'))
      const pin = await planRelease({ version, games: JSON.parse(games), legacy: JSON.parse(legacy) })
      process.stdout.write(JSON.stringify({ pin: JSON.stringify(pin) }))
    } else {
      await apply(action)
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
