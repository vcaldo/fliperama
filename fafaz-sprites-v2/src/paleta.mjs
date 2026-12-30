// Um caractere por pixel. Ponto = transparente. Contorno único em ameixa quase preta.
// Pele: sombra, meio e luz medidos na V1 (AB7163, EDB09B e FCC7B0).
export const paleta = {
  '#': '191523', h: '312631', H: '594451', f: '84605b',
  d: 'ab7163', s: 'edb09b', p: 'fcc7b0', u: 'd68d78', m: '8c384c',
  G: 'ffcf4b', Y: 'ff9222', R: 'fc3820', r: 'a30d2c',
  W: 'fff9f5', w: 'e0e3f2', v: 'a6aecb', g: '535775',
  k: '27253a', t: '39384e', j: '63637a', J: '87889d',
  A: '70203e', B: 'ae2046', b: 'e5465b',
  C: '39ecff', c: '119dc7', N: '242d60', n: '374983', L: '5668a3',
  K: '13152b', F: 'b87930', P: 'ffe284',
}

export const cores = Object.fromEntries(Object.entries(paleta)
  .map(([chave, hex]) => [chave, Buffer.from(hex + 'ff', 'hex')]))
