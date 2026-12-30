import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import { abrir, caminho, existe, ler, lerJSON, sha } from './arquivos.mjs'

const assets = '../fafaz-assets/'
const v1 = '../fafaz-sprites/'
const roteiro = assets + 'fafaz-codex.md'

export function inventariar() {
  const arquivos = {}
  for (const dir of [assets, v1]) {
    const lista = readdirSync(caminho(dir), { recursive: true }).sort()
    for (const rel of lista) {
      const nome = dir + rel.replaceAll('\\', '/')
      const stat = statSync(caminho(nome))
      if (!stat.isFile()) continue
      const info = { sha256: sha(nome), bytes: stat.size }
      if (nome.endsWith('.png')) {
        const { width, height } = abrir(nome)
        info.dimensoes = [width, height]
      }
      arquivos[nome] = info
    }
  }
  const referencias = {}
  for (const [, esperado, nome] of ler(roteiro).toString().matchAll(/([\da-f]{64})  (\d\d-idle-\d\d.png)/g)) {
    assert.equal(arquivos[assets + nome].sha256, esperado, nome)
    referencias[nome] = esperado
  }
  assert.equal(Object.keys(referencias).length, 8)
  const anterior = lerJSON(v1 + 'progresso.json')
  assert.deepEqual(anterior.originais, referencias)
  for (const q of anterior.quadros) {
    for (const t of q.tentativas.filter(t => t.arquivo))
      assert.equal(arquivos[v1 + t.arquivo].sha256, t.sha256, t.arquivo)
    if (q.arquivos.matriz)
      assert.equal(arquivos[v1 + q.arquivos.matriz].sha256, q.shaMatriz ?? referencias[q.visual + '-' + q.pose + '.png'])
  }
  const listar = prefixo => Object.keys(arquivos).filter(n => n.startsWith(v1 + prefixo) && n.endsWith('.png'))
  const ultima = anterior.quadros.find(q => q.visual === '00' && q.pose === 'run-05')
  assert.equal(ultima.arquivos.arte, 'geracoes/00/run-05-02.png')
  assert(!existe(v1 + 'geracoes/00/run-06-01.png'))
  return {
    referencias, arquivos,
    anterior: {
      registro: v1 + 'progresso.json', atualizado: anterior.atualizado,
      manifesto: existe(v1 + 'manifesto.json') ? v1 + 'manifesto.json' : null,
      estados: anterior.resumo.porEstado, matrizes: listar('matrizes/'), geracoes: listar('geracoes/'),
      previa: v1 + 'ferramentas/tmp/painel.png',
      ultimaArteSelecionada: v1 + ultima.arquivos.arte, ultimaMatriz: v1 + 'matrizes/00/run-04.png',
      ultimoPedido: v1 + 'ferramentas/fila/00-run-06.json',
      incompletos: [
        'idle-03 e run-01 a run-04 aguardavam conferência de matriz.',
        'run-05 teve a segunda arte selecionada, sem matriz. run-06 ficou no pedido, sem PNG.',
        '124 posições pendentes no registro, incluindo as repetições. Sem folhas ou manifesto.',
      ],
      aproveitamento: [
        'Paleta de pele aferida em 00-idle-01 e registrada em 00-idle-03.',
        'Ritmo do repouso, ordem das pernas, contatos e oclusão do braço na corrida.',
        'Biblioteca de PNG, ampliação inteira e gravação atômica. Nenhuma matriz foi reamostrada.',
      ],
    },
    v2Existente: false,
  }
}

export function conferirFontes(inventario) {
  for (const [nome, info] of Object.entries(inventario.arquivos))
    assert.equal(sha(nome), info.sha256, 'Fonte alterada: ' + nome)
}
