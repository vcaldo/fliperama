// Coordenadas na grade, sempre antes de flipX. Perto = lado do brinco.
// Ombro "a", pulso "i" e mão "o" são pixels do próprio desenho do braço.
// Na perna, T é tecido, P é pele. O pé tem a origem em x e uma linha de sola y.
function membro(x, y, linhas) {
  function ponto(letra) {
    const j = linhas.findIndex(linha => linha.includes(letra))
    if (j < 0) throw Error('Falta o ponto ' + letra + ' em ' + linhas.join('/'))
    return [x + linhas[j].indexOf(letra), y + j]
  }
  return { x, y, linhas, ombro: ponto('a'), pulso: ponto('i'), mao: ponto('o') }
}
const braco = (x, y, ...linhas) => membro(x, y, linhas)
const perna = (x, y, linhas, px, py, tipo = 'plano') => ({ x, y, linhas, pe: { x: px, y: py, tipo } })
const repouso = [
  perna(4, 16, ['.TTT', '.TTT', '.PP.', 'PP..'], 3, 22),
  perna(8, 16, ['TTT.', 'TTT.', '.PP.', '..PP'], 10, 22),
]
const contato = [
  perna(7, 16, ['TTT..', '.TTT.', '..PP.', '...PP'], 10, 22, 'bico'),
  perna(3, 16, ['..TTT', '.TTT.', 'PP...'], 1, 20, 'tras'),
]
const apoio = [
  perna(6, 17, ['TTTT', '.TTT', '.PP.'], 6, 22),
  perna(3, 17, ['..TTT', '.PTT.', 'PP...'], 1, 20, 'dobrado'),
]
const passagem = [
  perna(2, 16, ['..TTT', '.TTT.', '.PP..', 'PP...'], 1, 21, 'ponta'),
  perna(7, 15, ['...TT', 'TTTTT', '..TPP', '..PP.'], 9, 20, 'alto'),
]
const inverter = ([perto, longe]) => [longe, perto]
const solto = [
  braco(2, 11, '..ab', '.ba.', '.tt.', '.s..', 'ie..', 'op..', '.d..'),
  braco(11, 11, 'ab.', 'bb.', 'tt.', '.s.', '.ie', '.op', '.d.'),
]
const inspirar = solto.map(({ x, y, linhas }) => membro(x, y - 1, linhas))
const atras = braco(1, 11, '..baa', '.bbt.', 'sst..', 'ie...', 'op...')
const frente = braco(10, 11, 'ab.op', '.b.ie', '..ts.', '..ds.')
const apoioA = [
  braco(2, 12, '..ba.', '.bt..', 'sts..', 'sse..', '.siop', '..udd'),
  braco(10, 12, 'ab...', '.bt..', '..si.', '..eop', '...ud'),
]
const passaA = [
  braco(3, 11, '.ab......', 'bb.......', '.tt....op', '.sspssie.', '..duuu#..'),
  braco(1, 12, '...ba', '..bt.', 'ei...', 'op...', '.d...'),
]
const contatoB = [
  braco(5, 11, 'a......op', 'bb....ips', 'tt...seu.', 'spsssu#..', '.uddd#...'),
  braco(1, 11, '...ba', '..bt.', '.ss..', 'ie...', 'op...', '.d...'),
]
const apoioB = [
  braco(4, 12, '.a.....', '.bb....', '.tt..op', '.sssie.', '..udd#.'),
  braco(1, 12, '....ab', '...bt.', '..st..', '.ie...', 'op....'),
]
const passaB = [
  braco(2, 11, '..ab', '.bb.', '.tt.', 'ss..', 'ie..', 'op..'),
  braco(10, 11, 'ab...', '.btop', '..sie', '..ud.'),
]
const impulso = [
  braco(1, 8, 'op...', 'ps...', 'ie.ba', '.stbb', '..tt.'),
  braco(11, 5, '..op', '..ps', '..ie', '..ss', '..s.', '.tt.', 'ab..'),
]
const abertos = [
  braco(1, 10, '..sta', 'oiebb', 'ps...'),
  braco(10, 10, 'abts.', '.beio', '...sp'),
]
const defesa = [
  braco(1, 10, 'op.ba', 'pibb.', '.est.', '.ds..'),
  braco(10, 9, '..op.', 'a.ie.', 'btsu.', '.ts..'),
]
const freio = [
  braco(1, 11, '...ba', '..bb.', '.stt.', 'ie...', 'op...'),
  braco(11, 12, 'a...', 'btop', 'tsie', '.du.'),
]
const impacto = [
  braco(1, 13, '..baa', '.bbt.', '.tt..', 'ss...', 'ie...', 'op...'),
  braco(11, 13, 'ab..', '.bb.', '.tt.', '..ss', '..ie', '..op'),
]
const abrindo = [
  braco(1, 7, 'op...', 'ps...', 'ie...', '.s...', '.stba', '..tbb'),
  braco(11, 7, '..op', '..ps', '..ie', '..s.', 'abt.', 'bbt.'),
]
const pulinho = [
  braco(1, 5, 'op...', 'ps...', 'ie...', '.s...', '.stba', '..tbb'),
  braco(11, 5, '..op', '..ps', '..ie', '..s.', 'abt.', 'bbt.'),
]
const apice = [
  braco(1, 3, 'op...', 'ps...', 'ie...', 'ss...', 'ss...', '.tt..', '.bbba', '...bb'),
  braco(11, 3, '..op', '..ps', '..ie', '..ss', '..ss', '.tt.', 'abb.', 'bb..'),
]
const voltando = [
  braco(1, 9, 'op...', 'ie...', 'ss...', '.stba', '..tbb'),
  braco(11, 9, '..op', '..ie', '..ss', 'abt.', 'bbt.'),
]
const agachado = [
  perna(3, 18, ['.TTTT', 'PPT..'], 3, 22),
  perna(8, 18, ['TTTT.', '..TPP'], 10, 22),
]

