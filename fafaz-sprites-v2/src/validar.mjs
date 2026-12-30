import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { abrir, ampliar, caminho, imagem, ler, lerJSON, sha } from './arquivos.mjs'
import { comparar, compor, espelhar, validarBlocos, validarPNG, validarQuadro } from './conferencia.mjs'
import { conferirFontes } from './inventario.mjs'
import { desenhar, desenharPeca, matriz } from './desenho.mjs'
import { paleta } from './paleta.mjs'
import { poses } from './poses.mjs'
import { verificarRevisao } from './revisao.mjs'

// Oráculo de integração independente da ordem declarada no gerador.
const trajes = ['00', '01', '02', '03', '04', '05', '06']
const chaves = ['skirt', 'bodice', 'necklace', 'crown', 'cape']
const ordem = [
  'idle-01', 'idle-02', 'idle-03', 'idle-04',
  'run-01', 'run-02', 'run-03', 'run-04', 'run-05', 'run-06',
  'jump', 'fall', 'hurt', 'celebrate-01', 'celebrate-02', 'skid',
  'land', 'celebrate-03', 'celebrate-04',
]
const rotas = {
  idle: [[0, 1, 2, 3], 4], run: [[4, 5, 6, 7, 8, 9], 14],
  jump: [[10], 0], fall: [[11], 0], hurt: [[12], 0],
  celebrate: [[13, 14, 17, 18], 5], skid: [[15], 0], land: [[16], 0],
}

function contrato(m) {
  assert.deepEqual(m.formato, {
    nativo: [16, 24], ampliacao: 4, celula: [64, 96], folha: [512, 288], colunas: 8, linhas: 3,
    ancora: [32, 48], escala: 1, colisao: [40, 92], apoio: 96, esquerda: 'flipX',
    reservadas: [19, 20, 21, 22, 23], cor: 'RGBA8',
  })
  assert.deepEqual(m.quadros, ordem.map((pose, indice) => ({
    indice, pose, x: (indice % 8) * 64, y: Math.floor(indice / 8) * 96,
  })))
  assert.deepEqual(Object.keys(m.animacoes), Object.keys(rotas))
  for (const [k, [indices, fps]] of Object.entries(rotas)) {
    assert.deepEqual(m.animacoes[k].indices, indices)
    assert.equal(m.animacoes[k].fps, fps)
    assert.equal(m.animacoes[k].loop, fps !== 0)
  }
  assert.deepEqual(m.camadas.map(c => c.chave), chaves)
  assert.deepEqual(m.visuais.map(v => v.id), trajes)
  for (const [i, v] of m.visuais.entries()) {
    assert.equal(v.base, i === 6 ? '06' : '00')
    assert.deepEqual(v.camadas, i === 6 ? [] : chaves.slice(0, i))
    assert.equal(v.arquivo, 'sheets/visuais/' + v.id + '.png')
    if (i > 0 && i < 6) {
      assert.equal(m.camadas[i - 1].visual, v.id)
      assert.equal(m.camadas[i - 1].arquivo, 'sheets/camadas/' + chaves[i - 1] + '.png')
    }
  }
  assert.deepEqual(m.integracao.ordem, chaves)
  assert.deepEqual(m.integracao.excluirDaProgressao, ['gloves'])
  assert.equal(m.integracao.aposCrown, 'cape')
  assert.deepEqual(m.integracao.igreja, { base: '06', camadas: [], arquivo: 'sheets/visuais/06.png' })
  const dados = JSON.parse(ler('preview/dados.js').toString().split('window.FAFAZ = ')[1])
  for (const k of ['estilo', 'formato', 'animacoes', 'visuais', 'camadas', 'quadros'])
    assert.deepEqual(dados[k], m[k], 'Prévia desatualizada: ' + k)
}

export function recortar(folha, indice) {
  const img = imagem(64, 96)
  const x = (indice % 8) * img.width
  const y = Math.floor(indice / 8) * img.height
  for (let j = 0; j < img.height; j++) {
    const inicio = 4 * (folha.width * (j + y) + x)
    folha.data.copy(img.data, j * 256, inicio, inicio + 256)
  }
  return img
}

