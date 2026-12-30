// Ensaio visual isolado. O tempo, o deslocamento e os controles pertencem à prévia.
;(async () => {
  const el = id => document.getElementById(id)
  const m = window.FAFAZ
  const raiz = '/fafaz-sprites-v2/'
  const pista = el('pista'), personagem = el('personagem')
  const contexto = el('corpo').getContext('2d')
  contexto.imageSmoothingEnabled = false
  const imagens = new Map()
  await Promise.all([...m.visuais, ...m.camadas].map(async item => {
    const imagem = new Image()
    imagem.src = raiz + item.arquivo
    await imagem.decode()
    imagens.set(item.chave ?? item.id, imagem)
  }))

  // Os trechos somam espaço percorrido, sem deslocar o apoio no repouso ou no pouso.
  const salto = .42
  const corrida = 36 / m.animacoes.run.fps
  const roteiro = [
    ['idle', 1], ['run', corrida, 1], ['jump', salto, 1], ['fall', salto, 1],
    ['land', .16], ['run', corrida, 1], ['skid', .26, .5], ['hurt', .36], ['celebrate', 1.6],
  ]
  let duracao = 0, distancia = 0
  const etapas = roteiro.map(([acao, segundos, velocidade = 0]) => {
    const parte = { acao, segundos, inicio: duracao, origem: distancia, avanco: segundos * velocidade }
    duracao += segundos
    distancia += parte.avanco
    return parte
  })
  const trocas = [0, 1.1, 2.1, 3.1, 4.7, 5.55, 6.4]
  const dicas = {
    sequencia: 'A sequência percorre os oito estados e inverte o sentido na volta.',
    andar: 'Para simular a caminhada, a corrida toca à metade da velocidade.',
    correr: 'A corrida usa os seis quadros originais a 14 fps.',
  }
  let modo = 'sequencia', escala = 2, noite = false
  let rodando = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let tempo = 0, inicio = 0, rumo = 1, fixo = null, atual = '00'
  let margem, largura, elevacao, anterior, ultimoQuadro

  function botao(grupo, valor, texto) {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.valor = valor
    b.textContent = texto
    el(grupo).append(b)
    return b
  }
  function marcar(grupo, valor) {
    const caixa = el(grupo)
    if (caixa.dataset.ativo === String(valor)) return
    caixa.dataset.ativo = valor
    for (const b of caixa.children) b.setAttribute('aria-pressed', b.dataset.valor === String(valor))
  }
  function ouvir(grupo, escolher) {
    el(grupo).addEventListener('click', e => {
      const b = e.target.closest('button')
      if (b) { escolher(b.dataset.valor); renderizar() }
    })
  }
  function local() {
    if (modo !== 'sequencia') {
      const fps = m.animacoes.run.fps / (modo === 'andar' ? 2 : 1)
      return { acao: 'run', fps, segundos: tempo * periodo(), passo: tempo, altura: 0 }
    }
    const t = tempo * duracao
    const etapa = etapas.findLast(e => e.inicio <= t + 1e-8)
    const { acao, origem, avanco } = etapa
    const segundos = Math.max(0, t - etapa.inicio)
    const u = segundos / etapa.segundos
    const fase = acao === 'jump' ? u / 2 : acao === 'fall' ? .5 + u / 2 : 0
    const altura = elevacao * 4 * fase * (1 - fase)
    const progresso = acao === 'skid' ? u * (2 - u) : u
    const recuo = acao === 'hurt' ? Math.sin(u * Math.PI) * 2 * escala / largura : 0
    const passo = Math.min(1, (origem + avanco * progresso) / distancia) - recuo
    return { acao, fps: m.animacoes[acao].fps, segundos, passo, altura }
  }
  function periodo() {
    if (modo === 'sequencia') return duracao
    return Math.max(3, largura / (175 * escala)) * (modo === 'andar' ? 2 : 1)
  }
  // Uma inversão manual preserva o quadro, a posição e a roupa. A borda reflete a trajetória.
  function posicao(passo) {
    const x = inicio + rumo * passo
    if (x < 0) return { x: -x, sentido: -rumo }
    if (x > 1) return { x: 2 - x, sentido: -rumo }
    return { x, sentido: rumo }
  }
  function virar(sentido) {
    const { passo } = local()
    inicio = posicao(passo).x - sentido * passo
    rumo = sentido
  }
  function pintar(v, q, sentido) {
    const chave = [v.id, q.indice, sentido].join('/')
    if (chave === ultimoQuadro) return
    ultimoQuadro = chave
    contexto.setTransform(sentido, 0, 0, 1, sentido === 1 ? 0 : 64, 0)
    contexto.clearRect(0, 0, 64, 96)
    for (const folha of [v.base, ...v.camadas])
      contexto.drawImage(imagens.get(folha), q.x, q.y, 64, 96, 0, 0, 64, 96)
    el('pose').textContent = q.pose
    el('roupa').textContent = v.id + ' · ' + v.nome
    el('corpo').setAttribute('aria-label', 'Fafaz · ' + v.nome + ' · ' + q.pose)
  }
  function renderizar() {
    const { acao, fps, segundos, passo, altura } = local()
    const { indices } = m.animacoes[acao]
    const indice = indices[Math.floor(segundos * fps) % indices.length]
    const troca = modo === 'sequencia' ? trocas.findLastIndex(t => tempo * duracao >= t)
      : Math.min(m.visuais.length - 1, Math.floor(tempo * m.visuais.length))
    const v = fixo === null ? m.visuais[troca] : m.visuais.find(v => v.id === fixo)
    atual = v.id
    const { x, sentido } = posicao(passo)
    const px = Math.round(margem + largura * x)
    personagem.style.transform = 'translate(' + px + 'px,' + -Math.round(altura) + 'px)'
    pintar(v, m.quadros[indice], sentido)
    marcar('lados', sentido)
    marcar('visuais', atual)
    marcar('gestos', acao)
    marcar('modos', modo)
    marcar('zoom', escala)
    el('tempo').value = Math.round(1000 * tempo)
    const ritmo = (fps ? fps + ' fps' : m.animacoes[acao].nome) + ' · ' + escala + '×'
    if (el('ritmo').value !== ritmo) el('ritmo').value = ritmo
    const dados = { visual: atual, animacao: acao, indice, sentido, modo, rodando, escala, x: px }
    for (const [k, valor] of Object.entries(dados))
      if (pista.dataset[k] !== String(valor)) pista.dataset[k] = valor
  }
  function fundo() {
    window.desenharVila(el('vila'), noite ? 'noite' : 'dia', pista.clientWidth, pista.clientHeight)
  }
  function dimensionar() {
    pista.style.setProperty('--f', escala)
    const espaco = pista.clientWidth - 64 * escala
    margem = Math.min(44, Math.floor(espaco / 5))
    largura = espaco - 2 * margem
    elevacao = Math.min(65 * escala, pista.clientHeight - 38 - 96 * escala - 53)
    fundo()
    renderizar()
  }
  function tocar(ativo) {
    rodando = ativo
    anterior = undefined
    el('play').textContent = ativo ? 'Ⅱ' : '▶'
    el('play').setAttribute('aria-label', ativo ? 'Pausar' : 'Reproduzir')
    renderizar()
  }
  function selecionar(id) {
    fixo = id
    el('auto').setAttribute('aria-pressed', id === null)
    renderizar()
  }
  for (const v of m.visuais) {
    const b = botao('visuais', v.id, v.nome)
    const codigo = document.createElement('span')
    codigo.className = 'codigo'
    codigo.textContent = v.id
    const img = new Image()
    img.alt = ''
    img.className = 'pixel'
    img.src = raiz + 'frames/' + v.id + '/idle-01.png'
    b.prepend(codigo, img)
  }
  for (const acao of new Set(etapas.map(e => e.acao))) botao('gestos', acao, m.animacoes[acao].nome)
  ouvir('modos', valor => {
    if (valor === modo) return
    const pos = posicao(local().passo)
    modo = valor
    if (modo !== 'sequencia') tempo = pos.sentido === 1 ? pos.x : 1 - pos.x
    else tempo = 0
    rumo = pos.sentido
    inicio = rumo === 1 ? 0 : 1
    el('dica').textContent = dicas[modo]
  })
  ouvir('gestos', acao => {
    modo = 'sequencia'
    el('dica').textContent = dicas[modo]
    tempo = etapas.find(e => e.acao === acao).inicio / duracao
  })
  ouvir('zoom', n => { escala = Number(n); dimensionar() })
  ouvir('lados', n => virar(Number(n)))
  ouvir('visuais', selecionar)
  el('auto').onclick = () => selecionar(fixo === null ? atual : null)
  el('play').onclick = () => tocar(!rodando)
  el('tempo').oninput = () => { tempo = el('tempo').valueAsNumber / 1000; tocar(false) }
  el('colisao').onchange = () => pista.classList.toggle('guias', el('colisao').checked)
  el('noite').onclick = () => {
    noite = !noite
    el('noite').setAttribute('aria-pressed', noite)
    fundo()
  }
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input')) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') virar(e.key === 'ArrowLeft' ? -1 : 1)
    else if (e.code === 'Space' && !e.target.matches('button,a')) tocar(!rodando)
    else if (e.key.toLowerCase() === 'c' && !e.repeat) el('colisao').click()
    else return
    e.preventDefault()
    renderizar()
  })
  function animar(agora) {
    if (rodando && anterior !== undefined) {
      tempo += Math.min(.1, (agora - anterior) / 1000) / periodo()
      if (tempo >= 1) {
        const final = posicao(1)
        tempo -= 1
        inicio = final.x
        rumo = inicio === 1 ? -1 : inicio === 0 ? 1 : final.sentido
      }
      renderizar()
    }
    anterior = agora
    requestAnimationFrame(animar)
  }
  dimensionar()
  tocar(rodando)
  new ResizeObserver(dimensionar).observe(pista)
  pista.dataset.pronto = 'true'
  requestAnimationFrame(animar)
})().catch(erro => {
  const aviso = document.getElementById('aviso')
  aviso.textContent = 'Não foi possível carregar as folhas do Fafaz. Confira o servidor local e recarregue a página.'
  aviso.hidden = false
  console.error(erro)
})
