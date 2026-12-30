import assert from 'node:assert/strict'
import { lerJSON, sha } from './arquivos.mjs'
import { salvar } from './progresso.mjs'

// A leitura visual é específica de uma edição. Nem a geração de PNGs nem o
// comando de registro podem fabricar ou transportar essa revisão para outra arte.
export function verificarRevisao(d, m, registrar) {
  const arquivo = 'revisao/leitura.json'
  const leitura = lerJSON(arquivo)
  const navegador = lerJSON(m.caminhos.navegadores)
  const jogo = lerJSON(m.caminhos.jogador)
  const manifesto = sha('manifesto.json')
  assert.equal(leitura.estilo, m.estilo)
  assert.equal(leitura.manifesto, manifesto, 'A leitura visual pertence a outra edição')
  assert.equal(navegador.manifesto, manifesto, 'Testar a prévia com as folhas atuais')
  assert.equal(jogo.manifesto, manifesto, 'Testar o jogador com as folhas atuais')
  assert.equal(leitura.referencias, navegador.previa['preview/referencias.png'])
  for (const k of ['prova', 'direita', 'esquerda', 'animacao']) {
    const nome = m.caminhos[k]
    assert.equal(leitura[k], sha(nome), nome + ' mudou depois da leitura visual')
    assert.equal(navegador.previa[nome], leitura[k], nome)
  }
  for (const [nome, esperado] of Object.entries(navegador.previa))
    assert.equal(sha(nome), esperado, 'Arquivo alterado depois do ensaio no navegador: ' + nome)
  for (const motor of ['chromium', 'firefox', 'webkit']) {
    assert.equal(navegador.motores[motor].downloads, 4)
    const { afericoes, trocas, fundos, escalas, telas, arquivoLocal } = navegador.motores[motor]
    assert.deepEqual([afericoes, trocas, fundos, escalas, telas, arquivoLocal], [532, 48, 5, 4, 8, true], motor)
  }
  for (const direcao of ['esquerda', 'direita']) {
    for (const nome of ['idle', 'run', 'celebrate']) {
      const ciclo = navegador.ciclos.find(c => c.animacao === nome && c.direcao === direcao)
      const { indices, fps } = m.animacoes[nome]
      assert.deepEqual(ciclo.vistos, [...indices.slice(1), indices[0], indices[1]])
      assert(Math.abs(ciclo.fps - fps) < .14 * fps)
    }
  }
  assert.equal(jogo.commit, m.origem.pixelPrincess.commit)
  assert.equal(jogo.captura, sha('revisao/jogador.png'))
  assert.equal(jogo.comparacoesRGBA, 532)
  for (const { id, camadas } of m.visuais) {
    const ficha = jogo.porVisual[id]
    assert.deepEqual(ficha.chaves, camadas, 'Peças do jogador ' + id)
    for (const lado of ['E', 'D']) {
      const trajeto = ficha.trajetos[lado]
      assert(trajeto.salto && trajeto.pouso)
      const inicio = lado === 'E' ? 'D' : 'E'
      for (const [nome, anim] of Object.entries(m.animacoes)) {
        const chave = nome + '-' + (nome === 'idle' ? inicio : lado)
        assert.deepEqual(trajeto.vistos[chave], anim.indices, id + ' ' + chave)
      }
    }
  }

  let mudou = false
  for (const q of d.quadros) {
    const pose = leitura.poses[q.pose], figurino = leitura.figurinos[q.visual]
    assert(pose && figurino, 'Falta a leitura de ' + q.visual + '/' + q.pose)
    const visual = { pose, figurino, sentidos: ['direita', 'esquerda'] }
    if (registrar) {
      if (JSON.stringify(q.revisao.visual) !== JSON.stringify(visual)) mudou = true
      q.revisao.visual = visual
    }
    else assert.deepEqual(q.revisao.visual, visual, q.visual + '/' + q.pose)
  }
  const resultado = {
    estado: 'Etapa B validada', manifesto,
    leitura: { arquivo, sha256: sha(arquivo), metodo: leitura.metodo },
    arte: { combinacoes: 133, pecas: 95, folhas: 12, reservadasTransparentes: 60 },
    previa: { arquivo: m.caminhos.previa, ensaio: m.caminhos.navegadores, motores: Object.keys(navegador.motores),
      comparacoesPorMotor: 532, trocasPorMotor: 48, downloadsPorMotor: 4, ciclos: ['idle', 'run', 'celebrate'] },
    jogador: { ensaio: m.caminhos.jogador, escopo: jogo.escopo, comparacoesRGBA: jogo.comparacoesRGBA,
      trajetos: 14, estadosPorSentido: 8 },
    pendencias: [],
  }
  if (registrar) {
    if (mudou || JSON.stringify(d.conferenciaFinal) !== JSON.stringify(resultado) || !d.proximaAcao.startsWith('Nenhuma')) {
      d.conferenciaFinal = resultado
      salvar(d)
    }
  } else {
    assert.deepEqual(d.conferenciaFinal, resultado, 'A conferência registrada mudou')
    assert.match(d.proximaAcao, /^Nenhuma pendência da etapa B/)
  }
  console.log('Revisão visual, três navegadores e 14 trajetos do jogador correspondem ao manifesto.')
}
