import assert from 'node:assert/strict'
import { navegadores, registrar, servidor as site } from './navegadores.mjs'
import { ler, lerJSON, gravar, json } from '../../src/arquivos.mjs'

const base = site + 'fafaz-sprites-v2/'
const url = base + 'preview/index.html'
const d = lerJSON('progresso.json')
const m = lerJSON('manifesto.json')
const nomes = [
  'manifesto.json', 'fafaz-v2.zip', ...Object.keys(lerJSON('revisao/navegadores.json').previa),
  ...Object.keys(d.folhas), ...d.quadros.flatMap(q => Object.values(q.arquivos)),
  ...Object.keys(d.inventario.referencias).map(n => '../fafaz-assets/' + n),
]
for (const n of nomes) {
  const r = await fetch(new URL(n, base))
  assert.equal(r.status, 200, n)
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), ler(n), n)
}
assert.equal((await fetch(site)).url, url)
assert.equal((await fetch(url, { method: 'HEAD' })).status, 200)
assert.equal((await fetch(url, { method: 'POST' })).status, 405)
for (const n of ['README.md', 'fafaz-sprites-v2/revisao/local/servidor.mjs', 'games/', 'package.json'])
  assert.equal((await fetch(site + n)).status, 404, n)
console.log(nomes.length, 'arquivos HTTP idênticos ao disco.')
const resultados = { url, arquivos: nomes.length, navegadores: {} }
for (const [nome, motor, canal] of navegadores) {
  const b = await motor.launch({ channel: canal })
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'no-preference' })
    const erros = []
    p.on('pageerror', e => erros.push(e.message))
    p.on('requestfailed', r => erros.push(r.url()))
    p.on('response', r => { if (r.status() >= 400) erros.push(r.url()) })
    await p.goto(url)
    await p.waitForSelector('[data-pronto="true"]', {timeout: 6000})
    const reg = await p.evaluate(m => {
      const checar = (passou, msg) => { if (!passou) throw Error(msg) }
      const el = s => document.querySelector(s)
      const clicar = (id, x) => el('#' + id + ' [data-valor="' + x + '"]').click()
      const palco = el('#palco')
      const pixels = c => new Uint32Array(c.getContext('2d').getImageData(0,0,64,96).data.buffer)
      const total = q => document.querySelectorAll(q).length
      checar(total('#visuais button') === 7 && total('#animacoes button') === 8, 'Contagem')
      let telas = 0
      clicar('modo','comparar')
      for (const [i,v] of m.visuais.entries()) {
        clicar('visuais', i)
        for (const f of m.quadros) {
          clicar('indices', f.indice)
          let direita
          for (const sentido of ['direita','esquerda']) {
            clicar('sentido',sentido)
            const [completo, pilha] = palco.querySelectorAll('figure canvas')
            checar(completo.dataset.folhas === v.id, 'Folha')
            checar(pilha.dataset.folhas === [v.base, ...v.camadas].join(','), 'Camadas')
            const a = pixels(completo), b = pixels(pilha)
            checar(a.some(c=>c!==0) && a.every((t,k)=>t===b[k]), v.id + f.pose + ' montagem')
            if (!direita) direita = a
            else checar(a.every((t,k)=>t===direita[k + 63 - 2*(k%64)]), 'Espelhamento')
            telas += 2
          }
        }
      }
      clicar('modo','folha')
      el('#colisao').click()
      while (!el('#reduzir').disabled) el('#reduzir').click()
      const escalas = []
      for (let i=1;i<=4;i++) {
        const s = el('.sprite'), r = s.getBoundingClientRect()
        const g = getComputedStyle(s,'::after')
        checar(r.width === 64*i && r.height === 96*i && Math.abs(parseFloat(g.width)-40*i) < .1 &&
          Math.abs(parseFloat(g.height)-92*i) < .1, 'Escala ou colisão')
        escalas.push([r.width,r.height])
        if (i<4) el('#ampliar').click()
      }
      el('#colisao').click()
      clicar('modo','trocas')
      const fundos = [...document.querySelectorAll('#fundos button')].map(e=>e.dataset.valor)
      for (const f of fundos) { clicar('fundos', f); checar(palco.dataset.fundo === f, f) }
      clicar('fundos','dia')
      for (const i of m.animacoes.run.indices) {
        clicar('indices',i)
        const vistas = [...palco.querySelectorAll('figure')]
        checar(vistas.map(v=>v.dataset.visual).join() === '03,04,05,06','Trocas')
        const pisos = vistas.map(v=>v.querySelector('canvas').getBoundingClientRect().bottom)
        checar(new Set(pisos).size===1,'Desalinhamento')
      }
      return {telas, escalas, fundos}
    }, m)
    assert.equal(reg.telas,532)
    for (const k of ['idle','run','celebrate']) {
      const a = m.animacoes[k]
      await p.click('#animacoes [data-valor="' + k + '"]')
      const vistos = await p.evaluate(async indices => {
        const al = document.querySelector('#palco')
        const vistos = new Set([Number(al.dataset.indice)])
        const t = performance.now()
        while (vistos.size < indices.length && performance.now()-t < 4200) {
          await new Promise(resolve=>requestAnimationFrame(resolve))
          vistos.add(Number(al.dataset.indice))
        }
        return [...vistos].sort((a,b)=>a-b)
      },a.indices)
      assert.deepEqual(vistos,a.indices)
    }
    await p.click('#indices [data-valor="7"]')
    await p.click('#visuais [data-valor="5"]')
    await p.click('#sentido [data-valor="direita"]')
    await p.keyboard.press('c')
    if (registrar && nome === 'Edge') gravar('revisao/local/previa-edge.png', await p.screenshot({ animations:'disabled' }))
    assert.deepEqual(erros,[])
    resultados.navegadores[nome]={ versao:b.version(),...reg }
    console.log(nome,b.version(),reg.telas,'renderizações. Ciclos, trocas e colisão OK.')
  } finally { await b.close() }
}
if (registrar) gravar('revisao/local/http.json',json(resultados))
