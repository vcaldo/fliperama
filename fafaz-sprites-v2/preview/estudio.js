'use strict'
const dados = window.FAFAZ
const el = id => document.getElementById(id)
const idDois = i => String(i).padStart(2, '0')
const imagens = new Map()
const superficie = el('palco')
const estado = {
  visual: 0, modo: 'folha', animacao: 'run', passo: 0, fundo: 'dia', sentido: 'direita',
  escala: window.innerWidth < 550 ? 2 : 3, tocando: !matchMedia('(prefers-reduced-motion: reduce)').matches,
}
const ciclo = () => dados.animacoes[estado.animacao]
const quadro = () => ciclo().indices[estado.passo]
const visual = () => dados.visuais[estado.visual]
let anterior = 0, tempo = 0
const folhas = [...dados.visuais, ...dados.camadas]

function botao(pai, texto, valor) {
  const b = document.createElement('button')
  b.type = 'button'
  b.dataset.valor = valor
  b.textContent = texto
  pai.append(b)
  return b
}
function pressionar(grupo, valor) {
  for (const b of el(grupo).querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(b.dataset.valor === String(valor)))
}
function escolher(id, acao) {
  el(id).addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b || b.disabled) return
    acao(b.dataset.valor)
  })
}

async function carregar(item) {
  const img = new Image()
  img.src = '../' + item.arquivo
  await img.decode()
  if (img.naturalWidth !== 512 || img.naturalHeight !== 288) throw Error(item.arquivo)
  imagens.set(item.chave || item.id, img)
}

function tela(rotulo, nomes) {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 96
  c.setAttribute('role', 'img')
  c.setAttribute('aria-label', rotulo)
  c.dataset.folhas = nomes.join(',')
  return c
}

// O mesmo índice, a mesma origem e o mesmo flip para todos os desenhos.
function desenhar(c) {
  const { x, y } = dados.quadros[quadro()]
  const ctx = c.getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, 64, 96)
  if (estado.sentido === 'esquerda') ctx.setTransform(-1, 0, 0, 1, 64, 0)
  for (const chave of c.dataset.folhas.split(','))
    ctx.drawImage(imagens.get(chave), x, y, 64, 96, 0, 0, 64, 96)
}

function exibirQuadro() {
  const i = quadro()
  const nome = dados.quadros[i].pose
  const prefixo = visual().id + '/' + nome + '.png'
  const ref = visual().id === '00' && i === 1 ? 'idle-02' : 'idle-01'
  el('original').href = 'referencias.html#ref-' + visual().id + '-' + ref
  el('pose').textContent = nome
  el('nativo').href = '../nativos/' + prefixo
  el('quadro').href = '../frames/' + prefixo
  el('nativo').download = 'fafaz-' + visual().id + '-' + nome + '-16x24.png'
  el('quadro').download = 'fafaz-' + visual().id + '-' + nome + '-64x96.png'
  for (const c of document.querySelectorAll('canvas[data-folhas]')) desenhar(c)
  for (const b of document.querySelectorAll('#sequencia button, #indices button')) {
    const atual = String(Number(b.dataset.valor) === i)
    if (b.getAttribute('aria-current') !== atual) b.setAttribute('aria-current', atual)
  }
  superficie.dataset.indice = i
}

function dimensionar() {
  const n = el('personagens').childElementCount
  if (!n) return
  const limite = Math.max(1, Math.min(4, Math.floor((superficie.clientWidth / n - 4) / 64)))
  const esc = Math.min(estado.escala, limite)
  superficie.style.setProperty('--largura', 64 * esc + 'px')
  superficie.style.setProperty('--altura', 96 * esc + 'px')
  el('zoom').textContent = esc + '×'
  el('reduzir').disabled = esc === 1
  el('ampliar').disabled = esc >= limite
  window.desenharVila(el('vila'), estado.fundo, superficie.clientWidth, superficie.clientHeight, n > 1)
}

