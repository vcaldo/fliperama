import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const release = { version: 'v1.2.3', sha: 'a'.repeat(40), images: { bot: 'bot@sha256:' + 'b'.repeat(64) } }
const plan = JSON.stringify({
  output_changes: { release: { actions: ['update'], before: { version: 'v1.2.2' }, after: release } },
  resource_changes: [
    { type: 'terraform_data', address: 'terraform_data.stage', change: { actions: ['delete', 'create'] } },
    { type: 'linode_domain_record', address: 'linode_domain_record.public["bot"]', change: { actions: ['update'] } },
    { type: 'linode_domain_record', address: 'linode_domain_record.game["hugatto"]', change: { actions: ['no-op'] } },
  ],
})

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'fliperama make '))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  const system = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(PATH|PATHEXT|SystemRoot|ComSpec|ProgramFiles.*|APPDATA|LOCALAPPDATA|NODIST_PREFIX|TMP|TEMP)$/i.test(key)))
  const dir = join(cwd, '.fliperama', 'dns')
  const state = join(dir, 'terraform.tfstate')
  const saved = join(dir, 'prod.tfplan')
  const dotenv = join(cwd, '.env')
  const next = join(cwd, 'next-plan')
  const applied = join(cwd, 'applied')
  mkdirSync(dir, { recursive: true })
  mkdirSync(join(cwd, 'tools'))
  for (const path of ['Makefile', 'tools/prod.mjs', 'tools/images.mjs']) copyFileSync(path, join(cwd, path))
  writeFileSync(state, '{}')
  writeFileSync(dotenv, 'OUTRO_SEGREDO=privado\r\nLINODE_API_TOKEN = "token-ficticio" # local\r\n')
  writeFileSync(next, plan)

  function make(action, { version, input = '', exit = 0, fail = '', swap = '', error = false } = {}) {
    const args = ['prod-' + action]
    if (version) args.push('VERSION=' + version)
    const log = join(cwd, 'calls')
    writeFileSync(log, '')
    const result = spawnSync('make', args, {
      cwd, input, encoding: 'utf8',
      env: {
        ...system, HOME: cwd, USERPROFILE: cwd, EXIT: String(exit), FAIL: fail, SWAP: swap,
        NODE_OPTIONS: '--import=' + new URL('./terraform.mock.mjs', import.meta.url).href,
        TF_LOG: 'TRACE', TF_LOG_PROVIDER: 'DEBUG', TF_LOG_PATH: 'debug.log', LINODE_DEBUG: 'true',
        LINODE_TOKEN: 'ignorado', LINODE_API_TOKEN: 'ignorado', TF_WORKSPACE: 'outro',
        TF_CLI_ARGS_plan: '-destroy', TF_CLI_ARGS_apply: '-auto-approve', TF_VAR_release_version: 'v9.9.9',
      },
    })
    if (result.error) throw result.error
    const output = result.stdout + result.stderr
    assert.doesNotMatch(output, /token-ficticio|privado/)
    assert.equal(result.status !== 0, error, output)
    assert.ok(!readdirSync(dir).some(name => name.startsWith('.prod-')))
    const calls = readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
    return { output, calls, commands: calls.map(args => args[0]) }
  }
  return { make, state, saved, dotenv, next, applied }
}

test('status distingue 0, 2 e 1, detalha a release e o DNS e oculta a credencial', t => {
  const { make, saved } = fixture(t)
  const clean = make('status')
  assert.match(clean.output, /sem mudanças/)
  assert.ok(clean.calls[1].includes('-detailed-exitcode'))
  assert.ok(clean.calls[1].includes('-var=release_version='))
  const pending = make('status', { exit: 2, version: release.version })
  assert.deepEqual(pending.commands, ['init', 'plan', 'show'])
  assert.ok(pending.calls[1].includes('-var=release_version=v1.2.3'))
  assert.match(pending.output, /mudanças pendentes/)
  assert.match(pending.output, /v1\.2\.2 → v1\.2\.3/)
  assert.ok(pending.output.includes(release.sha))
  assert.match(pending.output, /DNS.*public\["bot"\].*update/)
  assert.doesNotMatch(pending.output, /hugatto|sha256/)
  const failure = make('status', { exit: 1, error: true })
  assert.match(failure.output, /Consulta à produção falhou/)
  assert.match(failure.output, /erro \[oculto\]/)
  assert.ok(!existsSync(saved))
})