function pose(cabeca, peito, quadril, bracos, pernas, extras = {}) {
  const [x, y] = peito
  return {
    cabeca, peito, quadril, bracos, pernas,
    livro: { x: x - 6, y: y + 1, pulso: [x - 4, y + 5], mao: [x - 3, y + 5] },
    expressao: 'confiante', gravata: 0, lenco: 'solto', ...extras,
  }
}

const parado = pose([8, 2], [8, 10], [8, 16], solto, repouso)
const ar = pose([8, 1], [8, 10], [8, 16], inspirar, repouso)
const corrida = { gravata: -1, lenco: 'vento' }
export const poses = {
  'idle-01': parado,
  'idle-02': ar,
  'idle-03': { ...ar, expressao: 'brilho' },
  'idle-04': parado,
  'run-01': pose([9, 2], [8, 10], [7, 16], [atras, frente], contato, corrida),
  'run-02': pose([9, 3], [8, 11], [7, 17], apoioA, apoio, { ...corrida, gravata: 0 }),
  'run-03': pose([9, 2], [8, 10], [7, 16], passaA, passagem, corrida),
  'run-04': pose([9, 2], [8, 10], [7, 16], contatoB, inverter(contato), corrida),
  'run-05': pose([9, 3], [8, 11], [7, 17], apoioB, inverter(apoio), { ...corrida, gravata: 0 }),
  'run-06': pose([9, 2], [8, 10], [7, 16], passaB, inverter(passagem), corrida),
  jump: pose([8, 1], [8, 9], [8, 15], impulso, [
    perna(4, 15, ['.TTT', '.TTT', 'PP..'], 2, 19, 'tras'),
    perna(8, 14, ['..TT', 'TTTTT', '..TPP', '..PP.'], 10, 19, 'alto'),
  ], { lenco: 'baixo' }),
  fall: pose([8, 1], [8, 9], [8, 15], abertos, [
    perna(4, 15, ['.TTT', '.TTT', '.PP.', 'PP..'], 3, 21, 'ponta'),
    perna(8, 15, ['TTT', 'TTT', '.TT', '.PP', '.PP'], 9, 22, 'alto'),
  ], { gravata: 1, lenco: 'alto' }),
  hurt: pose([7, 3], [8, 10], [9, 16], defesa, [
    perna(5, 16, ['.TTT', 'TTT.', 'PP..', 'PP..'], 4, 22),
    perna(9, 16, ['TTT.', 'TTT.', '.PP.', '..PP'], 10, 22, 'alto'),
  ], { expressao: 'susto', lenco: 'alto' }),
  'celebrate-01': pose([8, 2], [8, 10], [8, 16], abrindo, repouso, { expressao: 'sorriso', lenco: 'curto' }),
  'celebrate-02': pose([8, 1], [8, 9], [8, 15], pulinho, [
    perna(4, 15, ['.TTT', '.TTT', '.PP.', '.PP.'], 4, 21),
    perna(8, 15, ['TTT', 'TTT', '.PP'], 9, 20, 'alto'),
  ], { expressao: 'sorriso', lenco: 'recolhido' }),
  skid: pose([7, 2], [8, 10], [9, 16], freio, [
    perna(4, 16, ['..TTT', '.TTT.', 'PP...', 'PP...'], 4, 22),
    perna(9, 16, ['TTT..', '.TTT.', '..PP.', '...PP'], 11, 22, 'freando'),
  ], { lenco: 'alto', gravata: 1 }),
  land: pose([9, 4], [8, 12], [8, 18], impacto, agachado, { lenco: 'vento' }),
  'celebrate-03': pose([8, 1], [8, 9], [8, 15], apice, [
    perna(4, 15, ['.TTT', '.TTT', 'PP..'], 2, 19, 'tras'),
    perna(8, 15, ['TTT.', 'TTT.', '..PP'], 10, 19, 'alto'),
  ], { expressao: 'sorriso', lenco: 'recolhido', gravata: 1 }),
  'celebrate-04': pose([8, 3], [8, 11], [8, 17], voltando, [
    perna(4, 17, ['.TTT', 'TTT.', 'PP..'], 3, 22),
    perna(8, 17, ['TTT.', '.TTT', '..PP'], 10, 22),
  ], { expressao: 'sorriso', piscar: true, lenco: 'curto' }),
}