function montarPalco() {
  const v = visual()
  const grupo = el('personagens')
  grupo.replaceChildren()
  function mostrar(item, porCamadas, descricao) {
    const f = document.createElement('figure')
    const s = document.createElement('div')
    s.className = 'sprite'
    f.dataset.visual = item.id
    const nomes = porCamadas ? [item.base, ...item.camadas] : [item.id]
    s.append(tela(item.nome + ' · ' + descricao, nomes))
    const legenda = document.createElement('figcaption')
    legenda.textContent = descricao
    if (estado.modo === 'trocas' && item === v) legenda.className = 'atual'
    f.append(s, legenda)
    grupo.append(f)
  }
  if (estado.modo === 'trocas') {
    for (const item of dados.visuais.slice(3))
      mostrar(item, true, item.id + ' · ' + ['Morcego', 'Bandana', 'Colete', 'Irmão'][Number(item.id) - 3])
  } else {
    const total = v.camadas.length
    const nomePilha = total ? '00 + ' + total + (total === 1 ? ' camada' : ' camadas') : v.id + ' · Sem camadas'
    if (estado.modo !== 'camadas') mostrar(v, false, estado.modo === 'comparar' ? 'Folha ' + v.id : v.id + ' · ' + v.nome)
    if (estado.modo !== 'folha') mostrar(v, true, nomePilha)
  }
  dimensionar()
  exibirQuadro()
}

function escolherVisual(numero) {
  estado.visual = Number(numero)
  const v = visual()
  if (estado.modo === 'trocas' && estado.visual < 3) estado.modo = 'folha'
  pressionar('modo', estado.modo)
  pressionar('visuais', estado.visual)
  el('selecao').textContent = 'Nº ' + v.id
  el('download').href = '../' + v.arquivo
  el('download').download = 'fafaz-' + v.id + '.png'
  el('folha').src = '../' + v.arquivo
  el('folha').alt = 'Folha ' + v.id + ' · ' + v.nome
  el('nome').textContent = v.id + ' · ' + v.nome
  el('descricao').textContent = [
    'Camisa de várzea, bermuda e tênis de molas. Esta é a base dos cinco figurinos seguintes.',
    'Os coturnos pretos com cadarços azul-piscina cobrem o tênis e a meia.',
    'O jeans grafite cobre a bermuda. A corrente fica no quadril.',
    'A camiseta preta traz as asas abertas do morcego prateado.',
    'A bandana vinho e as duas munhequeiras entram juntas na camada crown.',
    'O colete aberto deixa o morcego à vista. A asa azul aparece do lado do brinco.',
    'Na igreja, use a folha 06 sozinha. A mão próxima segura a Bíblia durante todo o ciclo.',
  ][estado.visual]
  el('pilha').replaceChildren()
  for (const nome of [v.base, ...v.camadas]) {
    const item = folhas.find(f => (f.chave || f.id) === nome)
    const a = document.createElement('a')
    a.title = 'Baixar ' + item.nome
    a.href = '../' + item.arquivo
    a.download = 'fafaz-' + nome + '.png'
    const c = tela(item.nome, [nome])
    c.className = 'quadriculado'
    a.append(c, item.chave || 'Base ' + item.id)
    el('pilha').append(a)
  }
  montarPalco()
}

