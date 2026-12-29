import { execFileSync } from 'node:child_process'

export const assetName = 'manifest.json'
export const versionPattern = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
export const shaPattern = /^[0-9a-f]{40}$/
const digestPattern = /^sha256:[0-9a-f]{64}$/

export function docker(args, input) {
  return execFileSync('docker', args, {
    encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'inherit'],
  }).trim()
}

export function buildServices(compose, run = docker) {
  const config = run(['compose', '--env-file', '.env.example', '-f', '-', 'config', '--format', 'json'], compose)
  const { services } = JSON.parse(config)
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

export function resolveImages(names, prefix, version, sha, run = docker) {
  const images = {}
  const pending = []
  for (const name of names) {
    const image = prefix + '/' + name
    try {
      const digest = run(['buildx', 'imagetools', 'inspect', image + ':' + sha, '--format', '{{.Manifest.Digest}}'])
      if (!digestPattern.test(digest)) throw Error('Digest inválido')
      images[name] = image + '@' + digest
    } catch (error) {
      console.error(name + ' — ' + error.message)
      pending.push(name)
    }
  }
  if (pending.length) throw Error('Imagens pendentes ou inacessíveis para ' + sha + ' — ' + pending.join(', '))
  return { version, sha, images }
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
