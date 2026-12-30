import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright'
import { caminho, gravar, json, ler, lerJSON, sha } from '../src/arquivos.mjs'

const m = lerJSON('manifesto.json'), erros = []
const guardar = process.argv.includes('--registrar')
const fontes = ['index.html', 'estudio.js', 'estudio.css', 'identidade.css', 'vila.js', 'marca.js', 'dados.js', 'downloads.js',
  'prova.html', 'prova-inicial.png', 'referencias.html', 'referencias.png', 'direita.png', 'esquerda.png', 'animacoes.gif']
const resultados = {
  manifesto: sha('manifesto.json'), motores: {}, ciclos: [],
  previa: Object.fromEntries(fontes.map(f => ['preview/' + f, sha('preview/' + f)])),
}
const origem = 'https://fafaz.test'
const html = pathToFileURL(caminho('preview/index.html')).href
const view = { width: 1280, height: 720 }

function falhas(page) {
  page.on('pageerror', e => erros.push(e.message))
  page.on('console', e => { if (e.type() === 'error') erros.push(e.text()) })
  page.on('requestfailed', req => erros.push(req.url() + ': ' + req.failure()?.errorText))
}

async function linkLocal(browser) {
  const page = await browser.newPage({ viewport: view, acceptDownloads: true })
  falhas(page)
  await page.goto(html)
  await page.waitForSelector('[data-pronto=true]')
  await page.waitForFunction(() => document.getElementById('palco').dataset.indice !== '4')
  await page.click('#play')
  assert.equal(await page.getAttribute('#palco', 'data-rodando'), 'false')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('f')
  assert.equal(await page.getAttribute('#sentido [aria-pressed=true]', 'data-valor'), 'esquerda')
  await page.keyboard.press('c')
  assert(await page.isChecked('#colisao'))
  assert.deepEqual(await page.locator('.arquivos a').evaluateAll(a => a.map(item => item.getAttribute('href'))),
    ['animacoes.gif', 'direita.png', 'esquerda.png', '../manifesto.json'])
  await page.locator('h1').evaluate(() => document.activeElement.blur())
  await page.keyboard.press('Space')
  assert.equal(await page.getAttribute('#palco', 'data-rodando'), 'true')
  await page.click('#visuais [data-valor="5"]')
  await page.click('#indices [data-valor="17"]')
  const arquivos = [
    ['#download', 'sheets/visuais/05.png', 'fafaz-05.png'],
    ['#nativo', 'nativos/05/celebrate-03.png', 'fafaz-05-celebrate-03-16x24.png'],
    ['#quadro', 'frames/05/celebrate-03.png', 'fafaz-05-celebrate-03-64x96.png'],
    ['#pilha a:last-child', 'sheets/camadas/cape.png', 'fafaz-cape.png'],
  ]
  for (const [botao, arquivo, nome] of arquivos) {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 5000 }),
      page.click(botao),
    ])
    assert.equal(download.suggestedFilename(), nome)
    assert((await readFile(await download.path())).equals(ler(arquivo)), 'Conteúdo incorreto de ' + arquivo)
    assert.equal(page.url(), html)
    assert.equal(await page.getAttribute('#palco', 'data-indice'), '17')
    await download.delete()
  }
  await page.goto(await page.locator('#original').evaluate(a => a.href))
  assert.equal(await page.locator('figure:target').getAttribute('id'), 'ref-05-idle-01')
  assert.equal(await page.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.decode()))
    return document.images.length
  }), 16)
  await page.goto(pathToFileURL(caminho('preview/prova.html')).href)
  assert.equal(await page.evaluate(async () => {
    await Promise.all([...document.images].map(img => img.decode()))
    return document.images.length
  }), 23)
  await page.close()
  return arquivos.length
}

// A origem virtual atende somente os arquivos de arte. Permite getImageData sem
// relaxar a política de segurança de file:// nem expor um servidor local.
async function local(page) {
  falhas(page)
  await page.route('**/*', route => {
    const { origin, pathname } = new URL(route.request().url())
    const arquivo = pathname.slice(1)
    if (origin !== origem || !/^(?:preview|sheets|nativos|frames)\/[a-z\d./-]+$/i.test(arquivo) || arquivo.includes('..'))
      return route.abort()
    return route.fulfill({ path: caminho(arquivo) })
  })
  await page.goto(origem + '/preview/index.html')
  await page.waitForSelector('[data-pronto=true]', { timeout: 8000 })
}

