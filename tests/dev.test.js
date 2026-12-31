import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const make = (args, cwd) => execFileSync('make', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()

test('os comandos locais operam sobre todo o Compose local e preservam volumes', () => {
  const compose = 'docker compose --env-file .env.example -f compose.yaml -f compose.override.yaml'
  for (const [target, command] of Object.entries({
    'dev-up': 'up -d --build --wait',
    'dev-status': 'ps --all',
    'dev-logs': 'logs -f',
    'dev-down': 'down',
  })) {
    const [first, urls] = make(['-n', target, 'SERVICE=']).split(/\r?\n/)
    assert.equal(first, compose + ' ' + command)
    if (target === 'dev-up' || target === 'dev-status') {
      assert.ok(urls.startsWith(compose + ' ps --format'))
      assert.match(urls, /fliperama\.title/)
      assert.match(urls, /fliperama\.path/)
      assert.match(urls, /PublishedPort/)
    } else assert.equal(urls, undefined)
  }
})

test('dev-logs acompanha todos ou um serviço descoberto pelo Compose', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'fliperama-dev-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  copyFileSync('Makefile', join(cwd, 'Makefile'))
  writeFileSync(join(cwd, 'compose.mjs'), `
    const args = process.argv.slice(2)
    if (args.join(' ') === 'config --services') console.log('bot\\npiruckle\\nnovo-jogo')
    else console.log(JSON.stringify(args))
  `)
  const logs = service => JSON.parse(make(['dev-logs', 'DEV_COMPOSE=node compose.mjs', 'SERVICE=' + service], cwd))
  assert.deepEqual(logs(''), ['logs', '-f'])
  for (const service of ['piruckle', 'novo-jogo']) assert.deepEqual(logs(service), ['logs', '-f', '--', service])
  for (const invalid of ['ausente', '--help', 'bot piruckle', '$(shell echo bot)']) {
    assert.throws(() => logs(invalid), { status: 2 })
  }
})
