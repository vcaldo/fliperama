import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { versionPattern } from './images.mjs'

const action = process.argv[2]
const version = process.env.VERSION
const dir = join(homedir(), '.fliperama', 'dns')
const state = join(dir, 'terraform.tfstate')
const saved = join(dir, 'prod.tfplan')
const receipt = saved + '.sha256'
const retry = 'Gere e revise outro plano com make prod-plan.'
const isFile = path => statSync(path, { throwIfNoEntry: false })?.isFile()
const checksum = file => createHash('sha256').update(readFileSync(file)).digest('hex')

function credential() {
  let contents
  try {
    contents = readFileSync('.env', 'utf8')
  } catch {
    throw Error('Não foi possível ler o .env local com LINODE_API_TOKEN.')
  }
  const line = contents.split(/\r?\n/).find(s => /^\s*LINODE_API_TOKEN\s*=/.test(s))
  const match = line?.slice(line.indexOf('=') + 1).match(/^\s*(?:"([^"]*)"|'([^']*)'|([^\s#]*))\s*(?:#.*)?$/)
  const token = match?.slice(1).find(value => value !== undefined)?.trim()
  if (!token || token.includes('\0')) throw Error('LINODE_API_TOKEN ausente ou inválido no .env local.')
  return token
}

function terraformClient(token) {
  // Ignore inherited flags, workspace, credentials and provider debug settings.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/^(TF_|LINODE_|VERSION$|NODE_DEBUG$)/i.test(key)))
  env.TF_WORKSPACE = 'default'
  return (command, args, failure) => {
    const authenticate = command === 'plan' || command === 'apply'
    const result = spawnSync('terraform', [command, '-no-color', ...args], {
      cwd: 'infra/terraform/dns', env: authenticate ? { ...env, LINODE_TOKEN: token } : env,
      encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
    })
    const redact = text => text.replaceAll(token, '[oculto]')
    if (result.stderr) process.stderr.write(redact(result.stderr))
    if (result.error) throw Error(failure + ' Erro ao executar Terraform (' + result.error.code + ').')
    if (result.status !== 0 && !(result.status === 2 && args.includes('-detailed-exitcode'))) {
      if (result.stdout && !args.includes('-json')) process.stderr.write(redact(result.stdout))
      throw Error(failure)
    }
    return { status: result.status, output: redact(result.stdout) }
  }
}

function changes(plan) {
  console.log('Produção com mudanças pendentes.')
  const release = plan.output_changes?.release
  const selected = release?.after ?? plan.planned_values?.outputs?.release?.value
  if (selected?.version) {
    const previous = release?.before?.version
    const from = previous && previous !== selected.version ? previous + ' → ' : ''
    const label = release?.actions.includes('no-op') ? 'Release mantida' : 'Release selecionada'
    console.log(label + ' — ' + from + selected.version + ' (' + selected.sha + ')')
  }
  for (const { address, type, change } of plan.resource_changes ?? []) {
    if (change.actions.every(action => action === 'no-op')) continue
    const label = type === 'linode_domain_record' ? 'DNS' : 'Recurso'
    console.log(label + ' — ' + address + ' (' + change.actions.join(', ') + ')')
  }
  for (const [name, change] of Object.entries(plan.output_changes ?? {})) {
    if (name !== 'release' && !change.actions.includes('no-op')) console.log('Saída — ' + name)
  }
}

async function confirmed() {
  const input = createInterface({ input: process.stdin })
  process.stdout.write('Aplicar este plano em PRODUÇÃO? Digite sim para confirmar: ')
  for await (const line of input) return line === 'sim'
  return false
}

async function deploy(terraform, file) {
  if (!isFile(saved) || !isFile(receipt)) throw Error('Plano revisado ausente. ' + retry)
  const reviewed = readFileSync(receipt, 'utf8')
  const changed = 'O plano mudou após a revisão. ' + retry
  if (checksum(saved) !== reviewed) throw Error(changed)
  process.stdout.write(terraform('show', [saved], 'Terraform rejeitou o plano salvo. ' + retry).output)
  if (!await confirmed()) throw Error('Deploy cancelado. Nenhuma alteração aplicada.')

  // Claim the file for this invocation and verify it again after confirmation.
  try {
    renameSync(saved, file)
  } catch {
    throw Error('Não foi possível acessar o plano revisado. ' + retry)
  }
  if (checksum(file) !== reviewed) throw Error(changed)
  rmSync(receipt, { force: true })
  console.log('Aplicando o plano revisado em produção…')
  process.stdout.write(terraform('apply', ['-input=false', file],
    'Terraform rejeitou o plano ou falhou na aplicação. Verifique o estado. ' + retry).output)
}

function plan(terraform, file) {
  const status = action === 'prod-status'
  if (!status) rmSync(receipt, { force: true })
  terraform('init', ['-input=false', '-reconfigure', '-lockfile=readonly', '-backend-config=path=' + state],
    'Falha ao inicializar o backend local do Terraform.')
  const args = ['-input=false', '-out=' + file, '-var=release_version=' + (version || '')]
  if (status) args.push('-detailed-exitcode')
  const result = terraform('plan', args, 'Falha ao gerar o plano do Terraform.')
  if (status) {
    if (result.status === 0) return console.log('Produção sem mudanças.')
    const json = terraform('show', ['-json', file], 'Falha ao consultar as mudanças.').output
    return changes(JSON.parse(json))
  }
  process.stdout.write(terraform('show', [file], 'Falha ao exibir o plano. ' + retry).output)
  chmodSync(file, 0o600)
  const digest = checksum(file)
  renameSync(file, saved)
  writeFileSync(receipt, digest, { mode: 0o600 })
  console.log('Plano salvo em ' + saved + '. Após a revisão, use make prod-deploy.')
}

async function main() {
  if (!['prod-status', 'prod-plan', 'prod-deploy'].includes(action)) throw Error('Comando inválido.')
  if (version && action === 'prod-deploy') throw Error('Use VERSION apenas em prod-status ou prod-plan.')
  if (version && !versionPattern.test(version)) throw Error('Use uma versão como VERSION=v1.2.3.')
  const info = statSync(state, { throwIfNoEntry: false })
  if (!info?.isFile() || !info.size) throw Error('Estado de produção ausente ou vazio em ' + state)
  const terraform = terraformClient(credential())
  process.umask(0o077)
  const temp = mkdtempSync(join(dir, '.prod-'))
  const file = join(temp, 'rollout.tfplan')
  try {
    if (action === 'prod-deploy') await deploy(terraform, file)
    else plan(terraform, file)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

try {
  await main()
} catch (error) {
  console.error(action === 'prod-status' ? 'Consulta à produção falhou.' : 'Erro.', error.message)
  process.exitCode = 1
}