async function verificarPixels(page) {
  return page.evaluate(async m => {
    const selecionar = (grupo, valor) => document.querySelector('#' + grupo + ' [data-valor="' + valor + '"]').click()
    const ver = (cond, msg) => { if (!cond) throw Error(msg) }
    const palco = document.querySelector('#palco')
    const ler = c => new Uint32Array(c.getContext('2d').getImageData(0, 0, 64, 96).data.buffer)
    const esperado = document.createElement('canvas')
    esperado.width = 64
    esperado.height = 96
    const ctx = esperado.getContext('2d', { willReadFrequently: true })
    let afericoes = 0
    const botao = id => document.getElementById(id)
    selecionar('modo', 'comparar')
    for (const [j, v] of m.visuais.entries()) {
      selecionar('visuais', j)
      ver(botao('download').href.endsWith(v.arquivo), 'Arquivo de download')
      const telas = [...palco.querySelectorAll('canvas[data-folhas]')]
      ver(telas.length === 2, 'Comparação exige duas telas')
      ver(telas[0].dataset.folhas === v.id, 'Folha errada')
      ver(telas[1].dataset.folhas === [v.base, ...v.camadas].join(','), 'Pilha errada')
      for (const f of m.quadros) {
        selecionar('indices', f.indice)
        const id = v.id + '/' + f.pose + '.png'
        const nomeRef = v.id === '00' && f.indice === 1 ? 'idle-02' : 'idle-01'
        ver(botao('original').hash === '#ref-' + v.id + '-' + nomeRef, 'Referência ' + id)
        ver(botao('quadro').href.endsWith('frames/' + id), 'Link do quadro ' + id)
        ver(botao('nativo').href.endsWith('nativos/' + id), 'Link do nativo ' + id)
        ver(palco.dataset.indice === String(f.indice), 'Índice ' + id)
        ver(palco.dataset.rodando === 'false', 'Célula não pausou')
        ver(botao('pose').textContent === f.pose, 'Nome ' + id)
        const png = new Image()
        png.src = '../frames/' + id
        await png.decode()
        ctx.clearRect(0, 0, 64, 96)
        ctx.drawImage(png, 0, 0)
        const ref = ler(esperado)
        for (const sentido of ['direita', 'esquerda']) {
          selecionar('sentido', sentido)
          for (const tela of telas) {
            const real = ler(tela)
            for (let i = 0; i < real.length; i++) {
              const x = i % 64
              const comp = sentido === 'direita' ? i : i + 63 - 2 * x
              if (real[i] !== ref[comp]) throw Error('Pixel ' + i + ': ' + id + ', ' + sentido + ', ' + tela.dataset.folhas)
            }
            afericoes++
          }
        }
      }
    }
    ver(document.querySelectorAll('#indices button:disabled').length === 5, 'Reserva')
    selecionar('modo', 'trocas')
    selecionar('animacoes', 'run')
    botao('play').click()
    for (const i of [4, 5, 6, 7, 8, 9]) {
      selecionar('sequencia', i)
      for (const sentido of ['direita', 'esquerda']) {
        selecionar('sentido', sentido)
        const coluna = [...palco.querySelectorAll('figure')]
        ver(coluna.map(f => f.dataset.visual).join() === '03,04,05,06', 'Ordem das trocas')
        let b = null
        for (const [n, f] of coluna.entries()) {
          const v = m.visuais[n + 3], c = f.querySelector('canvas'), box = c.getBoundingClientRect()
          ver(c.dataset.folhas === [v.base, ...v.camadas].join(','), 'Trocas de ' + v.id)
          ver(b === null || b === box.bottom, 'Pés desalinhados')
          b = box.bottom
          const r = f.getBoundingClientRect()
          ver(Math.abs((r.left + r.right - box.left - box.right) / 2) <= 1, 'Eixo fora do centro')
          const png = new Image()
          png.src = '../frames/' + v.id + '/' + m.quadros[i].pose + '.png'
          await png.decode()
          ctx.clearRect(0, 0, 64, 96)
          ctx.drawImage(png, 0, 0)
          const ref = ler(esperado), real = ler(c)
          ver(real.every((p, k) => p === ref[sentido === 'direita' ? k : k + 63 - 2 * (k % 64)]), 'Troca ' + i + ' · ' + v.id)
        }
      }
    }
    selecionar('modo', 'camadas')
    selecionar('visuais', 6)
    ver(palco.querySelector('figure canvas').dataset.folhas === '06', 'Igreja com camada antiga')
    selecionar('modo', 'folha')
    while (!botao('reduzir').disabled) botao('reduzir').click()
    botao('colisao').click()
    for (let i = 1; i <= 4; i++) {
      const sprite = palco.querySelector('.sprite')
      const c = sprite.getBoundingClientRect()
      const guia = getComputedStyle(sprite, '::after')
      ver(c.width === i * 64 && c.height === i * 96, 'Escala ' + i)
      ver(Math.abs(parseFloat(guia.width) - 40 * i) < .1 && Math.abs(parseFloat(guia.height) - 92 * i) < .1, 'Guia de colisão')
      if (i < 4) botao('ampliar').click()
    }
    botao('colisao').click()
    for (const f of ['dia', 'noite', 'escuro', 'claro', 'grade']) {
      selecionar('fundos', f)
      ver(palco.dataset.fundo === f, 'Fundo ' + f)
      ver(botao('vila').hidden === !['dia', 'noite'].includes(f), 'Cena ' + f)
    }
    for (const [nome, a] of Object.entries(m.animacoes)) {
      selecionar('animacoes', nome)
      if (a.loop) botao('play').click()
      ver(botao('play').disabled === !a.loop, 'Pausa ' + nome)
      ver(palco.dataset.rodando === 'false', 'Parado ' + nome)
      ver(palco.dataset.indice === String(a.indices[0]), 'Primeiro quadro ' + nome)
      if (a.loop) {
        for (const i of [...a.indices.slice(1), a.indices[0]]) {
          botao('avancar').click()
          ver(palco.dataset.indice === String(i), 'Avanço ' + nome)
        }
        botao('voltar').click()
        ver(palco.dataset.indice === String(a.indices.at(-1)), 'Volta ' + nome)
      }
    }
    return { afericoes, trocas: 48, fundos: 5, escalas: 4 }
  }, m)
}

