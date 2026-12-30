// Os moldes têm a escala dos nativos. Os pontos vazios deixam ver a peça inferior.
export const cabeca = [
  '.hhhhhh..',
  'hHHhhhhh.',
  'hhfspppp.',
  'hf######.',
  '##GRR#YR.',
  's#Rrr#Rr.',
  'Gu###p##.',
  '.dsspmmp.',
  '..dssss..',
]
export const irmao = [
  '.hhhhhh..',
  'hHHHhhhh.',
  'hhhfpppp.',
  'hffppppp.',
  'usffpffp.',
  'suW#pW#s.',
  'sds#pp#s.',
  '.dspmmpp.',
  '..dssss..',
]

export const roupa = {
  varzea: [
    '.wwppww.',
    'wW#ss#Ww',
    'wWW##Wgw',
    'wWWWggWw',
    'vWggWWwv',
    'vgWwwwvw',
  ],
  metal: [
    '.tkppkt.',
    'tt#ss#tk',
    'ktW##kWk',
    'kkwwWwwk',
    'ktvkwkvk',
    'ktkkkkkt',
  ],
  colete: [
    'vJ....Jv',
    'Jg....gJ',
    'vC.....v',
    'cC.....J',
    'Cc.....j',
    'vJ....gj',
  ],
  terno: [
    'nLWWWWLn',
    'nNWwnCCw',
    'nLnWNCWn',
    'nNnnWCnN',
    'NNnnNcNN',
    'nNNnNNNN',
    'NNNNvNNN',
  ],
}

// Tênis de molas, coturno e sapato social usam a mesma forma em cada orientação.
// O primeiro e o último desenho incluem a meia ou a barra da calça, respectivamente.
export const pes = {
  plano: [
    ['.wW.', 'WWww', 'gvWW'],
    ['.kC.', 'jtck', 'ktkj'],
    ['.nN.', 'tkkJ', 'kktj'],
  ],
  bico: [
    ['wW...', 'vWWwW', 'gwWw.'],
    ['kC...', 'jtckJ', 'ktkj.'],
    ['nN...', 'tkkjJ', 'kktj.'],
  ],
  tras: [
    ['.wv', 'vWW', 'Ww.'],
    ['.kc', 'jCk', 'kj.'],
    ['.NN', 'Jkk', 'tj.'],
  ],
  alto: [
    ['.wW.', 'vWWw', '.gwW'],
    ['.kC.', 'jtck', '.ktJ'],
    ['.nN.', 'tkkJ', '.ktj'],
  ],
  freando: [
    ['.wWW', 'wWWv', 'gvg.'],
    ['.kCj', 'jtcJ', 'ktj.'],
    ['.nNj', 'tkkJ', 'ktj.'],
  ],
  dobrado: [
    ['.wW', 'vWW', 'Ww.'],
    ['.kC', 'jkc', 'kj.'],
    ['.nN', 'ktJ', 'kj.'],
  ],
  ponta: [
    ['.wW', 'vW.', 'wW.'],
    ['.kC', 'jc.', 'kj.'],
    ['.nN', 'tJ.', 'kj.'],
  ],
}