export function validarFolha(nome) {
  const img = validarPNG(nome, 512, 288)
  const celulas = Array.from({ length: 24 }, (_, i) => recortar(img, i))
  for (const [i, c] of celulas.entries()) {
    const titulo = nome + ', célula ' + i
    if (i >= 19) {
      assert(!c.data.some(Boolean), titulo + ': reservada')
      continue
    }
    assert(c.data.some(Boolean), titulo + ': vazia')
    const reduzida = imagem(16, 24)
    for (let y = 0; y < 24; y++) for (let x = 0; x < 16; x++) {
      const o = 4 * (4 * y * 64 + 4 * x)
      c.data.copy(reduzida.data, 4 * (y * 16 + x), o, o + 4)
    }
    validarBlocos(c, reduzida, titulo)
  }
  comparar(celulas[0], celulas[3], nome + ' repouso')
  return celulas
}

function silhueta(m, id) {
  assert.equal(m.length, 24)
  const pixels = new Set()
  for (const [y, linha] of m.entries()) {
    assert.equal(linha.length, 16)
    for (let x = 0; x < 16; x++) {
      const c = linha[x]
      if (c === '.') continue
      assert(paleta[c], id + ': fora da paleta')
      pixels.add(y * 16 + x)
      if (c !== '#') {
        for (const vizinho of [linha[x - 1], linha[x + 1], m[y - 1]?.[x], m[y + 1]?.[x]])
          assert(vizinho && vizinho !== '.', id + ': interior exposto em ' + [x, y])
      }
    }
  }
  const fila = [pixels.values().next().value]
  pixels.delete(fila[0])
  for (const p of fila) {
    for (const n of [p - 16, p + 16, p - 1, p + 1])
      if (Math.abs(n % 16 - p % 16) <= 1 && pixels.delete(n)) fila.push(n)
  }
  assert.equal(pixels.size, 0, id + ': fragmento isolado')
}

// Além da reprodução exata, cobrar sinais próprios do figurino nos pontos da pose.
function desenho(v, i, m) {
  const id = v + '/' + ordem[i]
  silhueta(m, id)
  const p = poses[ordem[i]]
  const [x, y] = p.cabeca
  const cor = ([a, b]) => m[b][a]
  const fundo = m.findLastIndex(l => /[^.]/.test(l))
  assert.equal(fundo, [6, 9, 14].includes(i) ? 22 : [10, 17].includes(i) ? 20 : 23, id + ' linha dos pés')
  assert.equal(fundo, 1 + Math.max(...p.pernas.map(l => l.pe.y)), id)
  // y=18 ainda contém o contorno dos dedos. De y=19 até as solas nada pode oscilar.
  if (i < 4) assert.deepEqual(m.slice(19), matriz(v, 'idle-01').slice(19), id + ' pés no repouso')
  if (v !== '06') {
    assert.equal(m[y + 4][x + 1], '#', id + ': ponte')
    assert.equal(m[y + 4][x - 1], i === 2 ? 'Y' : 'R', id + ': lente próxima')
    assert.equal(m[y + 4][x + 3], 'R', id + ': lente distante')
    assert.equal(m[y + 6][x - 4], 'G', id + ': brinco')
    for (const [j, b] of p.bracos.entries()) {
      assert.equal(cor(b.mao), j ? 'u' : 's', id + ': mão ' + j)
      const tacha = j ? 'v' : 'w'
      assert.equal(cor(b.pulso), Number(v) >= 4 ? tacha : j ? 'u' : 's', id + ': pulso ' + j)
    }
    const pixels = m.join('')
    assert.equal(pixels.includes('B'), Number(v) >= 4, id + ': bandana')
    const azul = pixels.match(/[cC]/g)?.length ?? 0
    if (v === '05') assert(azul >= 6, id + ': asa e cadarços')
    else assert.equal(azul, v === '00' ? 0 : 4, id + ': cadarços')
    if (Number(v) >= 2) {
      const joelhos = m.slice(p.quadril[1] + 2).join('')
      assert(!/[spud]/.test(joelhos), id + ': pele aparente sob o jeans')
    }
  } else {
    const b = p.livro
    assert(!/[RrYAb]/.test(m.join('')), id + ': acessório antigo no terno')
    assert.equal(cor(b.mao), 'p', id + ': mão na capa')
    assert.equal(cor(b.pulso), 'W', id + ': punho branco')
    assert.equal(m[b.y + 2].slice(b.x + 1, b.x + 4), 'GGG', id + ': cruz')
    assert.equal(m[b.y + 2][b.x + 5], 'P', id + ': corte dourado')
    assert.equal(m[b.y + 6][b.x + 3], 'B', id + ': marcador vinho')
    assert.equal(m[p.peito[1] + 3][p.peito[0] + 1], 'C', id + ': gravata')
    if (rotas.celebrate[0].includes(i)) {
      assert(p.bracos[1].mao[1] < p.peito[1] && b.mao[1] > p.peito[1])
      assert.equal(cor(p.bracos[1].mao), 'u', id + ': mão livre')
    }
  }
}

