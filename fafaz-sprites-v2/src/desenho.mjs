import { cores } from './paleta.mjs'
import { poses } from './poses.mjs'
import { cabeca, irmao, pes, roupa } from './matrizes.mjs'
import { imagem } from './arquivos.mjs'

const sombra = { p: 's', s: 'u', u: 'd', W: 'w', w: 'v', v: 'g', t: 'k', J: 'j', j: 'g', C: 'c', n: 'N', N: 'K' }
const vizinhos = [[0, -1], [1, 0], [0, 1], [-1, 0]]

function grade() {
  const linhas = Array.from({ length: 24 }, () => Array(16).fill('.'))
  function pintar(x, y, cor) {
    if (cor === '.') return
    if (!cores[cor]) throw Error('Pixel sem cor: ' + cor)
    if (x < 0 || x >= 16 || y < 0 || y >= 24) throw Error('Pixel fora da grade: ' + [x, y, cor])
    linhas[y][x] = cor
  }
  function carimbar(x, y, matriz, mapa = {}, longe = false) {
    matriz.forEach((linha, j) => [...linha].forEach((chave, i) => {
      const cor = mapa[chave] ?? chave
      pintar(x + i, y + j, longe ? sombra[cor] ?? cor : cor)
    }))
  }
  function contornar() {
    const orig = linhas.map(l => l.slice())
    orig.forEach((linha, y) => linha.forEach((cor, x) => {
      if (cor === '.') return
      for (const [dx, dy] of vizinhos) {
        const atual = orig[y + dy]?.[x + dx]
        if (atual === undefined && cor !== '#') throw Error('Borda sem contorno em ' + [x, y])
        if (atual === '.') pintar(x + dx, y + dy, '#')
      }
    }))
  }
  return { pintar, carimbar, linhas, contornar }
}

function lenco(g, pose, v) {
  const [cx, y] = pose.cabeca
  const x = cx - 4
  if (v === 4 || v === 5) {
    const pontas = {
      solto: ['ABBA', '.BA.', 'A...'],
      curto: ['ABBA', '..A.'],
      recolhido: [],
      vento: ['ABBA', '..BA', '.BA.'],
      baixo: ['.ABA', '..BA', '.A..'],
      alto: ['BA..', '.ABA', '..BA'],
    }
    g.carimbar(Math.max(1, x - 3), y + (pose.lenco === 'alto' ? 1 : 3), pontas[pose.lenco])
  }
}

function rosto(g, pose, v) {
  const [cx, y] = pose.cabeca
  const x = cx - 4
  g.carimbar(x, y, v === 6 ? irmao : cabeca)
  if (v === 4 || v === 5) g.carimbar(x, y + 2, ['ABBbBBBB', 'BA......'])
  if (pose.expressao === 'brilho' || (pose.piscar && v === 6)) {
    if (v === 6) g.carimbar(x + 2, y + 5, ['pppppp', 'hhshhp'])
    else g.carimbar(x + 2, y + 4, ['WYR', 'Yrr'])
  }
  if (pose.expressao === 'susto')
    g.carimbar(x + 4, y + 7, ['s##p', 'smm.'])
  if (pose.expressao === 'sorriso')
    g.carimbar(x + 3, y + 7, ['mWWmp', '.mms'])
}

function braco(g, ponto, v, longe) {
  const sleeve = v === 6 ? { a: 'n', b: 'N', t: 'N', s: 'n', i: 'W', e: 'w' } :
    v >= 3 ? { a: 't', b: 'k', t: '#' } : { a: 'W', b: 'w', t: 'g' }
  const pulso = v === 4 || v === 5 ? { i: 'w', e: '#' } : { i: 's', e: 'u' }
  const mapa = { o: 's', ...pulso, ...sleeve }
  g.carimbar(ponto.x, ponto.y, ponto.linhas, mapa, longe)
}

function perna(g, ponto, v, longe) {
  const mapa = v === 6 ? { T: 'n', P: 'N' } :
    v >= 2 ? { T: 'j', P: 't' } : { T: 't', P: 's' }
  g.carimbar(ponto.x, ponto.y, ponto.linhas, mapa, longe)
  const { x, y, tipo } = ponto.pe
  const molde = pes[tipo][v === 0 ? 0 : v === 6 ? 2 : 1]
  g.carimbar(x, y - molde.length + 1, molde, {}, longe)
}

function tronco(g, pose, v) {
  const [x, y] = pose.peito
  const [qx, qy] = pose.quadril
  if (v >= 2 && v < 6) g.carimbar(qx - 3, qy, ['W..w', '.vw.'])
  else if (v < 2) g.carimbar(qx - 3, qy, ['vg', 'k.'])
  const tecido = v === 6 ? roupa.terno : v >= 3 ? roupa.metal : roupa.varzea
  const a = tecido.length
  for (let j = 0; j < a; j++) {
    const coluna = (j < 4 ? x : qx) - 4
    g.carimbar(coluna, y + j, [tecido[j]])
    if (v === 5) g.carimbar(coluna, y + j, [roupa.colete[j]])
  }
  if (v === 6) {
    if (pose.gravata) {
      g.pintar(x + 1, y + 4, 'N')
      g.pintar(x + 1 + pose.gravata, y + 4, 'C')
      g.pintar(x + 1 + pose.gravata, y + 5, 'c')
    }
    const l = pose.livro
    g.carimbar(l.x, l.y, ['.####F', '##G##P', '#GGG#P', 'n#G##F', 'NnWpsu', '.N#uu#', '...B..'])
    g.carimbar(l.x - 1, l.y + 2, ['n', 'n', 'N', '.N'])
  }
}

export function matriz(visual, nome) {
  const pose = poses[nome]
  if (!pose) throw Error('Pose sem desenho: ' + nome)
  const v = Number(visual)
  const g = grade()
  lenco(g, pose, v)
  if (v === 6 && pose.bracos[1].ombro[0] < pose.peito[0])
    g.carimbar(pose.peito[0] + 3, pose.peito[1] + 1, ['N', 'nN', 'nK', 'N'])
  braco(g, pose.bracos[1], v, true)
  perna(g, pose.pernas[1], v, true)
  perna(g, pose.pernas[0], v, false)
  tronco(g, pose, v)
  if (v !== 6) braco(g, pose.bracos[0], v, false)
  rosto(g, pose, v)
  g.contornar()
  return g.linhas.map(l => l.join(''))
}
export function pintar(m) {
  const img = imagem(16, 24)
  m.forEach((linha, y) => [...linha].forEach((cor, x) => {
    if (cor !== '.') cores[cor].copy(img.data, 4 * (y * 16 + x))
  }))
  return img
}
export const desenhar = (v, p) => pintar(matriz(v, p))

// Uma máscara de substituição só pode acrescentar cobertura. Comparar depois das
// oclusões evita que o colete ou a estampa passem por cima do punho da frente.
export function desenharPeca(visual, nome) {
  const antes = matriz(Number(visual) - 1, nome)
  const depois = matriz(visual, nome)
  const peca = depois.map((linha, y) => [...linha].map((cor, x) => {
    if (cor === antes[y][x]) return '.'
    if (cor === '.') throw Error('Camada apagaria a base em ' + [visual, nome, x, y])
    return cor
  }).join(''))
  return pintar(peca)
}
