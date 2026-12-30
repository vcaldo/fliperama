import assert from 'node:assert/strict'
import { gravar, lerJSON } from '../../src/arquivos.mjs'
import { navegadores, registrar, servidor } from './navegadores.mjs'

const m = lerJSON('manifesto.json')
const url = servidor + 'percurso/'
async function verificar([nome, motor, canal]) {
  const b = await motor.launch({ channel: canal })
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 850 }, reducedMotion: 'reduce' })
    const erros = []
    p.on('pageerror', e => erros.push(e.message))
    p.on('requestfailed', r => erros.push(r.url()))
    p.on('response', r => { if (r.status() >= 400) erros.push(r.url()) })
    await p.goto(url)
    await p.waitForSelector('#pista[data-pronto="true"]', { timeout: 8000 })
    const dados = () => p.locator('#pista').evaluate(e => ({ ...e.dataset }))
    assert.equal((await dados()).rodando, 'false', 'Movimento reduzido')
    const trajeto = await p.evaluate(async () => {
      const pista = document.querySelector('#pista')
      const registros = []
      const t = performance.now()
      document.querySelector('#play').click()
      while (performance.now() - t < 30000) {
        await new Promise(resolve => requestAnimationFrame(resolve))
        const s = pista.dataset
        const rect = document.querySelector('#corpo').getBoundingClientRect()
        registros.push([s.visual, s.animacao, Number(s.indice), Number(s.sentido), rect.left, rect.bottom])
        if (s.sentido === '-1' && s.indice === '18') break
      }
      document.querySelector('#play').click()
      return registros
    })
    for (const sentido of [1, -1]) {
      const grupo = trajeto.filter(q => q[3] === sentido)
      assert.deepEqual([...new Set(grupo.map(q => q[0]))], m.visuais.map(v => v.id), nome + ' trocas')
      assert.deepEqual(new Set(grupo.map(q => q[1])), new Set(Object.keys(m.animacoes)), nome + ' gestos')
      assert.deepEqual(new Set(grupo.map(q => q[2])), new Set(m.quadros.map(q => q.indice)), nome + ' poses')
      const corrida = grupo.filter(q => q[1] === 'run')
      assert((corrida.at(-1)[4] - corrida[0][4]) * sentido > 900, nome + ' deslocamento')
      assert.equal(new Set(corrida.map(q => q[5])).size, 1, nome + ' apoio')
      assert(grupo.some(q => q[1] === 'jump' && q[5] < corrida[0][5] - 30), nome + ' impulso')
    }

    // Para cada figurino, comparar a pilha desenhada com a folha completa em ambas as direções.
    const total = await p.evaluate(async m => {
      const el = id => document.getElementById(id)
      const clicar = (id, x) => el(id).querySelector('[data-valor="' + x + '"]').click()
      const seek = t => { el('tempo').value = t; el('tempo').dispatchEvent(new Event('input')) }
      const s = el('pista').dataset
      const conferir = (ok, msg) => { if (!ok) throw Error(msg) }
      const tempos = new Map()
      for (let t = 0; t <= 1000; t += 4) {
        seek(t)
        tempos.set(Number(s.indice), t)
      }
      conferir(tempos.size === 19, 'Barra de tempo')
      for (const acao of Object.keys(m.animacoes)) {
        clicar('gestos', acao)
        conferir(s.animacao === acao, acao)
      }
      const teste = document.createElement('canvas')
      teste.width = 64
      teste.height = 96
      const original = teste.getContext('2d', { willReadFrequently: true })
      const corpo = el('corpo').getContext('2d')
      const pixels = ctx => new Uint32Array(ctx.getImageData(0, 0, 64, 96).data.buffer)
      let total = 0
      for (const v of m.visuais) {
        const imagem = new Image()
        imagem.src = '/fafaz-sprites-v2/' + v.arquivo
        await imagem.decode()
        clicar('visuais', v.id)
        for (const q of m.quadros) {
          seek(tempos.get(q.indice))
          original.clearRect(0, 0, 64, 96)
          original.drawImage(imagem, q.x, q.y, 64, 96, 0, 0, 64, 96)
          const ref = pixels(original)
          const x = s.x
          for (const d of [1, -1]) {
            clicar('lados', d)
            conferir(s.visual === v.id && s.x === x && Number(s.sentido) === d, 'Inversão ' + v.id + q.pose)
            conferir(pixels(corpo).every((c,i) => c === ref[d === 1 ? i : i + 63 - 2 * (i % 64)]),
              'Diferença em ' + v.id + ' ' + q.pose + ' ' + d)
            total++
          }
        }
      }
      el('auto').click()
      clicar('gestos', 'idle')
      clicar('lados', 1)
      seek(536)
      return total
    }, m)
    assert.equal(total, 266)
    if (registrar && nome === 'Edge')
      gravar('revisao/local/percurso.png', await p.screenshot({ fullPage: true }))
    await p.keyboard.press('c')
    await p.keyboard.press('ArrowLeft')
    assert.equal((await dados()).sentido, '-1')
    await p.keyboard.press('ArrowRight')
    assert.equal((await dados()).sentido, '1')
    for (const width of [1366, 768, 360, 320]) {
      await p.setViewportSize({ width, height: 780 })
      for (const escala of [1, 2, 3, 4]) {
        await p.click('#zoom [data-valor="' + escala + '"]')
        const r = await p.evaluate(() => {
          const s = document.querySelector('#personagem')
          const a = s.getBoundingClientRect(), b = s.parentElement.getBoundingClientRect()
          const g = getComputedStyle(s, '::after')
          return [a.width, a.height, Math.round(parseFloat(g.width)), Math.round(parseFloat(g.height)),
            a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom,
            document.documentElement.scrollWidth <= innerWidth]
        })
        assert.deepEqual(r, [64*escala, 96*escala, 40*escala, 92*escala, true, true], nome + ' ' + width)
        if (registrar && nome === 'Edge' && width === 360 && escala === 1)
          gravar('revisao/local/percurso-celular.png', await p.screenshot({ fullPage: true }))
      }
    }
    await p.click('#noite')
    assert.equal(await p.locator('#noite').getAttribute('aria-pressed'), 'true')
    await p.setViewportSize({ width: 1366, height: 850 })
    for (const [modo, fps] of [['andar', 7], ['correr', 14]]) {
      await p.click('#modos [data-valor="' + modo + '"]')
      assert.equal(await p.locator('#ritmo').textContent(), fps + ' fps · 4×')
      await p.click('#play')
      for (const lado of [1, -1]) {
        await p.click('#lados [data-valor="' + lado + '"]')
        const x = Number((await dados()).x)
        await p.waitForFunction(([x, lado]) => (Number(document.getElementById('pista').dataset.x) - x) * lado > 20,
          [x, lado], { timeout: 2000 })
      }
      await p.click('#play')
      assert.equal((await dados()).rodando, 'false')
    }
    assert.deepEqual(erros, [])
    console.log(nome, total, 'comparações, ida e volta, sete figurinos, oito estados, caminhada, corrida, colisão e escalas OK.')
  } finally { await b.close() }
}

for (const n of navegadores) await verificar(n)
