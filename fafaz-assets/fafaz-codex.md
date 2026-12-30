# Fafaz | Retomada da etapa B · V2 · Pixel art nativa de 16 × 24

**Retome o trabalho agora.** A etapa A foi concluída e as oito referências foram conferidas. A etapa B foi interrompida durante a produção. Esta versão substitui a direção de arte e a exportação anteriores. Execute a V2 até entregar os sprites e a prévia. Não volte à fila de geração em alta definição.

O objetivo é reconhecer o Fafaz do baile, o metaleiro e o Irmão Fafaz dentro de um jogo com a linguagem visual de [Pixel Princess](https://gameforprincess.vercel.app/). Use nossas ilustrações para decidir **quem é o personagem e o que ele veste**. Use o jogo para decidir **quanto detalhe cabe, como o corpo se move e como cada quadro é carregado**.

## 1. Recuperar o trabalho interrompido

1. Trabalhe na raiz `C:\Users\vini\lab\fliperama` ou, no WSL, `/mnt/c/Users/vini/lab/fliperama`. Confirme a raiz pela presença de `fafaz-assets/`. Use caminhos relativos a partir dali.
2. Inspecione `fafaz-assets/`, a saída anterior em `fafaz-sprites/`, o último `progresso.json`, o manifesto, os scripts e as prévias que existirem. Identifique o último arquivo íntegro, os quadros incompletos e o que pode ser reaproveitado. Se um registro estiver ausente ou truncado, faça o inventário pelos arquivos reais. Não invente uma porcentagem de conclusão.
3. Preserve a arte original e o trabalho anterior intactos. Reaproveite a pesquisa de poses, a sequência, a paleta e as ferramentas úteis. Um quadro em HD já concluído serve de estudo de movimento. A pose correspondente da V2 precisa de um desenho nativo novo e de validação própria.
4. Escreva tudo em **`fafaz-sprites-v2/`**, incluindo ferramentas, matrizes, testes e progresso. Se a V2 já existir, valide os arquivos, respeite correções manuais e retome o primeiro item pendente ou inválido. Use uma versão separada antes de substituir uma arte válida. Nunca apague ou sobrescreva a V1 nem rode tarefas antigas que escrevam sobre ela.
5. Registre em `progresso.json` da V2 a versão do estilo, o inventário inicial, o visual, o índice, a pose, a origem, os arquivos, o resultado da revisão e a próxima ação. Grave de forma atômica após cada quadro validado. Se houver interrupção, continue somente as pendências da V2.

Não altere o código do jogo, as regras de progressão ou os arquivos de outros personagens. Não faça commit, publicação ou chamadas a APIs pagas adicionais. Execute a produção em lotes, sem pedir aprovação a cada imagem.

## 2. Redesenhar o Fafaz na escala certa

Abra as oito referências. Observe principalmente o recorte do cabelo, o tom de pele, a expressão, as lentes, a gola da camisa, a posição dos braços e as cores que voltam nos upgrades. Use os desenhos HD como guia visual. **Desenhe cada pose diretamente numa tela transparente de 16 × 24 pixels.** Um único pixel dessa matriz vira um bloco uniforme de 4 × 4 pixels na imagem de jogo.

- Use uma silhueta compacta, cabeça grande e expressiva, rosto quase frontal com leve orientação à direita, tronco curto, braços simples, pernas bem separadas e pés de leitura imediata. Mantenha o ar confiante do Fafaz. Reserve espaço para as mãos erguidas e os extremos da corrida.
- Trabalhe com contorno externo escuro de um pixel nativo, cores chapadas, poucos tons por material e pequenas áreas de luz e sombra. Mantenha o braço e a perna de trás um tom mais escuros. Separe cabelo, pele, armação e gola. Use o mesmo tom de pele e o mesmo volume de cabeça em todas as roupas.
- Trate os Juliet como duas lentes quentes ligadas por uma ponte escura. Reserve um pixel de brilho quando couber. Sugira a estampa por uma diagonal grafite sobre a camisa clara. Faça o contraste da gola e das solas sobreviver à corrida. Se faltar espaço, descarte primeiro costuras e texturas.
- Nada de reduzir automaticamente a ilustração grande, aplicar filtro de pixelização, interpolar ou deformar o PNG para simular movimento. Evite degradês, letras ilegíveis, suavização, semitransparências, fundo pintado e sombras de chão. Crie desenhos originais do Fafaz. Não trace, recolora ou reutilize pixels dos personagens do jogo.
- Priorize um gerador local reproduzível em JavaScript com paleta, matrizes de pixels e poses próprias do Fafaz. Ajuste pixels manualmente quando preciso. Se disponível, use `$imagegen` para resolver estudos visuais com as nossas referências. A produção final precisa respeitar a matriz exata, mesmo sem o gerador de imagens. Não peça ao modelo uma folha inteira nem 133 imagens independentes.

### Referências de figurino

| Visual | Referência em `fafaz-assets/` | Leitura prioritária em jogo |
| --- | --- | --- |
| 00 | `00-idle-01.png` | Funkeiro de vila paulistana. Cabelo curto com degradê, Juliet vermelho-fogo, camisa branca e cinza de time de várzea, gola preta, bermuda preta, meia e tênis de molas brancos. |
| 00 | `00-idle-02.png` | Referência da inspiração. Mantenha o mesmo rosto, o desenho das lentes e os pés fixos. |
| 01 | `01-idle-01.png` | Mantenha a bermuda e troque tênis e meias por coturnos pretos com um toque azul-piscina nos cadarços. |
| 02 | `02-idle-01.png` | Jeans grafite com corrente prateada no quadril. Camisa clara e coturnos continuam visíveis. |
| 03 | `03-idle-01.png` | Camiseta preta com morcego prateado reduzido a um símbolo de asas abertas. |
| 04 | `04-idle-01.png` | Bandana vinho e duas munhequeiras pretas com tachas entram juntas. Preserve a faixa vermelha das lentes. |
| 05 | `05-idle-01.png` | Colete de jeans preto aberto, borda cinza e asa azul-piscina. Deixe o morcego aparecer. Ignore as manchas nos cantos da referência. |
| 06 | `06-idle-01.png` | Irmão Fafaz. Terno azul-marinho um número maior, camisa branca, gravata azul-piscina, sapato preto, cabelo de lado e olhos visíveis. Bíblia preta com corte dourado e marcador vinho. Retire os Juliet e todos os acessórios anteriores. |

<details>
<summary>SHA-256 das oito referências conhecidas</summary>

```text
ae5358f982d59c452ae84cf7f0ef79b804d7bd83663dfc8843d0a2278794422a  00-idle-01.png
60d9c7a8c838649f26d2d5905ba311fa1a8545acca3ede6f2b77db9e303c8147  00-idle-02.png
122ef67599a74a741c9d0ddcb013031f7feff04256f9f31006238fab2b5a789e  01-idle-01.png
d8396d13599e3551ed8950d4c20ff4d73748fbfd554f91bb853116d47e1166bd  02-idle-01.png
3f31558c940bdb3fcc3cd5f1b587d3ecfdda9a4288fc5db1831f1f16ce845684  03-idle-01.png
7987023771502ed6a8aff4e67e4a630d6154617ce2d84ac80e9a2710ba04c6d7  04-idle-01.png
602dd8f55351c81d826d031b518b6fe1dd9ad6cbedf71b7bd89b51a0f02c2f5a  05-idle-01.png
1075e943fe11f6819d3d8f1aa7f972e24427339571103cf4b17b6ffc57ed59be  06-idle-01.png
```

</details>

## 3. Testar a leitura antes de multiplicar os quadros

Comece com `00-idle-01`, `00-run-01` e `00-jump`. Acrescente o repouso do metaleiro e do Irmão Fafaz. Faça uma prévia com as cinco poses em 64 × 96 dentro de um quadro de 1280 × 720, sobre fundos claros e escuros. Mostre também a ampliação inteira sem suavização e as referências do Fafaz para comparação.

Confira se ainda se distinguem as lentes, a camisa, o colete com bandana e o terno com Bíblia. A silhueta precisa deixar claro se ele está parado, correndo ou pulando. Corrija a matriz, salve a prévia inicial e avance automaticamente. Feche os ciclos da base antes de propagar a geometria para as roupas.

## 4. Montar as animações na ordem do jogo

Confira o [gerador de personagens](https://github.com/VTvito/pixel-princess-platformer/blob/main/tools/gen/characters.mjs), o [mapa de animações](https://github.com/VTvito/pixel-princess-platformer/blob/main/src/animspec.js), o [carregador](https://github.com/VTvito/pixel-princess-platformer/blob/main/src/assets.js) e o [jogador](https://github.com/VTvito/pixel-princess-platformer/blob/main/src/entities/player.js) na cópia local do projeto, se disponível. Use as dimensões e índices abaixo quando estiver trabalhando apenas com os assets. Se o fork local tiver um formato diferente, documente a divergência e gere uma exportação local separada, sem alterar a fonte de arte.

Cada folha PNG RGBA tem **512 × 288 px**, com **8 colunas e 3 linhas** de células de **64 × 96 px**. Numere a partir de zero, da esquerda para a direita e de cima para baixo. A origem de cada célula é `x = (i % 8) * 64` e `y = floor(i / 8) * 96`. Monte a folha por código a partir dos PNGs individuais, sem linhas, títulos, margens ou espaço entre células.

| Índices na folha | Nomes dos quadros em ordem | Reprodução | Gesto |
| --- | --- | --- | --- |
| 0, 1, 2, 3 | `idle-01`, `idle-02`, `idle-03`, `idle-04` | 4 fps em ciclo | Repouso, respiração sutil, brilho curto na lente ou piscada sem óculos, retorno exato ao quadro 0. Pés imóveis. |
| 4, 5, 6, 7, 8, 9 | `run-01` a `run-06` | 14 fps em ciclo | Contato, apoio, passagem e os mesmos três tempos na outra perna. Braços em oposição, oscilação discreta do tronco e transição limpa de 9 para 4. |
| 10 | `jump` | Fixo | Joelhos recolhidos e braços ajudando no impulso. |
| 11 | `fall` | Fixo | Pernas se estendem e braços abrem para equilibrar. |
| 12 | `hurt` | Fixo | Recuo curto, ombros altos e boca aberta. |
| 13, 14, 17, 18 | `celebrate-01` a `celebrate-04` | 5 fps em ciclo | Ergue os braços, inicia o pulinho, chega ao ápice e volta sorrindo. |
| 15 | `skid` | Fixo | Pé adiante e tronco para trás durante a freada. |
| 16 | `land` | Fixo | Joelhos dobrados e quadril baixo absorvendo o impacto. |
| 19, 20, 21, 22, 23 | Reservados | Sem animação | Todos os pixels transparentes em todas as folhas. |

Preserve a âncora central em (32, 48) no quadro ampliado, a escala 1 e a linha de apoio nas poses no chão. Use a área de colisão central de aproximadamente 40 × 92 px como guia na prévia. Não corte mãos ou sapatos para caber nela. Não centralize cada silhueta por sua caixa visível. O jogo já movimenta o personagem no mundo e aplica compressão na aterrissagem. Use `flipX` para a esquerda.

## 5. Compartilhar poses e alinhar as roupas

Defina uma única descrição por pose com os pontos de cabeça, ombros, pulsos, quadril e pés. O corpo e as peças usam os mesmos pontos. Desenhe o braço dianteiro sobre o peito quando cruzar a camiseta. Faça as roupas acompanharem o gesto, sem oscilar sozinhas. Para o visual 06, mantenha a Bíblia junto ao peito com o braço mais próximo. Só a mão livre se ergue na comemoração. A gravata acompanha a corrida e a queda.

Exporte **sete folhas completas** de `00.png` até `06.png` e **cinco folhas de roupa** transparentes para o sistema de camadas. Teste o encaixe em repouso, corrida e comemoração antes de completar os outros quadros.

| Visual composto | Peça nova | Chave de integração |
| --- | --- | --- |
| 01 | Coturnos | `skirt` |
| 02 | Jeans e corrente | `bodice` |
| 03 | Camiseta | `necklace` |
| 04 | Bandana e ambas as munhequeiras | `crown` |
| 05 | Colete | `cape` |

Cada camada usa a mesma célula, âncora, índice e espelhamento do corpo. Uma área transparente deixa a peça de baixo aparecer. Planeje o contorno do tênis para o coturno cobri-lo e o da bermuda para caber sob o jeans. Confira também a gola e os pulsos. Se sobrar um pixel antigo, ajuste a geometria das peças e teste novamente. Compare a composição com a folha completa correspondente.

A [configuração original](https://github.com/VTvito/pixel-princess-platformer/blob/main/src/config.js) tem seis recompensas de roupa. O Fafaz usa cinco. Documente no manifesto que `gloves` sai da progressão, a chave `crown` já inclui as munhequeiras e o colete vem logo depois. Não crie uma etapa só de bandana. Na fase final da igreja, use exclusivamente a folha 06 com todas as camadas anteriores desligadas. Os números dos visuais são independentes da numeração das fases. Registre qualquer ajuste futuro do carregador em vez de alterar o jogo agora.

## 6. Entregar e testar

Mantenha os caminhos abaixo em `fafaz-sprites-v2/`. Forneça um comando local reproduzível para gerar as folhas e outro para validar a saída.

- `src/` e `nativos/<visual>/<pose>.png` guardam as fontes editáveis, paleta, poses e desenhos de 16 × 24.
- `frames/<visual>/<pose>.png` contém os PNGs individuais de 64 × 96 ampliados exatamente 4× por vizinho mais próximo.
- `sheets/visuais/` e `sheets/camadas/` contêm as folhas completas e as cinco camadas, todas com o mesmo formato.
- `preview/index.html` permite alternar figurino, sentido, fundo, escala, animação, pausa, avanço quadro a quadro e exibição da colisão. Compare versão composta e camadas. Mostre as trocas 03 → 04 → 05 → 06, inclusive em corrida, com pés e eixo alinhados.
- `manifesto.json`, `progresso.json` e `README.md` registram a ordem, velocidades, caminhos, origem, decisões de integração e instruções de retomada.

Valide por código dimensões, canal alfa, blocos 4 × 4 uniformes, igualdade dos quadros 0 e 3, ausência de arte nas células 19–23 e a correspondência entre cada célula e seu PNG individual. Confira as **133 combinações** de 7 visuais com 19 posições, incluindo repetições. Reproduza os ciclos na prévia e revise visualmente as transições, a leitura do rosto, a posição dos pés, a Bíblia e a sincronização das roupas nos dois sentidos.

Se houver uma cópia local executável do jogo, teste temporariamente as folhas em uma prévia isolada, sem alterar os arquivos do projeto. Informe separadamente o que foi testado no jogo e o que foi verificado no visualizador. Corrija falhas e rode os testes novamente. Termine mostrando a prévia, os arquivos entregues, o que foi reaproveitado da execução interrompida e eventuais pendências reais.

