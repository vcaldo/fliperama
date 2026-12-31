import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Service / Telegram short name -> source directory and public mount.
export const destinations = {
  hugatto: { id: 'hugatto', mount: '/games/hugatto' },
  tabelinha: { id: 'frisbee', mount: '' },
  submare: { id: 'submare', mount: '/games/submare' },
  piruckle: { id: 'piruckle', mount: '/games/piruckle' },
  vestiario: { id: 'vestiario', mount: '/games/vestiario' },
}

export async function verifyLaunch(game, value, http) {
  assert.ok(Object.hasOwn(destinations, game), 'Jogo sem destino de teste')
  const { id, mount } = destinations[game]
  const path = mount ? mount + '/telegram' : '/'
  const prefix = 'https://' + game + '.fliperama.fun' + path + '#code='
  // Check the raw URL before parsing. Never print a session URL or send its fragment to Caddy.
  assert.ok(typeof value === 'string' && value.startsWith(prefix) &&
    /^[A-Za-z0-9_-]{43}$/.test(value.slice(prefix.length)), game + ' — URL ou código de abertura inválido')
  const url = new URL(value)
  const page = await http(game, url.pathname)
  const root = 'games/' + id + '/public/'
  assert.equal(page.status, 200, game + ' — falha ao abrir o destino do Telegram')
  assert.match(page.headers['content-type'] || '', /^text\/html\b/i)
  assert.ok(page.text === readFileSync(root + 'index.html', 'utf8'), game + ' — HTML de outro jogo ou página incompleta')

  assert.ok(page.text.includes('Abra este jogo pelo Telegram') && page.text.includes('https://t.me/fliperamagamesbot?game=' + game))
  await verifyAssets(game, page, url, http)
  return { origin: url.origin, code: value.slice(prefix.length) }
}

export async function verifyAssets(game, page, url, http) {
  const script = page.text.match(/<script\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1]
  const style = page.text.match(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/i)?.[1]
  for (const [file, type] of [[script, /^(text|application)\/javascript\b/i], [style, /^text\/css\b/i]]) {
    assert.ok(file, game + ' — script ou folha de estilo ausente')
    const asset = new URL(file, url)
    assert.equal(asset.origin, url.origin, game + ' — asset fora do domínio do jogo')
    const result = await http(game, asset.pathname)
    const label = game + ' — ' + asset.pathname
    assert.equal(result.status, 200, label)
    assert.match(result.headers['content-type'] || '', type, label)
    assert.ok(result.text.trim(), label + ' vazio')
  }
}
