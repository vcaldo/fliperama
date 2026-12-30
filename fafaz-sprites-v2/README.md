# Fafaz · Etapa B · V2

[**Abrir o visualizador**](preview/index.html) · [Animações em GIF](preview/animacoes.gif) · [Originais e figurinos](preview/referencias.png) · [Prova de leitura](preview/prova-inicial.png) · [Manifesto](manifesto.json) · [Progresso](progresso.json)

![Fafaz em sete figurinos, do baile à igreja](preview/animacoes.gif)

## Conferir a arte

Abra **`preview/index.html`** diretamente no navegador. A prévia usa as 12 folhas locais e funciona sem servidor ou conexão. No ZIP, extraia o diretório inteiro antes de abrir o HTML. As folhas, os quadros, os painéis e o GIF funcionam fora do repositório. **Referência** abre a [comparação dos oito originais com os sprites](preview/referencias.html). No projeto, clique em uma ilustração para abrir o HD em `fafaz-assets/`. Fora do projeto, o visualizador exibe a [prancha em PNG](preview/referencias.png).

1. Comece por **Corrida** e **03 → 06**. As quatro silhuetas compartilham o mesmo índice. Selecione **Colisão** para ver o eixo, a âncora e a área aproximada de 40 × 92.
2. Escolha um figurino e use **Comparar** para ver a folha pronta ao lado do corpo com as camadas. **Folha** e **Camadas** isolam cada montagem. O visual 06 usa a mesma folha sozinha nas duas vistas.
3. Troque o fundo e a direção. Em **1×**, cada célula ocupa 64 × 96 pixels. A ampliação chega a 4× conforme a largura disponível. O cenário existe só na prévia.
4. Clique em um índice para pausar. As setas do teclado avançam e voltam dentro do ciclo. Nas poses fixas, passam à célula vizinha. **Espaço** controla a reprodução quando o foco está fora dos controles, **F** espelha e **C** alterna a colisão.
5. Em **Inspecionar a folha**, selecione qualquer uma das 19 poses. Use os links para baixar o PNG nativo e o quadro 4×. O botão do topo baixa a folha completa. Cada miniatura da pilha baixa a folha de uma camada.

Para ler todos os gestos de uma vez, veja os painéis em escala de jogo [à direita, em fundo claro](preview/direita.png) e [à esquerda, com as camadas espelhadas](preview/esquerda.png). As colunas seguem a ordem de reprodução de cada gesto e exibem o índice da folha.

## Arquivos para o jogo

As **133 combinações de visual e pose** incluem sete retornos de repouso deliberadamente iguais ao quadro inicial. Cada figurino tem 18 imagens distintas em 19 células ativas. Há [133 matrizes de 16 × 24](nativos/), [133 quadros de 64 × 96](frames/), [95 peças por pose](pecas/), [sete folhas completas](sheets/visuais/) e [cinco folhas de roupa](sheets/camadas/).

| Visual | Folha completa | Nova peça na montagem cumulativa |
| --- | --- | --- |
| 00 · Baile | [00.png](sheets/visuais/00.png) | Corpo com Juliet, camisa de várzea, bermuda e tênis de molas |
| 01 · Coturnos | [01.png](sheets/visuais/01.png) | [`skirt`](sheets/camadas/skirt.png) troca os tênis e as meias pelos coturnos |
| 02 · Jeans e corrente | [02.png](sheets/visuais/02.png) | [`bodice`](sheets/camadas/bodice.png) acrescenta o jeans grafite e a corrente |
| 03 · Morcego | [03.png](sheets/visuais/03.png) | [`necklace`](sheets/camadas/necklace.png) veste a camiseta preta com asas prateadas |
| 04 · Bandana e munhequeiras | [04.png](sheets/visuais/04.png) | [`crown`](sheets/camadas/crown.png) coloca a bandana vinho e as duas munhequeiras juntas |
| 05 · Metaleiro | [05.png](sheets/visuais/05.png) | [`cape`](sheets/camadas/cape.png) acrescenta o colete aberto com asa azul-piscina |
| 06 · Irmão Fafaz | [06.png](sheets/visuais/06.png) | Corpo próprio de terno com a Bíblia, sem qualquer camada anterior |

Cada folha PNG RGBA8 tem **512 × 288**, com 8 colunas e 3 linhas contíguas. Para o índice `i` a partir de zero, recorte 64 × 96 em `x = (i % 8) * 64` e `y = Math.floor(i / 8) * 96`. O alfa é 0 ou 255. Cada pixel nativo ocupa exatamente 4 × 4 pixels de jogo.

