import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { assetName, buildServices, docker, validateManifest, versionPattern } from './images.mjs'

const repository = 'vcaldo/fliperama'
const production = ['compose', '-p', 'fliperama', '-f', 'compose.yaml', '-f', 'compose.prod.yaml']

async function github(path, binary = false) {
  const headers = { Accept: binary ? 'application/octet-stream' : 'application/vnd.github+json' }
  if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN
  const result = await fetch('https://api.github.com/repos/' + repository + '/' + path, {
    headers, signal: AbortSignal.timeout(30000),
  })
  if (!result.ok) throw Error('GitHub ' + path + ' — HTTP ' + result.status)
  return result.json()
}

export async function deploy(requested, {
  api = github, run = docker, prefix = 'ghcr.io/' + repository, compose = production,
} = {}) {
  if (requested !== undefined && !versionPattern.test(requested)) throw Error('Use node tools/deploy.mjs [v1.2.3]')
  const release = await api(requested ? 'releases/tags/' + requested : 'releases/latest')
  const version = release.tag_name
  if (release.draft !== false || release.prerelease !== false || !release.published_at ||
      typeof version !== 'string' || !versionPattern.test(version) || (requested && requested !== version)) {
    throw Error('A release solicitada não é uma versão estável publicada')
  }
  console.log('Release selecionada — ' + version)
  const assets = release.assets.filter(asset => asset.name === assetName)
  if (assets.length !== 1 || !Number.isSafeInteger(assets[0].id)) throw Error('Esperado um único ' + assetName)
  const { object } = await api('git/ref/tags/' + version)
  if (object.type !== 'commit') throw Error('A tag precisa apontar diretamente para um commit')
  const manifest = await api('releases/assets/' + assets[0].id, true)
  const names = buildServices(readFileSync('compose.yaml'), run)
  validateManifest(manifest, names, prefix, version, object.sha)

  const services = {}
  for (const name of names) {
    const image = manifest.images[name]
    console.log('Baixando ' + image)
    try {
      run(['pull', image])
    } catch (error) {
      throw Error('Falha ao baixar ' + name + ' — ' + error.message)
    }
    services[name] = { image }
  }
  try {
    run([...compose, '-f', '-', 'up', '-d', '--no-build', '--pull', 'never', '--no-deps', '--wait', ...names],
      JSON.stringify({ services }))
  } catch (error) {
    throw Error('Falha ao atualizar ' + version + '. Confira o estado dos serviços — ' + error.message)
  }
  console.log('Atualização concluída — ' + version)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length > 3) throw Error('Use node tools/deploy.mjs [v1.2.3]')
    await deploy(process.argv[2])
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