async function testarTelas(page) {
  const tamanhos = [[1280,720], [1024,768], [981,780], [844,390], [768,1024], [550,810], [390,844], [320,568]]
  for (const [width, height] of tamanhos) {
    await page.setViewportSize({ width, height })
    await page.evaluate(async () => {
      for (const modo of ['comparar', 'trocas', 'folha']) {
        document.querySelector('#modo [data-valor="' + modo + '"]').click()
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        if (document.documentElement.scrollWidth > innerWidth) throw Error('Rolagem horizontal em ' + innerWidth)
        for (const item of document.querySelectorAll('#personagens figure')) {
          const box = item.getBoundingClientRect(), c = item.querySelector('canvas').getBoundingClientRect()
          if (c.width > box.width || c.top < box.top || c.right > innerWidth || c.left < 0)
            throw Error('Recorte em ' + innerWidth + ', ' + modo)
        }
      }
    })
  }
  return tamanhos.length
}

// Reprodução real com requestAnimationFrame. Mede uma volta completa de cada ciclo.
async function medir(page, animacao, direcao) {
  const a = m.animacoes[animacao]
  const trilha = await page.evaluate(async ({ animacao, direcao, passos }) => {
    const clicar = (id, x) => document.querySelector('#' + id + ' [data-valor="' + x + '"]').click()
    clicar('modo', 'trocas')
    clicar('sentido', direcao)
    clicar('animacoes', animacao)
    const palco = document.querySelector('#palco')
    return new Promise((ok, falha) => {
      const tempo = setTimeout(() => falha(Error('Sem reprodução')), 4500)
      const trilha = []
      const obs = new MutationObserver(() => {
        trilha.push([Number(palco.dataset.indice), performance.now()])
        if (trilha.length === passos + 1) {
          obs.disconnect()
          clearTimeout(tempo)
          document.querySelector('#play').click()
          ok(trilha)
        }
      })
      obs.observe(palco, { attributes: true, attributeFilter: ['data-indice'] })
    })
  }, { animacao, direcao, passos: a.indices.length })
  const vistos = trilha.map(l => l[0])
  const esperado = [...a.indices.slice(1), a.indices[0], a.indices[1]]
  const fps = a.indices.length * 1000 / (trilha.at(-1)[1] - trilha[0][1])
  assert.deepEqual(vistos, esperado, direcao + '/' + animacao)
  assert(Math.abs(fps - a.fps) / a.fps < .14, animacao + ' a ' + fps + ' fps')
  return { animacao, direcao, vistos, fps: Number(fps.toFixed(2)) }
}

for (const [nome, motor] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await motor.launch()
  try {
    const downloads = await linkLocal(browser)
    const page = await browser.newPage({ viewport: view })
    await local(page)
    const pixels = await verificarPixels(page)
    assert.equal(pixels.afericoes, 532)
    if (nome === 'chromium') {
      for (const direcao of ['direita', 'esquerda']) {
        for (const animacao of ['idle','run','celebrate'])
          resultados.ciclos.push(await medir(page, animacao, direcao))
      }
    }
    const telas = await testarTelas(page)
    resultados.motores[nome] = { versao: browser.version(), ...pixels, telas, arquivoLocal: true, downloads }
    console.log(nome, resultados.motores[nome])
  } finally { await browser.close() }
}
assert.deepEqual(erros, [])
if (guardar) gravar('revisao/navegadores.json', json({ data: new Date().toISOString(), ...resultados }))
console.log('Prévia aprovada nos três motores.', resultados.ciclos)
