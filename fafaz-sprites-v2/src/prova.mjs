import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { caminho, gravar, existe, ler, preservar } from './arquivos.mjs'
import assert from 'node:assert/strict'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.goto(pathToFileURL(caminho('preview/prova.html')).href)
  const medidas = await page.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.decode()))
    return [...document.images].map(img => [img.clientWidth, img.clientHeight])
  })
  assert.equal(medidas.length, 23)
  for (let i = 0; i < 15; i++) assert.deepEqual(medidas[i], i < 10 ? [64, 96] : [128, 192])
  async function guardar(nome) {
    const png = await page.screenshot()
    if (existe(nome)) {
      if (ler(nome).equals(png)) return
      if (!process.argv.includes('--revisar')) throw Error('Prova preservada. Use --revisar para arquivar e atualizar ' + nome)
      preservar(nome)
    }
    gravar(nome, png)
  }
  await guardar('preview/prova-inicial.png')
  console.log('Prova de 1280 × 720, 5 poses, 2 fundos e 8 originais.')
  await page.goto(pathToFileURL(caminho('preview/referencias.html')).href)
  const pares = await page.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.decode()))
    return [...document.images].map(img => [img.naturalWidth, img.naturalHeight, img.clientWidth, img.clientHeight])
  })
  assert.equal(pares.length, 16)
  for (const [j, p] of pares.entries()) assert.deepEqual(p, j % 2 ? [64, 96, 128, 192] : [1024, 1536, 156, 234])
  await guardar('preview/referencias.png')
  console.log('Prancha de 1280 × 720, 8 pares de referências e sprites.')
} finally {
  await browser.close()
}