function reproduzir(rodar) {
  estado.tocando = Boolean(rodar && ciclo().loop)
  anterior = tempo = 0
  const acao = estado.tocando ? 'Pausar' : 'Reproduzir'
  const play = el('play')
  play.disabled = !ciclo().loop
  play.title = play.disabled ? 'Pose fixa' : acao + ' (espaço)'
  play.setAttribute('aria-label', acao)
  play.querySelector('use').setAttribute('href', estado.tocando ? '#pausar' : '#tocar')
  superficie.dataset.rodando = String(estado.tocando)
}
function animar(nome, passo = 0, rodar = true) {
  estado.animacao = nome
  estado.passo = passo
  pressionar('animacoes', nome)
  el('velocidade').textContent = ciclo().fps ? ciclo().fps + ' fps · ciclo' : 'Quadro fixo'
  const seq = el('sequencia')
  if (seq.dataset.nome !== nome) {
    seq.replaceChildren()
    for (const i of ciclo().indices) {
      const b = botao(seq, idDois(i), i)
      b.title = dados.quadros[i].pose
      b.setAttribute('aria-label', 'Índice ' + i + ', ' + b.title)
    }
    seq.dataset.nome = nome
  }
  reproduzir(rodar)
  exibirQuadro()
}
function pular(i) {
  const [chave, anim] = Object.entries(dados.animacoes).find(([, a]) => a.indices.includes(i))
  animar(chave, anim.indices.indexOf(i), false)
}
function passo(delta) {
  const n = ciclo().indices.length
  if (n === 1) pular((quadro() + delta + 19) % 19)
  else animar(estado.animacao, (estado.passo + n + delta) % n, false)
}
function espelhar(sentido) {
  estado.sentido = sentido
  pressionar('sentido', sentido)
  exibirQuadro()
}
function baixarLocal(e) {
  const arquivo = e.target.closest('a[download]')
  if (!arquivo || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
  const nome = arquivo.getAttribute('href').replace(/^\.\.\//, '')
  const dados = window.FAFAZ_PNG[nome]
  if (!dados) return
  e.preventDefault()
  const bytes = Uint8Array.from(atob(dados), c => c.charCodeAt(0))
  const link = document.createElement('a')
  link.download = arquivo.download
  link.href = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function tick(t) {
  if (estado.tocando) {
    if (anterior) tempo += t - anterior
    anterior = t
    const frames = Math.floor(tempo * ciclo().fps / 1000)
    if (frames > 0) {
      tempo -= frames * 1000 / ciclo().fps
      estado.passo = (estado.passo + frames) % ciclo().indices.length
      exibirQuadro()
    }
  }
  requestAnimationFrame(tick)
}

function iniciar() {
  if (location.protocol === 'file:' && window.FAFAZ_PNG) document.addEventListener('click', baixarLocal)
  for (const [i, v] of dados.visuais.entries()) {
    const b = botao(el('visuais'), '', i)
    const img = new Image()
    img.src = '../frames/' + v.id + '/idle-01.png'
    img.alt = ''
    img.className = 'pixel'
    const id = document.createElement('span')
    id.textContent = v.id
    id.className = 'codigo'
    b.append(id, img, v.nome)
    b.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#ok"/></svg>')
  }
  for (let i = 0; i < 24; i++) {
    const b = botao(el('indices'), '', i)
    const s = document.createElement('span')
    s.textContent = idDois(i)
    b.append(s)
    b.disabled = i >= 19
    b.title = b.disabled ? 'Reservado' : dados.quadros[i].pose
    b.setAttribute('aria-label', 'Célula ' + i + ' · ' + b.title)
  }
  for (const [k, item] of Object.entries(dados.animacoes)) botao(el('animacoes'), item.nome, k)
  escolher('visuais', escolherVisual)
  escolher('animacoes', nome => animar(nome))
  escolher('sentido', espelhar)
  escolher('modo', modo => {
    estado.modo = modo
    if (modo === 'trocas' && estado.visual < 3) escolherVisual(3)
    else { pressionar('modo', modo); montarPalco() }
  })
  escolher('fundos', fundo => {
    estado.fundo = fundo
    superficie.dataset.fundo = fundo
    pressionar('fundos', fundo)
    dimensionar()
  })
  for (const id of ['reduzir', 'ampliar']) el(id).onclick = () => {
    estado.escala = parseInt(el('zoom').textContent, 10) + (id === 'reduzir' ? -1 : 1)
    dimensionar()
  }
  el('colisao').onchange = () => superficie.classList.toggle('guias', el('colisao').checked)
  el('play').onclick = () => reproduzir(!estado.tocando)
  el('voltar').onclick = () => passo(-1)
  el('avancar').onclick = () => passo(1)
  escolher('sequencia', i => pular(Number(i)))
  escolher('indices', i => pular(Number(i)))
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') passo(e.key === 'ArrowLeft' ? -1 : 1)
    else if (e.key === ' ' && !e.target.closest('button,input,a')) reproduzir(!estado.tocando)
    else if (e.key.toLowerCase() === 'f') espelhar(estado.sentido === 'direita' ? 'esquerda' : 'direita')
    else if (e.key.toLowerCase() === 'c') el('colisao').click()
    else return
    e.preventDefault()
  })
  document.addEventListener('visibilitychange', () => { anterior = 0 })
  escolherVisual(0)
  animar(estado.animacao, 0, estado.tocando)
  new ResizeObserver(dimensionar).observe(superficie)
  superficie.dataset.pronto = 'true'
  requestAnimationFrame(tick)
}

Promise.all(folhas.map(carregar)).then(iniciar).catch(e => {
  el('erro').hidden = false
  el('erro').textContent = 'Não foi possível abrir as folhas. Confira o diretório sheets e recarregue a página.'
  console.error(e)
})
