import { execFileSync } from 'node:child_process'

export const assetName = 'manifest.json'
export const versionPattern = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
export const shaPattern = /^[0-9a-f]{40}$/
const digestPattern = /^sha256:[0-9a-f]{64}$/

export function docker(args, input, stderr = 'inherit') {
  return execFileSync('docker', args, {
    encoding: 'utf8', input, stdio: ['pipe', 'pipe', stderr],
  }).trim()
}

export function buildServices(compose, run = docker) {
  const config = run(['compose', '--env-file', '.env.example', '-f', '-', 'config', '--format', 'json'], compose)
  return buildNames(JSON.parse(config).services)
}

export function buildNames(services) {
  const names = Object.keys(services).filter(name => services[name].build).sort()
  if (!names.length) throw Error('Nenhum serviço com build no Compose')
  return names
}

export function pushImages(names, prefix, sha, run = docker) {
  const services = Object.fromEntries(names.map(name => [name, {
    image: prefix + '/' + name + ':' + sha,
    build: { labels: { 'org.opencontainers.image.revision': sha } },
  }]))
  run(['compose', '--env-file', '.env.example', '-f', 'compose.yaml', '-f', '-',
    'build', '--push', ...names], JSON.stringify({ services }))
}

function inspectDigest(ref, run) {
  const digest = run(['buildx', 'imagetools', 'inspect', ref, '--format', '{{.Manifest.Digest}}'], undefined, 'pipe')
  if (!digestPattern.test(digest)) throw Error('Digest inválido — ' + ref)
  return digest
}

export function resolveImages(names, prefix, version, sha, run = docker) {
  const images = {}
  const pending = []
  for (const name of names) {
    const image = prefix + '/' + name
    try {
      const digest = inspectDigest(image + ':' + sha, run)
      images[name] = image + '@' + digest
    } catch (error) {
      console.error(name + ' — ' + error.message)
      pending.push(name)
    }
  }
  if (pending.length) throw Error('Imagens pendentes ou inacessíveis para ' + sha + ' — ' + pending.join(', '))
  return { version, sha, images }
}

export function tagReleaseImages({ version, images }, run = docker) {
  if (!versionPattern.test(version)) throw Error('Versão Docker inválida')
  const missing = []
  for (const source of Object.values(images)) {
    const [image, digest] = source.split('@')
    const tag = image + ':' + version
    try {
      if (inspectDigest(tag, run) !== digest) throw Error('Tag Docker já aponta para outra imagem — ' + tag)
    } catch (error) {
      // Only a missing manifest permits a write. Fail closed on auth or network errors.
      if (!error.stderr?.trim().endsWith(tag + ': not found')) throw error
      missing.push({ source, tag, digest })
    }
  }
  for (const { source, tag, digest } of missing) {
    // Keep single-platform manifests intact instead of wrapping them in an index.
    run(['buildx', 'imagetools', 'create', '--prefer-index=false', '--tag', tag, source])
    if (inspectDigest(tag, run) !== digest) throw Error('Digest divergente após criar ' + tag)
    console.log(tag + ' — ' + digest)
  }
}

export function validateManifest(manifest, names, prefix, version, sha) {
  if (!manifest || manifest.version !== version || manifest.sha !== sha ||
      !versionPattern.test(version) || !shaPattern.test(sha)) {
    throw Error('Versão ou SHA do manifesto diverge da tag Git')
  }
  const { images } = manifest
  if (!images || typeof images !== 'object' || Array.isArray(images) ||
      Object.keys(images).length !== names.length) throw Error('Lista de serviços inválida no manifesto')
  for (const name of names) {
    const ref = images[name]
    const start = prefix + '/' + name + '@'
    if (typeof ref !== 'string' || !ref.startsWith(start) || !digestPattern.test(ref.slice(start.length))) {
      throw Error('Imagem ausente ou inválida para ' + name)
    }
  }
}
