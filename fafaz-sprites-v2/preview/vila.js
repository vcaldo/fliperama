// Cenário exclusivo do visualizador. Sem textura externa ou pixels nos atlas.
window.desenharVila = (canvas, fundo, largura, altura, coletivo = false) => {
  const noite = fundo === 'noite'
  canvas.hidden = !noite && fundo !== 'dia'
  if (canvas.hidden || !largura || !altura) return
  const passo = largura >= 730 ? 3 : 2
  const w = Math.ceil(largura / passo)
  const base = Math.ceil((altura - 38) / passo)
  const h = base + Math.ceil(38 / passo)
  canvas.width = w
  canvas.height = h
  canvas.style.width = w * passo + 'px'
  canvas.style.height = h * passo + 'px'
  // O topo da calçada coincide com o limite inferior da célula de jogo.
  canvas.style.top = altura - 38 - base * passo + 'px'
  const ctx = canvas.getContext('2d')
  const caixa = (x, y, l, a, cor) => {
    ctx.fillStyle = cor
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(l), Math.ceil(a))
  }
  let semente = 87
  function escolha(n) {
    semente = (semente * 16807) % 2147483647
    return semente % n
  }
  const quadrado = (x, y, c) => caixa(x, y, 1, 1, c)
  function disco(x, y, r, cor) {
    for (let j = -r; j <= r; j++) {
      const t = Math.floor(Math.sqrt(r * r - j * j))
      caixa(x - t, y + j, 2 * t + 1, 1, cor)
    }
  }

  const ceu = noite ? '#29294e' : '#9cdded'
  caixa(0, 0, w, h, ceu)
  for (const [deslocamento, tom] of (noite
    ? [[.46, '#343464'], [.62, '#404172'], [.75, '#565082']]
    : [[.37, '#abe4ee'], [.56, '#beeaeb'], [.71, '#f3edc6']])) {
    caixa(0, base * deslocamento, w, h, tom)
  }
  const sol = Math.floor((coletivo ? .857 : .796) * w)
  const alto = Math.floor((coletivo ? .18 : .225) * base)
  if (noite) {
    for (let i = 0; i < w / 4; i++) {
      const x = escolha(w), y = escolha(Math.floor(base * .55))
      if (i % 13 === 1) {
        caixa(x, y - 1, 1, 3, '#eee3b0')
        caixa(x - 1, y, 3, 1, '#eee3b0')
      } else quadrado(x, y, i % 4 ? '#666293' : '#aaa7cb')
    }
    disco(sol, alto, 10, '#f8eab9')
    disco(sol - 4, alto - 3, 9, ceu)
  } else {
    disco(sol, alto, 13, '#ffe597')
    disco(sol, alto, 11, '#fff3b3')
  }
  function nuvem(x, y, tam) {
    const luz = noite ? '#484877' : '#fffae5'
    const sombra = noite ? '#373862' : '#d8efee'
    for (const [a, b, l, c] of [[0,0,32,2], [4,-2,25,2], [7,-4,18,3], [10,-7,8,4], [12,-8,4,1], [21,-5,3,2]]) {
      caixa(x + Math.round(a * tam), y + Math.round(b * tam), Math.round(l * tam), c, luz)
    }
    caixa(x + 2, y + 1, 28 * tam, 1, sombra)
    caixa(x + 12, y + 2, 13 * tam, 1, sombra)
    caixa(x - 5, y + 1, 3, 1, luz)
  }
  nuvem(w * .11, base * .25, 1.24)
  nuvem(w * .26, base * .43, .6)
  nuvem(w * (coletivo ? .65 : .72), base * .30, .7)
  nuvem(w * .95, base * .44, .86)
  // Com vários figurinos, a vila inteira fica no plano distante. O contraste
  // mais baixo evita confundir janelas e postes com pulseiras ou calçados.
  if (coletivo) {
    caixa(0, Math.floor(base * .61), w, base, noite ? '#656494' : '#f5efcc')
  }
  const horizonte = noite ? ['#494878','#3c3b6a'] : ['#acd4db','#8eb9cc']
  for (let j = 0; j < 2; j++) {
    for (let x = -6; x < w;) {
      const l = 4 + escolha(11)
      const y = base - 10 - escolha(16) - (1 - j) * 7
      caixa(x, y, l, base - y, horizonte[j])
      if (escolha(3) === 0) caixa(x + 2, y - 5, 1, 5, horizonte[j])
      for (let dx = 2; dx < l - 1; dx += 3)
        for (let k = y + 2; k < base - 7; k += 4)
          if (escolha(4) === 0) caixa(x + dx, k, 1, 2, noite ? '#8a7691' : '#cce0d4')
      x += l + 1
    }
  }
  const paredes = noite ? ['#53507b','#676085','#54486f','#696087','#4d496d'] :
    ['#f3c488','#e8a579','#f4e3b1','#c78e7a','#ddab89']
  const lateral = noite ? '#3d355e' : '#b6756b'
  const telha = noite ? '#817095' : '#f7d396'
  const tijolo = noite ? '#352e51' : '#935f69'
  // Duas encostas em volta do vale deixam a silhueta central livre.
  for (const nivel of [0,1]) {
    for (let x = -6; x < w;) {
      const l = 9 + escolha(13)
      const borda = Math.abs((x + l / 2) / w - .5) * 2
      const y = base - Math.round((borda ** 1.6) * base * (coletivo ? .16 : .28)) - (nivel ? -6 : 8) - escolha(10)
      if (y >= base) { x += l; continue }
      const cor = paredes[escolha(paredes.length)]
      caixa(x, y, l, base - y, cor)
      caixa(x + l - 4, y, 4, base - y, lateral)
      caixa(x - 1, y - 1, l + 2, 2, tijolo)
      caixa(x - 1, y - 1, l - 2, 1, telha)
      for (let a = 2; a < l - 6; a += 5) {
        for (let k = y + 3; k < base - 2; k += 7) {
          caixa(x + a, k, 3, 4, lateral)
          caixa(x + a, k, 2, 3, noite && escolha(3) === 0 ? '#ffc382' : tijolo)
          caixa(x + a, k + 3, 3, 1, telha)
        }
      }
      if (escolha(3) === 0 && borda > .35) {
        caixa(x + 4, y - 10, 1, 10, tijolo)
        caixa(x + 1, y - 9, 7, 1, tijolo)
        caixa(x + 2, y - 7, 5, 1, tijolo)
      } else if (escolha(3) === 0) {
        caixa(x + 2, y - 5, 6, 4, noite ? '#393454' : '#6689af')
        caixa(x + 1, y - 6, 8, 1, noite ? '#30294d' : '#54789f')
      }
      x += l
    }
  }
  const verde = noite ? ['#242b48','#2b3953','#37476a'] : ['#407071','#538979','#77aa7d']
  for (const e of [0, w - 1]) {
    for (let i = 0; i < 10; i++) {
      const r = 3 + escolha(6), x = e + (e ? -1 : 1) * escolha(Math.floor(w * .15))
      const y = base - 1 - escolha(7)
      disco(x, y, r, verde[0])
      disco(x, y - 2, r - 1, verde[1])
      caixa(x - 2, y - r, 3, 1, verde[2])
    }
  }
  const fio = noite ? '#24223d' : '#5a5869'
  for (const direita of (coletivo ? [] : [false, true])) {
    const poste = direita ? w - 14 : 12
    const topo = Math.floor(base * (direita ? .5 : .41))
    caixa(poste, topo, 2, base - topo, fio)
    caixa(poste - 4, topo + 2, 11, 1, fio)
    caixa(poste - 3, topo, 1, 2, fio)
    caixa(poste + 5, topo, 1, 2, fio)
    const sinal = direita ? -1 : 1
    const vao = Math.min(42, Math.floor(w * .14))
    const destino = poste + sinal * vao
    const desce = Math.floor(vao * .36)
    caixa(destino, topo + desce, 1, base - topo - desce, fio)
    caixa(destino - 2, topo + desce + 2, 5, 1, fio)
    for (let x = -15; x <= vao; x++) {
      const t = x / vao
      const y = topo + 2 + (x < 0 ? x / 3 : t * desce + 4 * (1 - t) * t * Math.floor(vao / 7))
      quadrado(poste + sinal * x, y, fio)
      quadrado(poste + sinal * x, y + 2, fio)
    }
  }
  if (coletivo) {
    ctx.globalAlpha = noite ? .59 : .43
    caixa(0, Math.floor(base * .61), w, base, noite ? '#7976a2' : '#f5efcc')
    ctx.globalAlpha = 1
  }
  caixa(0, base - 3, w, 3, noite ? '#3f395c' : '#c8856a')
  caixa(0, base - 3, w, 1, telha)
  caixa(0, base, w, h - base, noite ? '#403852' : '#936350')
  caixa(0, base, w, 1, noite ? '#ffb165' : '#fff1b1')
  caixa(0, base + 1, w, 1, noite ? '#ac7083' : '#e39d56')
  for (let x = 0; x < w; x += 16) caixa(x, base + 2, 1, 5, fio)
}
