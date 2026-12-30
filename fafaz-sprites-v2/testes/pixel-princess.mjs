import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { abrir, decodificar, gravar, hash, json, ler, lerJSON, sha } from '../src/arquivos.mjs'

const fixados = {
  'vendor/kaplay-3001.0.19.mjs': 'fb4a4ef2392e9bf95601f01ddfcf2b0bc27b46636201747dfa1c560e0ec2dac5',
  'src/kaplayCtx.js': 'c2118187d172827110a2e1195145148bd03281ac9c09dd8743c2c6dc2bdb0435',
  'src/config.js': '92866033929839bb54b34daed68f740ebb0a6bcbfb86b36b01a3a1e0f059cf9e',
  'src/assets.js': '6265866fb5b66862880182111535907eb6c48566c505bb075b67b07fc49bfb33',
  'src/animspec.js': '2be71263ccddc2a16ea681e38ba70b0c8c332d8614cdc2eb6b0f9b68b72f00ac',
  'src/controls.js': '075e0350dcfdd7495b706e4a3fa6bc5985222bb27c538aeb5d58bbd07fbc1583',
  'src/entities/player.js': '7a55d7ef153668443293dc19a4819a3ca3b113ebe8449e1d7b9aac927f37bc25',
  'src/juice.js': 'e2ffc1dadb99418ba2285c5bbc5b0da13f701d4542a9b4f184767b6b16201ad0',
}
const m = lerJSON('manifesto.json')
const commit = m.origem.pixelPrincess.commit
assert.equal(commit, 'ba20bc410b446c970df3c8fc10ad9fc31a425e28')
const url = 'https://raw.githubusercontent.com/VTvito/pixel-princess-platformer/' + commit + '/'
const arquivos = new Map()
const script = 'text/javascript; charset=utf-8'
for (const [nome, sha256] of Object.entries(fixados)) {
  const r = await fetch(url + nome, { signal: AbortSignal.timeout(25000), redirect: 'error' })
  assert.equal(r.status, 200, nome)
  const body = Buffer.from(await r.arrayBuffer())
  assert.equal(hash(body), sha256, nome)
  arquivos.set('/' + nome, { contentType: script, body })
}

const origem = 'https://encaixe.test'
const html = `<!doctype html><html lang="pt-BR">
  <meta charset="utf-8"><title>Fafaz · Ensaio local do jogador</title>
  <style>
    *{margin:0;box-sizing:border-box}body{overflow:hidden;color:#191828;font:16px Segoe UI,sans-serif}
    canvas{display:block;width:1280px;height:720px}
    .cartela{position:absolute;top:0;left:0;width:1280px;height:360px;padding:48px 52px}
    .baixo{top:360px;color:#fff4d9}h1{font-size:28px;letter-spacing:-.7px}b{float:right;font:700 16px Consolas}
    section{position:absolute;left:52px;top:270px;display:grid;grid-template-columns:repeat(7,168px);text-align:center}
    span{font-weight:600}small{display:block;font:700 14px Consolas;opacity:.8;margin-bottom:4px}
  </style>
  <canvas id="game"></canvas>
  ${['Folhas completas','Montagem no jogador'].map((nome, j) => `<div class="cartela ${j ? 'baixo' : ''}">
    <b>${j ? '00 + PEÇAS · 06 SOZINHO' : 'FAFAZ / V2 · 64 × 96'}</b><h1>${nome}</h1>
    <section>${m.visuais.map(v => '<span><small>' + v.id + '</small>' + v.nome + '</span>').join('')}</section>
  </div>`).join('')}
  <script type="module" src="/cena.mjs"></script></html>`
arquivos.set('/', { contentType: 'text/html; charset=utf-8', body: html })
arquivos.set('/manifesto.json', { contentType: 'application/json', body: ler('manifesto.json') })
arquivos.set('/src/sfx.js', { contentType: script, body: 'export function sfx() {}' })
arquivos.set('/cena.mjs', { contentType: script, body: ler('testes/cena.mjs') })
for (const { arquivo } of [...m.visuais, ...m.camadas])
  arquivos.set('/' + arquivo, { contentType: 'image/png', body: ler(arquivo) })

function conferirTela(png, quadro, esquerda) {
  const img = decodificar(png)
  assert.deepEqual([img.width, img.height], [1280, 720])
  for (const [i, v] of m.visuais.entries()) {
    const ref = abrir('frames/' + v.id + '/' + quadro.pose + '.png')
    for (const cy of [198, 558]) {
      const fundo = img.data.readUInt32LE(4 * cy * 1280)
      for (let y = 0; y < 96; y++) for (let x = 0; x < 64; x++) {
        const pos = 4 * (y * 64 + (esquerda ? 63 - x : x))
        const esperado = ref.data[pos + 3] ? ref.data.readUInt32LE(pos) : fundo
        const obtido = img.data.readUInt32LE(4 * ((cy - 48 + y) * 1280 + 136 + i * 168 - 32 + x))
        if (obtido !== esperado) assert.fail([quadro.pose, v.id, esquerda ? 'E' : 'D', cy, x, y,
          'esperado', esperado.toString(16), 'obtido', obtido.toString(16)].join(' '))
      }
    }
  }
}

