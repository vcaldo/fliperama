// Painéis de inspeção em 1×. A direita usa folhas completas. A esquerda compõe
// a base e as peças depois de espelhar cada uma pelo centro da célula.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { abrir, codificar, decodificar, existe, gravar, ler, lerJSON, preservar } from './arquivos.mjs'
import { comparar, compor, espelhar } from './conferencia.mjs'
import { recortar } from './validar.mjs'

const m = lerJSON('manifesto.json')
const grupos = ['idle', 'run', 'jump', 'fall', 'land', 'skid', 'hurt', 'celebrate'].map(k => m.animacoes[k])
const ordem = grupos.flatMap(a => a.indices)
assert.deepEqual(ordem.toSorted((a, b) => a - b), m.quadros.map(q => q.indice))
const folhas = new Map([...m.visuais, ...m.camadas].map(f => [f.id || f.chave, abrir(f.arquivo)]))
const rotulos = ['Baile', 'Coturnos', 'Jeans', 'Morcego', 'Bandana', 'Metaleiro', 'Irmão Fafaz']
const width = 1536, height = 896
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width, height } })
  for (const esquerda of [false, true]) {
    const sentido = esquerda ? 'esquerda' : 'direita'
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${ler('preview/identidade.css')}
      body { background:var(--papel) }
      header { height:68px; background:var(--tinta); color:var(--papel); display:flex; align-items:center; gap:24px; padding:0 30px }
      header .marca svg { width:145px }
      h1 { padding-left:22px; border-left:1px solid #676273; font:750 22px var(--texto); letter-spacing:-.03em }
      header .rotulo { margin-left:auto; color:var(--ciano) }
      section { display:grid; grid-template-columns:130px repeat(19,74px); text-align:center; font-weight:650; align-items:stretch }
      .tit { height:58px; font-size:14px; align-items:center }
      .tit b { display:block; font-size:14px }
      .tit p { display:flex; justify-content:space-around; margin-top:3px; color:#aa3026 }
      .fila { height:110px; background:${esquerda ? '#403b61' : '#c6e8df'}; color:${esquerda ? '#fffdf6' : '#191828'} }
      .fila.par { background:${esquerda ? '#383459' : '#dcf1e8'} }
      .fila label { align-self:center; font-size:16px }
      .fila b { display:block; font-size:15px; color:${esquerda ? '#ffce4d' : '#98412f'}; margin-bottom:4px }
      .grupo { box-shadow:inset 1px 0 ${esquerda ? '#6d6884' : '#94bab0'} }
    </style>
    <header><div class="marca"></div><h1>${esquerda ? 'Montagem por camadas' : 'Folhas completas'}</h1>
      <span class="rotulo">${sentido} &nbsp; / &nbsp; 64 × 96 &nbsp; / &nbsp; Escala 1×</span></header>
    <section class="tit"><span class="rotulo">Figurino</span>${grupos.map(a =>
      '<div style="grid-column:span ' + a.indices.length + '"><b>' + a.nome + (a.fps ? ' · ' + a.fps + ' fps' : '') +
      '</b><p class="rotulo">' + a.indices.map(i => '<span>' + String(i).padStart(2, '0') + '</span>').join('') + '</p></div>'
    ).join('')}</section>
    ${m.visuais.map(({ id }, j) =>
      '<section class="fila ' + (j % 2 ? 'par' : '') + '"><label><b class="rotulo">' + id + '</b>' + rotulos[j] +
      '</label>' + grupos.map(a => '<div class="grupo" style="grid-column:span ' + a.indices.length + '"></div>').join('') + '</section>'
    ).join('')}`)
    await page.addScriptTag({ content: ler('preview/marca.js').toString() })
    const painel = decodificar(await page.screenshot())
    for (const [j, v] of m.visuais.entries()) {
      for (const [k, i] of ordem.entries()) {
        const pose = m.quadros[i].pose
        const original = abrir('frames/' + v.id + '/' + pose + '.png')
        const sprite = esquerda ? compor(...[v.base, ...v.camadas].map(n => espelhar(recortar(folhas.get(n), i))))
          : recortar(folhas.get(v.id), i)
        comparar(sprite, esquerda ? espelhar(original) : original, [sentido, v.id, pose].join('/'))
        const x = 130 + k * 74 + 5, y = 126 + j * 110 + 7
        for (let l = 0; l < 96; l++) for (let u = 0; u < 64; u++) {
          const pos = 4 * (l * 64 + u)
          if (sprite.data[pos + 3]) sprite.data.copy(painel.data, 4 * ((l + y) * width + x + u), pos, pos + 4)
        }
      }
    }
    const nome = 'preview/' + sentido + '.png', png = codificar(painel)
    if (!existe(nome) || !ler(nome).equals(png)) {
      if (existe(nome)) preservar(nome)
      gravar(nome, png)
    }
    console.log(sentido, '· 133 posições em tamanho de jogo')
  }
} finally { await browser.close() }
