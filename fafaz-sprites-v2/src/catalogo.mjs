export const estilo = 'B · V2 · pixel art nativa 16 × 24'
export const visuais = ['00', '01', '02', '03', '04', '05', '06']
export const nomes = ['Baile', 'Coturnos', 'Jeans e corrente', 'Morcego', 'Bandana e munhequeiras', 'Metaleiro', 'Irmão Fafaz']
export const pecas = ['skirt', 'bodice', 'necklace', 'crown', 'cape']
export const poses = [
  'idle-01', 'idle-02', 'idle-03', 'idle-04',
  'run-01', 'run-02', 'run-03', 'run-04', 'run-05', 'run-06',
  'jump', 'fall', 'hurt', 'celebrate-01', 'celebrate-02', 'skid',
  'land', 'celebrate-03', 'celebrate-04',
]
export const ciclos = {
  idle: { nome: 'Repouso', indices: [0, 1, 2, 3], fps: 4, loop: true },
  run: { nome: 'Corrida', indices: [4, 5, 6, 7, 8, 9], fps: 14, loop: true },
  jump: { nome: 'Salto', indices: [10], fps: 0, loop: false },
  fall: { nome: 'Queda', indices: [11], fps: 0, loop: false },
  hurt: { nome: 'Dano', indices: [12], fps: 0, loop: false },
  celebrate: { nome: 'Comemoração', indices: [13, 14, 17, 18], fps: 5, loop: true },
  skid: { nome: 'Freada', indices: [15], fps: 0, loop: false },
  land: { nome: 'Pouso', indices: [16], fps: 0, loop: false },
}
export const formato = {
  nativo: [16, 24], ampliacao: 4, celula: [64, 96], folha: [512, 288],
  colunas: 8, linhas: 3, ancora: [32, 48], escala: 1, colisao: [40, 92],
  apoio: 96, esquerda: 'flipX', reservadas: [19, 20, 21, 22, 23], cor: 'RGBA8',
}
export const celula = indice => ({ x: (indice % 8) * 64, y: Math.floor(indice / 8) * 96 })
export const camada = v => pecas[Number(v) - 1]
export const pilha = v => v === '06' ? [] : pecas.slice(0, Number(v))
export const folha = chave => pecas.includes(chave)
  ? 'sheets/camadas/' + chave + '.png'
  : 'sheets/visuais/' + chave + '.png'
export function arquivos(visual, pose) {
  const nome = visual + '/' + pose + '.png'
  return {
    nativo: 'nativos/' + nome, quadro: 'frames/' + nome,
    ...(camada(visual) ? { peca: 'pecas/' + camada(visual) + '/' + pose + '.png' } : {}),
  }
}

export const amostra = [['00', 0], ['00', 4], ['00', 10], ['05', 0], ['06', 0]]
export const encaixe = [0, 4, 7, 13, 17].flatMap(i => visuais.map(v => [v, i]))
export const todas = visuais.flatMap(v => poses.map((_, i) => [v, i]))
