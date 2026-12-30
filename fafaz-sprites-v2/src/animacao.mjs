// Prova animada opcional. O visualizador lê as folhas, nunca este GIF.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { abrir, ampliar, caminho, codificar, decodificar, existe, gravar, imagem, ler, lerJSON, preservar } from './arquivos.mjs'
import { espelhar } from './conferencia.mjs'
import { cores } from './paleta.mjs'

const m = lerJSON('manifesto.json'), width = 1120, height = 408
const apoio = height - 38
const nomes = ['Baile', 'Coturnos', 'Jeans', 'Morcego', 'Bandana', 'Metaleiro', 'Irmão Fafaz']
const cenarios = {}
const b = await chromium.launch()
try {
  const page = await b.newPage({ viewport: { width, height } })
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <style>
      * { margin:0; box-sizing:border-box } body { background:#191828; font-family:Segoe UI,sans-serif; color:#f7f3e7 }
      header { height:64px; display:flex; align-items:center; padding:0 28px }
      .marca { width:150px; height:36px } svg { display:block; width:100%; height:100%; fill:currentColor }
      h1 { margin-left:20px; padding-left:20px; border-left:1px solid #676273; font-size:22px; letter-spacing:-.7px }
      p { color:#6decd9; font:700 17px Consolas; letter-spacing:1px; margin-left:auto; text-transform:uppercase }
      canvas { display:block; image-rendering:pixelated; position:absolute; left:0 }
      main { position:relative }
      footer { position:absolute; width:100%; bottom:0; height:38px; border-top:4px solid #ffce4d; display:flex; align-items:center; background:#191828 }
      footer div { flex:1; text-align:center; font-size:15px; font-weight:650 }
      b { font:700 15px Consolas; color:#ffce4d; padding-right:7px }
    </style>
    <header><div class="marca"></div><h1>Do baile à igreja</h1><p></p></header>
    <main><canvas></canvas></main>
    <footer>${nomes.map((n, i) => '<div><b>0' + i + '</b>' + n + '</div>').join('')}</footer>`)
  for (const nome of ['marca.js', 'vila.js']) await page.addScriptTag({ content: ler('preview/' + nome).toString() })
  for (const fundo of ['dia', 'noite']) {
    await page.evaluate(f => window.desenharVila(document.querySelector('canvas'), f, 1120, 344, true), fundo)
    for (const [k, a] of Object.entries(m.animacoes)) {
      const texto = a.nome + (a.fps ? '  ·  ' + a.fps + ' fps' : '')
      await page.locator('header p').evaluate((p, texto) => p.textContent = texto, texto)
      cenarios[fundo + k] = decodificar(await page.screenshot())
    }
  }
} finally { await b.close() }

// Os tempos de GIF são centésimos. Arredondar só os instantes acumulados,
// para a corrida de 14 fps não adiantar um centésimo a cada sete quadros.
const linhas = [], quadros = new Map(), sprites = new Map()
let t = 0
for (const tema of ['dia', 'noite']) {
  function mostrar(k, i, tempo, salto = 0) {
    const nome = tema + '-' + i + '-' + salto + '.png'
    if (!quadros.has(nome)) {
      const dados = Buffer.from(cenarios[tema + k].data)
      for (const [j, v] of m.visuais.entries()) {
        const chave = [tema, i, v.id].join('/')
        if (!sprites.has(chave)) {
          const pose = abrir('frames/' + v.id + '/' + m.quadros[i].pose + '.png')
          sprites.set(chave, ampliar(tema === 'dia' ? pose : espelhar(pose), 2))
        }
        const sprite = sprites.get(chave)
        const x = 160 * j + 16, y = apoio - 192 - salto
        for (let l = 0; l < 192; l++) for (let u = 0; u < 128; u++) {
          const origem = 4 * (l * 128 + u)
          if (sprite.data[origem + 3]) dados.writeUInt32LE(sprite.data.readUInt32LE(origem), 4 * ((y + l) * width + x + u))
        }
      }
      quadros.set(nome, codificar({ width, height, data: dados }))
    }
    const duracao = Math.round(t + tempo) - Math.round(t)
    linhas.push({ nome, duracao, tema, i, salto })
    t += tempo
  }
  function ciclo(k, vezes) {
    const a = m.animacoes[k]
    for (let j = 0; j < vezes; j++) for (const i of a.indices) mostrar(k, i, 100 / a.fps)
  }
  ciclo('idle', 1)
  ciclo('run', 3)
  for (let j = 1; j < 16; j++) {
    // Mover a célula inteira no mundo durante o salto. Não modificar o interior.
    const u = j / 16
    mostrar(j <= 8 ? 'jump' : 'fall', j <= 8 ? 10 : 11, 5, Math.round(4 * u * (1 - u) * 80))
  }
  mostrar('land', 16, 16)
  ciclo('run', 1)
  mostrar('skid', 15, 25)
  mostrar('hurt', 12, 35)
  ciclo('celebrate', 3)
}
const tmp = mkdtempSync(caminho('revisao/.gif-'))
const escritos = []
function temporario(nome, buffer) {
  const path = tmp + '/' + nome
  gravar(path, buffer)
  escritos.push(path)
}
try {
  // Reservar as cores de Fafaz antes de quantizar apenas o texto e o cenário.
  const frequencia = new Map()
  for (const { data } of Object.values(cenarios)) for (let j = 0; j < data.length; j += 4) {
    const c = data.readUInt32LE(j)
    frequencia.set(c, (frequencia.get(c) || 0) + 1)
  }
  const tons = new Set(Object.values(cores).map(c => c.readUInt32LE(0)))
  for (const [c] of [...frequencia.entries()].sort((a, b) => b[1] - a[1])) {
    if (tons.size === 255) break
    tons.add(c)
  }
  const pal = imagem(16, 16)
  for (const [i, cor] of [...tons].entries()) pal.data.writeUInt32LE(cor, 4 * i)
  temporario('cores.png', codificar(pal))
  for (const [nome, buf] of quadros) temporario(nome, buf)
  const concat = linhas.map(l => 'file ' + l.nome + '\noption framerate 100\nduration ' + (l.duracao / 100).toFixed(2))
  temporario('lista.ffconcat', 'ffconcat version 1.0\n' + concat.join('\n') + '\n')
  const gif = execFileSync('ffmpeg', [
    '-v', 'error', '-f', 'concat', '-safe', '0', '-i', tmp + '/lista.ffconcat',
    '-i', tmp + '/cores.png', '-filter_complex', '[0:v][1:v]paletteuse=dither=none:diff_mode=rectangle',
    '-fps_mode', 'passthrough', '-an', '-loop', '0', '-final_delay', String(linhas.at(-1).duracao), '-f', 'gif', 'pipe:1',
  ], { maxBuffer: 8 * 1024 * 1024, windowsHide: true })
  const info = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'frame=width,height,pkt_duration_time,duration_time', '-of', 'json', '-i', 'pipe:0',
  ], { input: gif, windowsHide: true }))
  assert.equal(info.frames.length, linhas.length)
  for (const [i, f] of info.frames.entries()) {
    assert.equal(f.width, width)
    assert.equal(f.height, height)
    assert.equal(Math.round(100 * Number(f.duration_time || f.pkt_duration_time)), linhas[i].duracao)
  }
  const bytes = 4 * width * height
  const video = execFileSync('ffmpeg', [
    '-v', 'error', '-i', 'pipe:0', '-fps_mode', 'passthrough', '-an', '-pix_fmt', 'rgba', '-f', 'rawvideo', 'pipe:1',
  ], { input: gif, maxBuffer: bytes * (linhas.length + 1), windowsHide: true })
  assert.equal(video.length, bytes * linhas.length)
  for (const [n, { tema, i, salto }] of linhas.entries()) {
    for (const [j, v] of m.visuais.entries()) {
      const { data } = sprites.get([tema, i, v.id].join('/'))
      const inicio = bytes * n + 4 * ((apoio - 192 - salto) * width + 160 * j + 16)
      for (let y = 0; y < 192; y++) for (let x = 0; x < 128; x++) {
        const o = 4 * (y * 128 + x)
        if (data[o + 3] && data.readUInt32LE(o) !== video.readUInt32LE(inicio + 4 * (y * width + x)))
          assert.fail('Cor divergente no GIF em ' + [n, j, x, y])
      }
    }
  }
  const nome = 'preview/animacoes.gif'
  if (!existe(nome) || !ler(nome).equals(gif)) {
    if (existe(nome)) preservar(nome)
    gravar(nome, gif)
  }
  console.log(linhas.length, 'quadros de demonstração em', Math.round(t) / 100, 's. Cores e durações verificadas.')
} finally {
  for (const arquivo of escritos) unlinkSync(arquivo)
  rmdirSync(tmp)
}
