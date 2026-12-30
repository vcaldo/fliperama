// Letras do letreiro, desenhadas em passos inteiros.
for (const el of document.querySelectorAll('.marca')) {
  const letras = {
    F: ['111111', '111111', '110000', '111110', '111110', '110000', '110000'],
    A: ['011110', '111111', '110011', '111111', '111111', '110011', '110011'],
    Z: ['111111', '111111', '000110', '001100', '011000', '111111', '111111'],
  }
  let d = ''
  Array.from('FAFAZ').forEach((l, n) => letras[l].forEach((linha, y) => {
    Array.from(linha).forEach((c, x) => {
      if (c === '1') d += 'M' + (x * 4 + 8 + n * 28 - y) + ' ' + (y * 5 + 2) + 'h4v5h-4Z'
    })
  }))
  el.innerHTML = '<svg aria-label="Fafaz" role="img" viewBox="0 0 168 40"><path d="' + d +
    '"/><path fill="#ff5434" d="M149 27h10v10h-10zM154 15h10v10h-10zM158 2h10v10h-10z"/></svg>'
}