function lista(dir, n) {
  const arquivos = readdirSync(caminho(dir), { recursive: true }).filter(x => x.endsWith('.png'))
  assert.equal(arquivos.length, n, dir)
}
export function validar({ registrar = false } = {}) {
  const m = lerJSON('manifesto.json'), d = lerJSON('progresso.json')
  contrato(m)
  assert.deepEqual(d.inventario, lerJSON('revisao/inventario.json'))
  conferirFontes(d.inventario)
  assert.deepEqual(m.origem.identidade, d.inventario.referencias)
  assert.deepEqual(d.resumo, { combinacoes: 133, validados: 133, pendentes: 0 })
  assert.equal(d.quadros.length, 133)
  for (const [dir, n] of Object.entries({ nativos: 133, frames: 133, pecas: 95, sheets: 12 })) lista(dir, n)
  const recortes = {}
  for (const { id, chave, arquivo } of [...m.visuais, ...m.camadas]) {
    recortes[id ?? chave] = validarFolha(arquivo)
    assert.equal(sha(arquivo), m.folhasSHA256[arquivo], arquivo)
  }
  assert.deepEqual(d.folhas, m.folhasSHA256)
  const downloads = JSON.parse(ler('preview/downloads.js').toString().split('window.FAFAZ_PNG = ')[1])
  const pngs = [...Object.keys(d.folhas), ...d.quadros.flatMap(q => [q.arquivos.nativo, q.arquivos.quadro])]
  assert.equal(Object.keys(downloads).length, 278)
  for (const n of pngs) assert(Buffer.from(downloads[n], 'base64').equals(ler(n)), 'Download desatualizado: ' + n)
  for (const [j, v] of trajes.entries()) {
    const unicos = new Set()
    for (const [i, nome] of ordem.entries()) {
      const id = v + '/' + nome
      const q = d.quadros.find(q => q.visual === v && q.indice === i)
      assert.equal(q.pose, nome, id)
      assert.equal(q.estado, 'validado', id)
      assert.equal(q.arquivos.nativo, 'nativos/' + id + '.png')
      assert.equal(q.arquivos.quadro, 'frames/' + id + '.png')
      const img = validarQuadro(q, desenhar(v, nome), recortes[trajes[j - 1]]?.[i])
      comparar(recortes[v][i], img, id + ' na folha')
      desenho(v, i, matriz(v, nome))
      if (j > 0 && j < 6) {
        const chave = chaves[j - 1], arq = 'pecas/' + chave + '/' + nome + '.png'
        assert.equal(q.arquivos.peca, arq)
        comparar(recortes[chave][i], abrir(arq), arq)
        comparar(recortes[chave][i], ampliar(desenharPeca(v, nome)), arq)
      }
      const pilha = [m.visuais[j].base, ...m.visuais[j].camadas].map(k => recortes[k][i])
      comparar(compor(...pilha), img, id + ' pilha')
      comparar(compor(...pilha.map(espelhar)), espelhar(img), id + ' pilha espelhada')
      for (const [tipo, arq] of Object.entries(q.arquivos)) assert.equal(q.sha256[tipo], sha(arq), arq)
      unicos.add(img.data.toString('base64'))
    }
    assert.equal(unicos.size, 18, v + ': só se repete idle-04')
  }
  const prova = abrir('preview/prova-inicial.png')
  assert.deepEqual([prova.width, prova.height], [1280, 720])
  if (registrar || d.conferenciaFinal) verificarRevisao(d, m, registrar)
  console.log('133 combinações, 95 peças, 12 folhas e 60 células reservadas conferidas.')
  console.log('RGBA8, alfa, grade, contornos, poses, pilhas e flipX válidos. Oito originais e V1 intactos.')
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  assert(args.every(a => a === '--registrar'), 'Opção desconhecida')
  validar({ registrar: args.includes('--registrar') })
}
