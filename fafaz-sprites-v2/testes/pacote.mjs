// Ensaio do ZIP sem acesso à rede, à V1 ou à pasta de originais.
import assert from 'node:assert/strict'
import { mkdtempSync, realpathSync, rmSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { buffer } from 'node:stream/consumers'
import { chromium, firefox, webkit } from 'playwright'
import { caminho, gravar, ler, yauzl } from '../src/arquivos.mjs'
import { conteudo, verificarZip } from '../src/pacote.mjs'

const dados = ler('fafaz-v2.zip'), arquivos = conteudo()
await verificarZip(dados, arquivos)
const pai = realpathSync(caminho('revisao'))
const tmp = mkdtempSync(join(pai, '.zip-v2-'))
const dir = join(tmp, 'fafaz-sprites-v2')
const url = pathToFileURL(join(dir, 'preview')).href + '/'

async function ensaiar(motor) {
  const b = await motor.launch()
  try {
    const contexto = await b.newContext({ offline: true, reducedMotion: 'reduce', acceptDownloads: true })
    const erros = []
    contexto.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('blob:')) erros.push(r.url()) })
    contexto.on('weberror', err => erros.push(err.error().message))
    const p = await contexto.newPage()
    const falhas = []
    p.on('requestfailed', r => falhas.push(r.url()))
    await p.goto(url + 'index.html')
    await p.waitForSelector('[data-pronto=true]', { timeout: 5000 })
    assert.equal(await p.getAttribute('#palco', 'data-rodando'), 'false')
    await p.click('#visuais [data-valor="5"]')
    await p.click('#modo [data-valor=comparar]')
    await p.click('#sentido [data-valor=esquerda]')
    await p.click('#indices [data-valor="17"]')
    const [download] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), p.click('#download')])
    assert(readFileSync(await download.path()).equals(ler('sheets/visuais/05.png')))
    assert.equal(await p.getAttribute('#palco', 'data-indice'), '17')
    await p.click('#modo [data-valor=trocas]')
    assert.equal(await p.locator('#personagens figure').count(), 4)
    for (const [nome, w, h] of [['direita.png',1536,896], ['esquerda.png',1536,896], ['animacoes.gif',1120,408]]) {
      const tamanho = await p.evaluate(async arq => {
        const img = new Image()
        img.src = arq
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      }, nome)
      assert.deepEqual(tamanho, [w, h], nome)
    }
    assert.deepEqual(falhas, [])
    // As páginas comparativas têm a prancha pronta como alternativa às ilustrações HD.
    for (const [html, png] of [['referencias.html#ref-05-idle-01','referencias.png'], ['prova.html','prova-inicial.png']]) {
      const aba = await contexto.newPage()
      await aba.goto(url + html, { waitUntil: 'commit' })
      await aba.waitForURL(url + png, { timeout: 6000 })
      const medidas = await aba.evaluate(async () => {
        const img = document.images[0]
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      })
      assert.deepEqual(medidas, [1280, 720])
      await aba.close()
    }
    assert.deepEqual(erros, [])
    console.log(motor.name(), '· prévia extraída, download e pranchas offline conferidos.')
  } finally { await b.close() }
}

try {
  const zip = await yauzl.fromBufferPromise(dados, { lazyEntries: true, strictFileNames: true })
  try {
    for await (const entrada of zip.eachEntry()) {
      const rel = entrada.fileName.slice('fafaz-sprites-v2/'.length)
      assert(arquivos.includes(rel))
      gravar(join(dir, rel), await buffer(await zip.openReadStreamPromise(entrada)))
    }
  } finally { zip.close() }
  for (const motor of [chromium, firefox, webkit]) await ensaiar(motor)
} finally {
  const real = realpathSync(tmp)
  assert.equal(dirname(real), pai)
  assert(basename(real).startsWith('.zip-v2-'))
  rmSync(real, { recursive: true })
}
