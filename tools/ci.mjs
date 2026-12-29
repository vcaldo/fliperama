import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { assetName, buildServices, pushImages, resolveImages, shaPattern, versionPattern } from './images.mjs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd()

export function prepareRelease(prefix, version, sha, repository = git, run) {
  if (!versionPattern.test(version)) throw Error('Informe uma versão estável no formato v1.2.3')
  if (!shaPattern.test(sha) || repository('cat-file', '-t', sha) !== 'commit') throw Error('Informe o SHA completo do commit')
  try {
    repository('merge-base', '--is-ancestor', sha, 'origin/main')
  } catch {
    throw Error('Commit fora da main — ' + sha)
  }
  if (repository('tag', '--list', version)) throw Error('Tag já existe — ' + version)

  // Read only the target Compose file. Run the trusted tools from main.
  const names = buildServices(repository('show', sha + ':compose.yaml'), run)
  return resolveImages(names, prefix, version, sha, run)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prefix = 'ghcr.io/' + process.env.GITHUB_REPOSITORY.toLowerCase()
  const [action, version, sha] = process.argv.slice(2)
  if (action === 'images') {
    const commit = process.env.GITHUB_SHA
    if (!shaPattern.test(commit) || git('rev-parse', 'HEAD') !== commit) throw Error('Checkout divergente do SHA do CI')
    pushImages(buildServices(readFileSync('compose.yaml')), prefix, commit)
  } else if (action === 'release') {
    const manifest = prepareRelease(prefix, version, sha)
    writeFileSync(assetName, JSON.stringify(manifest, null, 2) + '\n')
    // gh creates the missing Git tag at --target and uploads the asset before publishing.
    execFileSync('gh', ['release', 'create', version, assetName, '--target', sha, '--generate-notes'],
      { stdio: 'inherit' })
  } else {
    throw Error('Use images ou release')
  }
}
