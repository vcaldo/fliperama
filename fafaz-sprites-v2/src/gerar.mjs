import { ampliar, codificar, existe, gravar, ler, preservar, sha } from './arquivos.mjs'
import { amostra, encaixe, todas, poses } from './catalogo.mjs'
import { abrirProgresso, quadro, salvar } from './progresso.mjs'
import { conferirFontes } from './inventario.mjs'
import { validarPNG, validarQuadro } from './conferencia.mjs'
import { desenhar, desenharPeca } from './desenho.mjs'
import { montar } from './folhas.mjs'

const opcoes = new Set(process.argv.slice(2))
const lote = opcoes.has('--prova') ? amostra :
  opcoes.has('--base') ? todas.filter(([v]) => v === '00') :
    opcoes.has('--encaixe') ? encaixe : todas
for (const op of opcoes)
  if (!['--prova', '--base', '--encaixe', '--revisar'].includes(op)) throw Error('Opção desconhecida: ' + op)
const registro = abrirProgresso()
conferirFontes(registro.inventario)

function emitir(nome, img, anterior) {
  const png = codificar(img)
  if (existe(nome)) {
    if (ler(nome).equals(png)) return false
    let valido = false
    try {
      const file = validarPNG(nome, img.width, img.height)
      if (file.data.equals(img.data)) return false
      valido = true
    } catch { /* Preservar arquivos truncados antes de refazer. */ }
    if (valido && sha(nome) !== anterior)
      throw Error('Edição externa preservada em ' + nome + '. Incorpore-a à matriz antes de continuar.')
    if (valido && !opcoes.has('--revisar'))
      throw Error('A matriz mudou. Use --revisar para arquivar a versão anterior de ' + nome)
    preservar(nome)
  }
  gravar(nome, png)
  return true
}

function produzir(visual, indice) {
  const q = quadro(registro, visual, indice)
  const pose = poses[indice]
  const nativo = desenhar(visual, pose)
  const imagens = { nativo, quadro: ampliar(nativo) }
  if (q.arquivos.peca) imagens.peca = ampliar(desenharPeca(visual, pose))
  let alterou = false
  for (const [tipo, nome] of Object.entries(q.arquivos))
    if (emitir(nome, imagens[tipo], q.sha256?.[tipo])) alterou = true
  const anterior = imagens.peca ? ampliar(desenhar(Number(visual) - 1, pose)) : null
  validarQuadro(q, nativo, anterior)
  const hashes = Object.fromEntries(Object.entries(q.arquivos).map(([k, n]) => [k, sha(n)]))
  if (!alterou && q.estado === 'validado' && JSON.stringify(hashes) === JSON.stringify(q.sha256)) return false
  q.estado = 'validado'
  q.sha256 = hashes
  q.revisao = {
    tecnica: 'PNG RGBA8 e alfa binário. Matriz e ampliação 4× idênticas.',
    ...(imagens.peca ? { encaixe: 'Sobreposição exata nos dois sentidos.' } : {}),
  }
  delete registro.conferenciaFinal
  salvar(registro)
  return true
}

let gerados = 0
for (const [v, i] of lote) {
  try {
    if (produzir(v, i)) gerados++
  } catch (erro) {
    const q = quadro(registro, v, i)
    q.estado = 'revisar'
    q.revisao = { erro: erro.message }
    delete registro.conferenciaFinal
    salvar(registro)
    throw erro
  }
}
console.log(lote.length + ' combinações conferidas, ' + gerados + ' atualizadas.', registro.resumo)
if (lote === todas) montar(registro, emitir)
