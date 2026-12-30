// Preloaded only by the Make fixture. No Terraform, providers or network.
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join, resolve } from 'node:path'

childProcess.spawnSync = (executable, args, { cwd, env }) => {
  const [command] = args
  const dir = resolve('.fliperama', 'dns')
  assert.equal(executable, 'terraform')
  assert.equal(resolve(cwd), resolve('infra/terraform/dns'))
  assert.equal(env.TF_WORKSPACE, 'default')
  assert.equal(env.LINODE_TOKEN, ['plan', 'apply'].includes(command) ? 'token-ficticio' : undefined)
  for (const key of ['LINODE_API_TOKEN', 'LINODE_DEBUG', 'TF_LOG', 'TF_LOG_PATH', 'TF_LOG_PROVIDER',
    'TF_CLI_ARGS_plan', 'TF_CLI_ARGS_apply', 'TF_VAR_release_version', 'OUTRO_SEGREDO']) {
    assert.equal(env[key], undefined)
  }
  assert.doesNotMatch(args.join(' '), /token-ficticio/)
  appendFileSync('calls', JSON.stringify(args) + '\n')
  const fail = env.FAIL === command
  let status = fail ? 1 : 0
  let stdout = ''
  if (command === 'init') {
    assert.ok(args.includes('-backend-config=path=' + join(dir, 'terraform.tfstate')))
    assert.ok(args.includes('-reconfigure'))
  } else if (command === 'plan') {
    const file = args.find(arg => arg.startsWith('-out=')).slice(5)
    assert.ok(file.startsWith(join(dir, '.prod-')))
    if (!fail) {
      writeFileSync(file, readFileSync('next-plan'))
      if (args.includes('-detailed-exitcode')) status = Number(env.EXIT)
    }
  } else if (command === 'show') {
    const plan = readFileSync(args.at(-1), 'utf8')
    stdout = args.includes('-json') ? plan : 'Revisão do plano — ' + plan + '\n'
    if (env.SWAP) writeFileSync(args.at(-1), 'plano trocado')
  } else {
    assert.equal(command, 'apply')
    writeFileSync('applied', readFileSync(args.at(-1)))
    stdout = 'Aplicação de teste\n'
  }
  if (status === 1) return { status, stderr: 'erro token-ficticio\n', stdout: 'token-ficticio\n' }
  return { status, stdout, stderr: '' }
}
syncBuiltinESMExports()
