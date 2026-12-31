import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { destinations, verifyLaunch } from './compose/launch.js'

const code = 'a'.repeat(43)
const page = 'https://hugatto.fliperama.fun/games/hugatto/telegram'
const launch = page + '#code=' + code

test('os comandos e links t.me do catálogo correspondem aos jogos do ensaio', () => {
  const rows = readFileSync('README.md', 'utf8').split('\n').filter(row => /^\|.*\(games\/[^/]+\/README\.md\)/.test(row))
  const commands = []
  for (const row of rows) {
    const command = row.match(/`\/([a-z0-9_]+)`/)?.[1]
    assert.ok(Object.hasOwn(destinations, command), 'Comando sem jogo no ensaio — ' + command)
    const { id, mount } = destinations[command]
    assert.ok(row.includes('(games/' + id + '/README.md)'), command + ' — pasta incorreta')
    const links = [...row.matchAll(/\]\(([^)]+)\)/g)].slice(1)
    assert.ok(links.length, command + ' — falta link de abertura')
    for (const [, link] of links) {
      assert.ok(link === 'https://t.me/fliperamagamesbot?game=' + command ||
        link === 'https://' + command + '.fliperama.fun' + mount + '/', command + ' — link do catálogo incorreto')
    }
    commands.push(command)
  }
  assert.deepEqual(commands.sort(), Object.keys(destinations).sort())
})

test('rejeita jogo inexistente e URL inválida antes da requisição, sem exibir o código', async () => {
  let requests = 0
  const http = () => { requests++ }
  await assert.rejects(verifyLaunch('fantasma', launch, http), /sem destino/)
  for (const value of [
    undefined, 'inválida', page, page + '?code=' + code, launch + '&code=' + code,
    launch.replace('https:', 'http:'), launch.replace('https://', 'https://user@'),
    launch.replace('hugatto.fliperama.fun', 'outro.fliperama.fun'), launch.replace('/telegram', '/inexistente'),
  ]) {
    await assert.rejects(verifyLaunch('hugatto', value, http), error =>
      error.message.includes('URL') && !error.message.includes(code))
  }
  assert.equal(requests, 0)
})

test('Submaré recusa callback para outro jogo e uma entrada trocada no proxy', async () => {
  const url = 'https://submare.fliperama.fun/games/submare/telegram#code=' + code
  await assert.rejects(verifyLaunch('submare', launch, () => assert.fail()), /URL/)
  await assert.rejects(verifyLaunch('submare', url, () => ({
    status: 200, headers: { 'content-type': 'text/html' }, text: readFileSync('games/frisbee/public/index.html', 'utf8'),
  })), /HTML de outro jogo/)
})

test('rejeita redirecionamento, 404, HTML de outro jogo e assets ausentes ou com tipo incorreto', async () => {
  const html = { status: 200, headers: { 'content-type': 'text/html' }, text: readFileSync('games/hugatto/public/index.html', 'utf8') }
  for (const status of [302, 404]) {
    await assert.rejects(verifyLaunch('hugatto', launch, () => ({ status })), /falha ao abrir/)
  }
  await assert.rejects(verifyLaunch('hugatto', launch, () => ({
    ...html, text: readFileSync('games/frisbee/public/index.html', 'utf8'),
  })), /HTML de outro jogo/)
  for (const asset of [{ status: 404 }, html]) {
    await assert.rejects(verifyLaunch('hugatto', launch, (game, path) => {
      assert.equal(game, 'hugatto')
      assert.ok(!path.includes('#'))
      return path === '/games/hugatto/telegram' ? html : asset
    }), /access\.js/)
  }
})