| Animação | Índices na ordem de reprodução | Ritmo |
| --- | --- | --- |
| `idle` | 0, 1, 2, 3 | 4 fps em ciclo. 3 repete 0 |
| `run` | 4, 5, 6, 7, 8, 9 | 14 fps em ciclo |
| `jump` | 10 | Fixo |
| `fall` | 11 | Fixo |
| `hurt` | 12 | Fixo |
| `celebrate` | 13, 14, 17, 18 | 5 fps em ciclo |
| `skid` | 15 | Fixo |
| `land` | 16 | Fixo |
| Reserva | 19 a 23 | RGBA zero em todas as folhas |

### Integração futura

O [manifesto](manifesto.json) descreve as posições, a pilha por visual, os caminhos e os SHA-256 das folhas. Os números dos figurinos são independentes das fases. Para o Fafaz, retirar `gloves` da progressão, entregar as duas munhequeiras com `crown` e liberar `cape` logo em seguida. Na igreja, trocar o corpo para 06 e desligar todas as peças. Essas mudanças estão documentadas para a integração futura. O jogo e a progressão continuam intactos.

- Cadastrar os novos corpos na lista de sprites animados. O ensaio usa nomes de corpo como `fafaz_00` e `fafaz_06` em memória.
- Usar uma folha completa ou a base 00 com a pilha cumulativa indicada. Cada peça contém somente os pixels que mudam depois das oclusões, inclusive quando o braço passa sobre o peito.
- Manter o centro em **(32, 48)**, escala 1 e ponto local dos filhos em **(0, 0)**. Animar só o corpo. Copiar `frame` e `flipX` para todos os filhos a cada atualização.
- Manter a linha de apoio na borda inferior da célula, em `y = 96`. O jogador cuida do deslocamento e da compressão de pouso. Mãos e calçados podem ultrapassar a guia de colisão.

## Gerar e validar localmente

Use a raiz `C:\Users\vini\lab\fliperama` com `fafaz-assets/`, `fafaz-sprites/` e `fafaz-sprites-v2/` lado a lado. As duas primeiras pastas são lidas para conferir as assinaturas das fontes. A produção usa Node.js 20.10 ou superior e a biblioteca de PNG incluída no Playwright do projeto. Se faltarem dependências, execute `npm ci` na raiz com o arquivo de lock atual.

```powershell
node fafaz-sprites-v2/src/gerar.mjs
node fafaz-sprites-v2/src/validar.mjs
```

O gerador confere os arquivos existentes e grava apenas o que falta ou mudou. Monta as folhas relendo os PNGs individuais, produz `manifesto.json` e sincroniza `preview/dados.js` e `preview/downloads.js`. O segundo guarda os bytes exatos dos 278 PNGs disponíveis para baixar em `file://`. A validação verifica dimensões, RGBA, contornos, cores, apoio, gestos, peças, todas as células, reflexo, assinaturas e as 60 reservas transparentes. Com a revisão final presente, verifica também a correspondência entre relatórios, prévia e arte.

### Editar ou retomar

- Edite a [paleta](src/paleta.mjs), os [moldes](src/matrizes.mjs), as [poses](src/poses.mjs) e a [ordem de desenho](src/desenho.mjs). Um caractere corresponde a um pixel nativo. O ponto deixa a camada de baixo aparecer. Os pontos de cabeça, ombros, pulsos, quadril e pés pertencem à pose compartilhada.
- O [catálogo](src/catalogo.mjs) define os lotes, nomes e ritmos. Para repetir os lotes iniciais, passe `--prova`, `--base` ou `--encaixe` ao gerador. Eles conferem, respectivamente, as cinco poses piloto, o ciclo completo de 00 e o encaixe em repouso, corrida e comemoração. O comando sem lote monta as 12 folhas.
- Após uma interrupção, repita o comando de geração. [`progresso.json`](progresso.json) é gravado atomicamente a cada quadro validado. Um registro truncado fica preservado e a reconstrução usa o inventário e os PNGs existentes.
- Se alterar as matrizes de propósito, passe `--revisar` ao gerador. Ele arquiva as versões anteriores em `versoes/` antes da troca. Um PNG válido editado à mão e divergente do registro bloqueia a substituição até a correção entrar na matriz. Os ensaios de recuperação usam cópias descartáveis.

### Prévia e ensaios

Na raiz, `npm test` roda a suíte do Fliperama. Para os ensaios visuais, instale os navegadores com `npx playwright install chromium firefox webkit` se necessário. Os comandos abaixo partem de `fafaz-sprites-v2/`.

