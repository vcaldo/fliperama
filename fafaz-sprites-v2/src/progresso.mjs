import { existe, gravar, json, lerJSON, preservar } from './arquivos.mjs'
import { amostra, arquivos, encaixe, estilo, poses, todas } from './catalogo.mjs'
import { inventariar } from './inventario.mjs'

const arquivo = 'progresso.json'
const ordem = [...amostra, ...todas.filter(([v]) => v === '00'), ...encaixe, ...todas]
export function quadro(d, v, i) {
  return d.quadros.find(q => q.visual === v && q.indice === i)
}
export function salvar(d) {
  d.atualizado = new Date().toISOString()
  const faltam = d.quadros.filter(q => q.estado !== 'validado')
  d.resumo = { combinacoes: d.quadros.length, validados: d.quadros.length - faltam.length, pendentes: faltam.length }
  const proxima = ordem.find(([v, i]) => quadro(d, v, i).estado !== 'validado')
  d.proximaAcao = proxima ? 'Validar ' + proxima[0] + '-' + poses[proxima[1]] :
    d.conferenciaFinal ? 'Nenhuma pendência da etapa B. Rever em preview/index.html.' : 'Montar e validar as folhas e revisar a prévia.'
  gravar(arquivo, json(d))
}
export function abrirProgresso() {
  if (existe(arquivo)) {
    try {
      const d = lerJSON(arquivo)
      if (d.versao === 'V2' && d.inventario && Array.isArray(d.quadros) && d.quadros.length === todas.length &&
          todas.every(([v, i]) => quadro(d, v, i)?.pose === poses[i])) return d
    } catch (erro) {
      if (!(erro instanceof SyntaxError)) throw erro
    }
    // Recuperar o registro lendo os PNGs de volta. O gerador não substitui
    // um desenho válido divergente se não houver hash conhecido para ele.
    preservar(arquivo)
  }
  const inventario = existe('revisao/inventario.json') ? lerJSON('revisao/inventario.json') : inventariar()
  if (!existe('revisao/inventario.json')) gravar('revisao/inventario.json', json(inventario))
  const d = {
    etapa: 'B', versao: 'V2', estilo, inventario,
    quadros: todas.map(([visual, indice]) => {
      const pose = poses[indice]
      const ref = visual === '00' && indice === 1 ? '00-idle-02' : visual + '-idle-01'
      return {
        visual, indice, pose, estado: 'pendente',
        origem: {
          fonte: 'src/desenho.mjs', pose: 'src/poses.mjs#' + pose,
          referencia: '../fafaz-assets/' + ref + '.png',
          ...(indice === 3 ? { retorno: 'idle-01' } : {}),
        },
        arquivos: arquivos(visual, pose), revisao: null,
      }
    }),
  }
  salvar(d)
  return d
}