test('mudança exclusiva de DNS mantém a release', t => {
  const { make, next } = fixture(t)
  writeFileSync(next, JSON.stringify({
    output_changes: { release: { actions: ['no-op'], before: release, after: release } },
    resource_changes: [{ type: 'linode_domain_record', address: 'linode_domain_record.public["bot"]',
      change: { actions: ['create'] } }],
  }))
  const { output } = make('status', { exit: 2 })
  assert.match(output, /Release mantida.*v1\.2\.3/)
  assert.match(output, /DNS.*bot.*create/)
  assert.doesNotMatch(output, /→/)
})

test('plano privado fixa a versão e os digests, status não o substitui e só sim permite apply', t => {
  const { make, saved, next, applied } = fixture(t)
  const review = make('plan', { version: release.version })
  assert.deepEqual(review.commands, ['init', 'plan', 'show'])
  assert.ok(review.calls[1].includes('-var=release_version=v1.2.3'))
  assert.ok(review.output.includes('Revisão do plano — ' + plan))
  if (process.platform !== 'win32') assert.equal(statSync(saved).mode & 0o777, 0o600)
  writeFileSync(next, '{}')
  make('status', { exit: 2 })
  for (const input of ['', 'não\n', 's\n']) {
    const cancel = make('deploy', { input, error: true })
    assert.match(cancel.output, /cancelado/)
    assert.ok(!existsSync(applied))
    assert.equal(readFileSync(saved, 'utf8'), plan)
  }
  const deploy = make('deploy', { input: 'sim\n' })
  assert.deepEqual(deploy.commands, ['show', 'apply'])
  assert.match(deploy.output, /Digite sim/)
  assert.deepEqual(deploy.calls[1].slice(0, -1), ['apply', '-no-color', '-input=false'])
  assert.equal(readFileSync(applied, 'utf8'), plan)
  assert.ok(!existsSync(saved))
})

test('deploy recusa plano ausente, versão avulsa, arquivo trocado e rejeição pelo Terraform', t => {
  const { make, saved, applied } = fixture(t)
  const deploy = options => make('deploy', { input: 'sim\n', error: true, ...options })
  assert.match(deploy().output, /ausente.*make prod-plan/)
  make('plan')
  assert.match(deploy({ version: 'v3.0.0' }).output, /VERSION/)
  assert.match(deploy({ fail: 'show' }).output, /rejeitou.*make prod-plan/)
  writeFileSync(saved, 'outro plano')
  assert.match(deploy().output, /mudou.*make prod-plan/)
  make('plan')
  assert.match(deploy({ swap: 'yes' }).output, /mudou.*make prod-plan/)
  assert.ok(!existsSync(applied))
  make('plan')
  const stale = deploy({ fail: 'apply' })
  assert.deepEqual(stale.commands, ['show', 'apply'])
  assert.match(stale.output, /rejeitou.*make prod-plan/)
  assert.ok(!existsSync(saved))
})

test('falha de planejamento invalida a revisão anterior', t => {
  const { make } = fixture(t)
  make('plan')
  make('plan', { fail: 'plan', error: true })
  assert.match(make('deploy', { error: true, input: 'sim\n' }).output, /make prod-plan/)
})

test('estado, versão e credencial local são conferidos antes de chamar Terraform', t => {
  const { make, state, dotenv } = fixture(t)
  function check(pattern, version) {
    const result = make('status', { version, error: true })
    assert.match(result.output, pattern)
    assert.deepEqual(result.calls, [])
  }
  check(/VERSION/, 'latest')
  writeFileSync(dotenv, "LINODE_API_TOKEN=''\n")
  check(/LINODE_API_TOKEN/)
  rmSync(dotenv)
  check(/\.env local/)
  rmSync(state)
  check(/Estado de produção ausente/)
})