```powershell
node --test testes/producao.test.mjs
node testes/preview.mjs
node testes/pixel-princess.mjs
```

- **Produção** cobre geração limpa, repetição, retomada, proteção de edição manual, reservas, transparência, articulações e integridade do pacote.
- **Visualizador** abre a prévia em arquivo local e usa uma origem virtual para ler os pixels dos canvases. Cada um dos [três navegadores](revisao/navegadores.json) compara 532 renderizações, 48 trocas de corrida, oito tamanhos de tela, cinco fundos e quatro escalas. Também baixa quatro PNGs em arquivo local e confere cada byte. A medição de ciclos em tempo real roda no Chromium. Veja [desktop](revisao/visualizador.png), [trocas](revisao/trocas.png) e [celular](revisao/celular.png).
- **Jogador** requer rede para buscar em memória oito módulos públicos de JavaScript da [revisão examinada do Pixel Princess](https://github.com/VTvito/pixel-princess-platformer/tree/ba20bc410b446c970df3c8fc10ad9fc31a425e28). O ensaio confere cada SHA-256 antes de executar o código. A [cena isolada](revisao/jogador.png) usa o carregador, o jogador, o motor, os controles e a física originais com catálogo temporário exclusivo do Fafaz e áudio desativado. Compara 532 recortes e percorre os oito estados nos dois sentidos para cada figurino. O [relatório](revisao/jogador.json) detalha os índices vistos, o impulso e a compressão. Não havia fork local executável. Fases e desbloqueios não fizeram parte deste ensaio.

Para refazer os materiais de revisão, use `node src/prova.mjs`, `node src/paineis.mjs` e `node src/animacao.mjs`. O último requer `ffmpeg` e `ffprobe` no PATH. Confere a duração dos 116 quadros do GIF e a cor de cada pixel opaco dos personagens após decodificação. A [prova inicial em HTML](preview/prova.html) abre as referências originais e pode ser recapturada com `node src/prova.mjs --revisar`, preservando a cópia anterior.

Para renovar os relatórios, use `--registrar` nos dois ensaios de navegador. Uma mudança na arte exige nova inspeção dos painéis, do GIF e da prova. Atualize as observações e as assinaturas em [`revisao/leitura.json`](revisao/leitura.json) somente depois de conferi-los. `node src/validar.mjs --registrar` associa essa leitura ao progresso se todas as verificações corresponderem à mesma edição. `node src/pacote.mjs` monta `fafaz-v2.zip` e confere cada entrada. Rode `node testes/pacote.mjs` para extrair uma cópia temporária e conferir o funcionamento offline nos três navegadores. O ZIP inclui os arquivos correntes da V2. As versões anteriores, a fila HD e as referências originais ficam fora dele.

## Origem e preservação

O [inventário inicial](revisao/inventario.json) registra os 37 arquivos conferidos em `fafaz-assets/` e `fafaz-sprites/`. A V1 tinha duas matrizes de repouso conferidas e cinco por conferir, até `00/run-04`. A última arte escolhida foi `geracoes/00/run-05-02.png`, ainda sem matriz. De `run-06` havia somente o pedido. O registro indicava outras 124 posições pendentes e não havia manifesto ou folhas.

Da execução interrompida foram aproveitados o estudo do movimento, a sequência, três tons de pele e os métodos de leitura de PNG e gravação atômica. As oito ilustrações orientaram a identidade, o recorte do cabelo e o figurino. O [estudo da Bíblia e da gravata](revisao/estudo.md) registra o único uso de `imagegen`. Os sprites finais foram desenhados diretamente em 16 × 24, sem filtros, redução de desenhos HD ou cópia de pixels de outras personagens.

A referência técnica foi o [gerador de personagens](https://github.com/VTvito/pixel-princess-platformer/blob/ba20bc410b446c970df3c8fc10ad9fc31a425e28/tools/gen/characters.mjs), com o [mapa de animações](https://github.com/VTvito/pixel-princess-platformer/blob/ba20bc410b446c970df3c8fc10ad9fc31a425e28/src/animspec.js), o [carregador](https://github.com/VTvito/pixel-princess-platformer/blob/ba20bc410b446c970df3c8fc10ad9fc31a425e28/src/assets.js), o [jogador](https://github.com/VTvito/pixel-princess-platformer/blob/ba20bc410b446c970df3c8fc10ad9fc31a425e28/src/entities/player.js) e a [configuração de recompensas](https://github.com/VTvito/pixel-princess-platformer/blob/ba20bc410b446c970df3c8fc10ad9fc31a425e28/src/config.js).
