# Retomar o Fafaz

A etapa B da arte V2 está concluída. Continue o jogo na branch **`feat/fafaz`** e mantenha o PR aberto até a partida estar pronta. O repositório já contém as fontes da arte, a exportação e os ensaios. A implementação do jogo, as fases e a progressão continuam pendentes.

[Guia dos sprites](README.md) · [Manifesto](manifesto.json) · [Progresso](progresso.json) · [GIF dos sete figurinos](preview/animacoes.gif) · [ZIP da edição atual](fafaz-v2.zip)

## Abrir no Windows

Em um clone do Fliperama, execute na raiz com Node.js 20.10 ou superior. A prévia usa apenas os arquivos locais e os módulos nativos do Node.

```powershell
git fetch origin
git switch feat/fafaz
node fafaz-sprites-v2/revisao/local/servidor.mjs
```

O processo escuta em `127.0.0.1:4176`. Mantenha esse terminal aberto e use **Ctrl+C** para encerrar. Se o servidor já estiver rodando, abra os links diretamente.

| Página | O que conferir |
| --- | --- |
| [Visualizador](http://127.0.0.1:4176/fafaz-sprites-v2/preview/index.html) | Inspecione cada quadro, compare a folha com as camadas e abra **03 → 06** durante a corrida. A guia **Colisão** tem 40 × 92 no tamanho de jogo. |
| [Percurso](http://127.0.0.1:4176/percurso/) | Veja a ida, a volta e as seis trocas de figurino. Selecione uma roupa para fixá-la. Ative **Trocas automáticas** para voltar à sequência. Arraste a barra para pausar em qualquer ponto. |

Em **1×**, o quadro mede 64 × 96 pixels. A ampliação chega a **4×**. No percurso, as setas mudam o sentido, **C** alterna a colisão e **Espaço** controla a reprodução fora dos controles. Se o sistema pedir movimento reduzido, use **Reproduzir** para iniciar.

![Fafaz no percurso com as opções de movimento e os sete figurinos](revisao/local/percurso.png)

O percurso aplica deslocamento aos sprites da V2. Repouso, corrida e comemoração têm ciclos a 4, 14 e 5 fps. Salto, queda, pouso, freada e dano têm uma pose cada. **Andar** simula passos com o ciclo de corrida a 7 fps. O salto e as trocas automáticas ilustram os encaixes. As regras de física e de desbloqueio do jogo ainda precisam ser implementadas.

O [ZIP](fafaz-v2.zip) é a entrega portátil dos sprites. Extraia a pasta inteira e abra `preview/index.html` para usar o visualizador offline. O servidor, o percurso, as fontes HD e o histórico ficam no repositório.

## Partir da arte validada

- Consulte a [especificação V2](../fafaz-assets/fafaz-codex.md) e as [oito referências](../fafaz-assets/). A [fila HD interrompida](../fafaz-sprites/) e as [versões de trabalho](versoes/) servem como histórico. Preserve-as e use as [fontes V2](src/) para mudanças na arte.
- Para o primeiro controle jogável, use as [folhas de personagens](sheets/visuais/) ou o corpo `00` com as [cinco camadas](sheets/camadas/). Cada folha mede 512 × 288. Os 19 índices ativos, a âncora central (32, 48) e as reservas constam no [manifesto](manifesto.json). Sincronize o quadro e o espelhamento de todas as peças.
- A ordem das recompensas é `skirt` → `bodice` → `necklace` → `crown` → `cape`. A bandana e as duas munhequeiras entram juntas em `crown`. Remova `gloves` da progressão do Fafaz. Na igreja, use a folha `06` sozinha. Os números das roupas independem das fases.
- Antes de criar o jogo, siga o [roteiro de novo jogo](../docs/prompt-novo-jogo.md), o [guia de integração](../docs/jogos.md) e as [instruções do projeto](../AGENTS.md). O ensaio com o jogador do Pixel Princess foi isolado. O código do jogo original, os serviços e a produção ficaram intactos.

## Repetir a validação

Na raiz, instale as dependências com `npm ci` e, se necessário, os motores com `npx playwright install chromium firefox webkit`. Com o servidor ativo, use outro terminal.

```powershell
node fafaz-sprites-v2/src/validar.mjs
node --test fafaz-sprites-v2/testes/producao.test.mjs
node fafaz-sprites-v2/testes/preview.mjs
node fafaz-sprites-v2/testes/pacote.mjs
node fafaz-sprites-v2/revisao/local/http.mjs --windows
node fafaz-sprites-v2/revisao/local/percurso.test.mjs --windows
```

Os dois últimos comandos conferem a página servida e o deslocamento real. Use `--windows` para incluir Edge e Chrome instalados ou retire a opção para usar apenas Chromium, Firefox e WebKit do Playwright. Acrescente `--registrar` somente para renovar as capturas e o [relatório HTTP](revisao/local/http.json).

O comando `node fafaz-sprites-v2/testes/pixel-princess.mjs` precisa de rede para conferir e executar em memória os módulos da revisão fixada. O [relatório do jogador](revisao/jogador.json) descreve os 14 percursos isolados. O [guia de produção](README.md) explica a regeneração do GIF, das folhas e do ZIP.

Para conferir o Fliperama, rode `npm test`, `python3 -B -m unittest discover -s tests -p '*.py'`, `npm run test:browser` e, com Docker disponível, `node tests/compose/run.js`. O [ensaio local](../docs/publicacao.md#ensaio-local-isolado) usa a Bot API simulada. Acompanhe os jobs `tests` e `compose` no último commit do PR.
