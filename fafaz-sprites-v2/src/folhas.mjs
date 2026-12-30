import { colar, existe, gravar, imagem, json, ler, sha } from './arquivos.mjs'
import { celula, ciclos, estilo, folha, formato, nomes, pecas, pilha, poses, visuais } from './catalogo.mjs'
import { quadro, salvar } from './progresso.mjs'
import { validarPNG } from './conferencia.mjs'

const rotulos = ['Coturnos', 'Jeans com corrente', 'Camiseta de morcego', 'Bandana e duas munhequeiras', 'Colete aberto']
const projeto = 'https://github.com/VTvito/pixel-princess-platformer'
const commit = 'ba20bc410b446c970df3c8fc10ad9fc31a425e28'
const fontes = ['tools/gen/characters.mjs', 'src/animspec.js', 'src/assets.js', 'src/entities/player.js', 'src/config.js']

export function catalogo() {
  const vis = visuais.map((id, i) => ({
    id, nome: nomes[i], arquivo: folha(id), base: id === '06' ? '06' : '00', camadas: pilha(id),
    referencia: '../fafaz-assets/' + id + '-idle-01.png',
  }))
  const camadas = pecas.map((chave, i) => ({
    chave, nome: rotulos[i], visual: visuais[i + 1], arquivo: folha(chave),
  }))
  return {
    estilo, formato, animacoes: ciclos, visuais: vis, camadas,
    quadros: poses.map((pose, indice) => ({ indice, pose, ...celula(indice) })),
  }
}

function salvarTexto(nome, texto) {
  if (!existe(nome) || !ler(nome).equals(Buffer.from(texto))) gravar(nome, texto)
}

export function montar(d, emitir) {
  // Ler de volta os arquivos individuais. Cada célula é uma cópia RGBA sem recomposição.
  const folhas = {}
  for (const chave of [...visuais, ...pecas]) {
    const img = imagem(512, 288)
    const peca = pecas.indexOf(chave)
    const visual = peca < 0 ? chave : visuais[peca + 1]
    for (const i of poses.keys()) {
      const q = quadro(d, visual, i)
      const png = validarPNG(peca < 0 ? q.arquivos.quadro : q.arquivos.peca, 64, 96)
      const { x, y } = celula(i)
      colar(img, png, x, y)
    }
    const nome = folha(chave)
    emitir(nome, img, d.folhas?.[nome])
    folhas[nome] = sha(nome)
  }
  const dados = catalogo()
  const manifesto = {
    ...dados,
    origem: {
      identidade: d.inventario.referencias, desenho: 'Matrizes autorais em src/. Um caractere equivale a um pixel nativo.',
      estudo: 'revisao/estudo.md', inventario: 'revisao/inventario.json',
      pixelPrincess: {
        projeto, commit, resolucao: [1280, 720],
        fontes: fontes.map(nome => projeto + '/blob/' + commit + '/' + nome),
        compatibilidade: 'Mesmo recorte, índices e ritmos. Sem fork local divergente.',
      },
    },
    integracao: {
      ordem: pecas, excluirDaProgressao: ['gloves'], aposCrown: 'cape',
      crown: 'Bandana e ambas as munhequeiras no mesmo desbloqueio.',
      igreja: { base: '06', camadas: [], arquivo: folha('06') },
      numeracao: 'Os visuais são independentes da numeração das fases.',
      carregador: [
        'Cadastrar as chaves de corpo do Fafaz entre os atlas animados. Manter as outras personagens intactas.',
        'Usar a folha completa ou 00 com a pilha indicada. Ancorar cada filho no centro em (0, 0).',
        'Sincronizar frame e flipX dos filhos com o corpo em cada atualização. Somente o corpo anima.',
        'Omitir gloves na progressão do Fafaz. Liberar cape imediatamente após crown.',
        'Na igreja trocar o corpo para 06 e desligar todas as camadas. Conservar a compressão de pouso do jogador.',
      ],
    },
    caminhos: {
      matriz: 'nativos/<visual>/<pose>.png', quadro: 'frames/<visual>/<pose>.png',
      peca: 'pecas/<chave>/<pose>.png', previa: 'preview/index.html', prova: 'preview/prova-inicial.png',
      animacao: 'preview/animacoes.gif', direita: 'preview/direita.png', esquerda: 'preview/esquerda.png',
      gerador: 'src/gerar.mjs', validador: 'src/validar.mjs', progresso: 'progresso.json',
      instrucoes: 'README.md', navegadores: 'revisao/navegadores.json', jogador: 'revisao/jogador.json',
    },
    folhasSHA256: folhas,
  }
  salvarTexto('manifesto.json', json(manifesto))
  // Script clássico para o visualizador funcionar inclusive aberto por file://.
  salvarTexto('preview/dados.js', '// Gerado de src/catalogo.mjs.\nwindow.FAFAZ = ' + json(dados))
  // Em file:// alguns motores tratam cada PNG como outra origem e ignoram
  // "download". Guardar os bytes para o botão sem recodificar via canvas.
  const pngs = [...Object.keys(folhas), ...d.quadros.flatMap(q => [q.arquivos.nativo, q.arquivos.quadro])]
  const downloads = Object.fromEntries(pngs.map(n => [n, ler(n).toString('base64')]))
  salvarTexto('preview/downloads.js', '// Gerado dos PNGs locais.\nwindow.FAFAZ_PNG = ' + json(downloads))
  if (json(d.folhas) !== json(folhas) || (d.conferenciaFinal && sha('manifesto.json') !== d.conferenciaFinal.manifesto)) {
    d.folhas = folhas
    delete d.conferenciaFinal
    salvar(d)
  }
  console.log('12 folhas montadas dos PNGs individuais, manifesto e catálogo da prévia conferidos.')
}