const b = await chromium.launch()
const registrar = process.argv.includes('--registrar')
const erros = []
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', e => { erros.push(e.message); if (erros.length <= 6) console.error(e.message, e.stack) })
  p.on('console', e => { if (e.type() === 'error') console.error(e.text()) })
  await p.route('**/*', req => {
    const u = new URL(req.request().url())
    const arquivo = arquivos.get(u.pathname)
    if (u.origin === origem && arquivo) return req.fulfill(arquivo)
    erros.push('Recurso inesperado: ' + u.pathname)
    return req.abort()
  })
  await p.goto(origem + '/')
  await p.waitForFunction(() => window.ensaio, null, { timeout: 10000 })
  const contrato = await p.evaluate(() => [ensaio.recorte, ensaio.animacoes])
  assert.deepEqual(contrato[0], { cols: 8, rows: 3 })
  for (const [nome, a] of Object.entries(m.animacoes)) {
    const real = contrato[1][nome]
    if (a.loop) {
      assert.equal(real.speed, a.fps)
      assert.equal(real.loop, true)
      assert.deepEqual(real.frames || Array.from({ length: real.to - real.from + 1 }, (_, i) => real.from + i), a.indices)
    } else assert.equal(real, a.indices[0])
  }
  let prova
  for (const esquerda of [false, true]) {
    for (const q of m.quadros) {
      await p.evaluate(([i, e]) => {
        ensaio.quadro(i, e)
        return new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))
      }, [q.indice, esquerda])
      const img = await p.screenshot()
      if (q.indice === 4 && !esquerda) prova = img
      conferirTela(img, q, esquerda)
    }
    console.log('266 recortes do motor conferidos para a ' + (esquerda ? 'esquerda' : 'direita') + '.')
  }
  async function percurso(id, destino) {
    const origem = destino === 'E' ? 'D' : 'E'
    const tecla = { E: 'left', D: 'right' }
    await p.evaluate(v => ensaio.partida(v), { id, destino })
    async function estado(comando, nome, n) {
      await p.evaluate(valor => ensaio.mover(valor), comando)
      try {
        await p.waitForFunction(([v, d, k, total]) =>
          (ensaio.evidencia.porVisual[v].trajetos[d].vistos[k]?.length ?? 0) >= total,
          [id, destino, nome, n], { timeout: 6000 })
      } catch (e) {
        console.error(id, nome, await p.evaluate(v => ensaio.evidencia.porVisual[v], id))
        throw e
      }
    }
    await estado(null, 'idle-' + origem, 4)
    await estado(tecla[origem], 'run-' + origem, 6)
    await estado(tecla[destino], 'skid-' + destino, 1)
    await estado(tecla[destino], 'run-' + destino, 6)
    await estado('salto', 'jump-' + destino, 1)
    await estado(null, 'fall-' + destino, 1)
    await estado(null, 'land-' + destino, 1)
    await estado('hurt', 'hurt-' + destino, 1)
    await estado('celebrate', 'celebrate-' + destino, 4)
  }
  for (const { id } of m.visuais) {
    for (const destino of ['E', 'D']) await percurso(id, destino)
    console.log(id, '· movimentos conferidos nos dois sentidos')
  }
  const evidencia = await p.evaluate(() => ensaio.evidencia)
  assert.deepEqual(erros, [])
  for (const [id, ficha] of Object.entries(evidencia.porVisual)) {
    assert.deepEqual(ficha.chaves, m.visuais[Number(id)].camadas)
    for (const destino of ['E', 'D']) {
      const { vistos, salto, pouso } = ficha.trajetos[destino]
      assert(salto && pouso, id + ' faltou impulso ou compressão no pouso ' + destino)
      for (const [nome, indices] of Object.entries(vistos)) {
        const anim = m.animacoes[nome.slice(0, -2)]
        assert(indices.every(i => anim.indices.includes(i)), nome + ' ' + indices)
      }
      for (const [nome, a] of Object.entries(m.animacoes)) {
        const lado = nome === 'idle' ? destino === 'E' ? 'D' : 'E' : destino
        assert.deepEqual(vistos[nome + '-' + lado], a.indices, nome + ' ' + lado)
      }
    }
  }
  if (registrar) {
    gravar('revisao/jogador.png', prova)
    gravar('revisao/jogador.json', json({
      commit, manifesto: sha('manifesto.json'), navegador: b.version(), comparacoesRGBA: 532,
      captura: sha('revisao/jogador.png'), data: new Date().toISOString(),
      escopo: 'Cena virtual isolada. Jogador, controles, física, animações e carregador originais. Catálogo em memória somente com Fafaz. Sem som, fases ou progressão.',
      ...evidencia,
    }))
  }
  console.log('Sete atores com movimento, freada, salto, queda, pouso, dano e comemoração.', evidencia.verificacoes, 'sincronizações.')
} finally { await b.close() }
