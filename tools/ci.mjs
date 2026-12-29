import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { assetName, buildServices, pushImages, resolveImages, shaPattern, tagReleaseImages, versionPattern } from './images.mjs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd()

function publishedManifest(version) {
  const release = JSON.parse(execFileSync('gh', ['release', 'view', version, '--json', 'isDraft,isPrerelease,tagName']))
  if (release.isDraft || release.isPrerelease || release.tagName !== version) {
    throw Error('Esperada uma release estável publicada — ' + version)
  }
  return JSON.parse(execFileSync('gh', ['release', 'download', version, '--pattern', assetName, '--output', '-']))
}

export function prepareRelease(prefix, version, sha, { repository = git, run, readPublished } = {}) {
  if (!versionPattern.test(version)) throw Error('Informe uma versão estável no formato v1.2.3')
  if (!shaPattern.test(sha) || repository('cat-file', '-t', sha) !== 'commit') throw Error('Informe o SHA completo do commit')
  try {
    repository('merge-base', '--is-ancestor', sha, 'origin/main')
  } catch {
    throw Error('Commit fora da main — ' + sha)
  }
  if (readPublished) {
    if (repository('rev-parse', 'refs/tags/' + version) !== sha) throw Error('SHA diferente da tag Git — ' + version)
  } else if (repository('tag', '--list', version)) {
    throw Error('Tag já existe — ' + version)
  }

  // Read only the target Compose file. Run the trusted tools from main.
  const names = buildServices(repository('show', sha + ':compose.yaml'), run)
  const manifest = resolveImages(names, prefix, version, sha, run)
  if (readPublished && !isDeepStrictEqual(readPublished(version), manifest)) {
    throw Error('As imagens do commit não correspondem ao manifesto publicado — ' + version)
  }
  return manifest
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prefix = 'ghcr.io/' + process.env.GITHUB_REPOSITORY.toLowerCase()
  const [action, version, sha] = process.argv.slice(2)
  if (action === 'images') {
    const commit = process.env.GITHUB_SHA
    if (!shaPattern.test(commit) || git('rev-parse', 'HEAD') !== commit) throw Error('Checkout divergente do SHA do CI')
    pushImages(buildServices(readFileSync('compose.yaml')), prefix, commit)
  } else if (action === 'release') {
    const tagsOnly = process.env.TAGS_ONLY === 'true'
    const manifest = prepareRelease(prefix, version, sha, { readPublished: tagsOnly ? publishedManifest : undefined })
    tagReleaseImages(manifest)
    writeFileSync(assetName, JSON.stringify(manifest, null, 2) + '\n')
  } else {
    throw Error('Use images ou release')
  }
}
