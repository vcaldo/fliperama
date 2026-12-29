# Tabelinha no Telegram com Bobeto e Rotário

Registro histórico da integração inicial. O domínio atual é `tabelinha.fliperama.fun`. Veja o [guia do jogo](README.md).

Crie **Tabelinha no Telegram com Bobeto e Rotário** usando o framework do **Fliperama**. O jogo será uma interpretação original da modalidade *Flying Disc* de *California Games* para o Master System.

Bobeto e Rotário trocam mensagens do Telegram arremessando o **aviãozinho de papel do Telegram** no lugar de um disco comum. Os dois podem lançar e receber. Cada lançamento começa uma mensagem e cada recepção bem-sucedida completa a conversa.

## Domínio e integração com o Telegram

O jogo **Tabelinha no Telegram com Bobeto e Rotário** já foi criado no Telegram. Use o cadastro existente no bot [@fliperamagamesbot](https://t.me/fliperamagamesbot).

- **Domínio do jogo** — `tabelinha.dibre.fun`
- **URL pública** — https://tabelinha.dibre.fun/
- **Nome curto no Telegram** (`gameShortName`) — `tabelinha`
- **Comando do bot** — `/tabelinha`
- **Link do jogo no Telegram** — https://t.me/fliperamagamesbot?game=tabelinha

Ao receber `/tabelinha`, o bot deve enviar o cartão do jogo. O botão **Jogar** deve abrir o jogo no domínio `tabelinha.dibre.fun`, preservando a identificação do jogador pelo Telegram.

## Tela inicial

Mostre o título completo do jogo, o nome de exibição do jogador no Telegram, a escolha entre Bobeto e Rotário e os botões **Como jogar** e **Ranking**. Use a identidade do Telegram validada pelo Fliperama, sem pedir que o jogador digite um apelido. O nome do jogador permanece o mesmo ao trocar de personagem.

### Fundo com pontes

A cada carregamento da tela inicial, sorteie um fundo em pixel art com uma ponte diferente. Guarde a última ponte exibida no dispositivo e exclua-a do próximo sorteio quando houver mais de uma opção. Mantenha o fundo escolhido ao trocar de personagem, abrir e fechar os menus, girar o celular ou redimensionar a janela.

Enquadre a ponte para que ela continue visível sem prejudicar a leitura do título e dos botões no desktop e no celular, em retrato e paisagem. O sorteio vale apenas para a tela inicial. A partida mantém o cenário em paralaxe.

### Como jogar

O botão **Como jogar** abre um guia curto com os comandos de teclado, mouse ou toque conforme o dispositivo. Apresente a jogada em quatro passos.

1. Escolha quem lança. Depois do arremesso, você controla o outro personagem.
2. Confirme a velocidade e o ângulo quando o marcador de cada barra passar pelo centro do alvo verde.
3. Acompanhe o aviãozinho pelo minimapa. Corra, erga o braço ou mergulhe para pegar o aviãozinho e completar a mensagem.
4. Some o máximo de pontos em três tentativas. Consulte a tabela de pontos por tipo de recepção no próprio guia.

Inclua um botão **Voltar** que feche o guia sem iniciar a partida, consumir uma tentativa ou alterar a escolha do personagem.

## Partida

O personagem escolhido faz os lançamentos nas **três tentativas** da partida. O outro tenta pegar o aviãozinho. Se o jogador escolher Bobeto, Rotário recebe. Se escolher Rotário, Bobeto recebe. Assim que o aviãozinho sair da mão do lançador, o jogador passa a controlar o receptor para correr, erguer o braço ou mergulhar.

Mostre a tentativa atual e o placar acumulado. Cada lançamento consome uma tentativa, com ou sem recepção. Depois da terceira, mostre o resultado e a posição do jogador no ranking.

## Minimapa no topo

Durante toda a jogada, mantenha no topo da tela um minimapa horizontal inspirado na prova *Flying Disc* de *California Games* para o Master System. Mostre o campo inteiro de uma ponta à outra, mesmo quando a câmera principal exibir apenas parte dele. Reserve espaço para a tentativa atual e o placar sem cobrir o mapa.

Use marcadores distintos para Bobeto, Rotário e o aviãozinho. Destaque quem vai receber. Atualize em tempo real a posição dos personagens e a posição horizontal e a altura do aviãozinho, para que o jogador possa acompanhar o voo e se posicionar mesmo quando o aviãozinho estiver fora da tela principal. Calcule os marcadores pelas coordenadas do campo, independentemente da câmera e da paralaxe.

## Controles na parte inferior

Reserve uma faixa na base da tela para um controle virtual em pixel art. Mantenha o campo e os balões livres acima dela. Adapte os comandos à fase da jogada.

- **Arremesso** — Mostre as barras de velocidade e ângulo e um botão de confirmação para cada parâmetro. Preserve a orientação das barras e o alvo central. Dê retorno visual imediato ao confirmar cada valor.
- **Recepção** — Assim que o aviãozinho sair da mão, troque os comandos de arremesso por um direcional de esquerda e direita à esquerda e botões para erguer o braço e mergulhar à direita. Permita manter uma direção pressionada enquanto se aciona um botão com outro dedo.

## Desktop e celular

- **Desktop** — Centralize o campo entre o minimapa e o controle inferior. Permita jogar com teclado ou mouse. Mostre os atalhos nos botões e permita clicar em cada comando.
- **Celular em retrato** — Empilhe minimapa, área de jogo e controles. Use a largura disponível para o minimapa e deixe os botões ao alcance dos polegares. Ajuste o enquadramento do campo sem esticar os personagens.
- **Celular em paisagem** — Use faixas compactas no topo e na base para preservar a altura do campo. Distribua os controles pelos cantos inferiores, mantendo os botões grandes o suficiente para toque.

Respeite as áreas seguras da tela e o espaço disponível dentro do Telegram. Ao girar o celular ou redimensionar a janela, reorganize a interface sem reiniciar a tentativa nem alterar a trajetória, a escala relativa dos personagens ou as áreas de contato. Teste os três formatos durante o arremesso e a recepção, inclusive com o aviãozinho fora da câmera principal.

## Pontuação e ranking

Classifique a recepção pela ação do receptor no instante em que sua mão toca o aviãozinho. Use a direção do movimento na tela. Aplique apenas uma categoria por tentativa. Se o personagem estiver mergulhando ou com a mão acima da cabeça, a ação específica prevalece sobre a corrida.

| Recepção | Pontos |
| --- | ---: |
| Correndo para a direita | 150 |
| Mergulhando para a direita | 200 |
| Correndo para a esquerda | 250 |
| Mergulhando para a esquerda | 300 |
| Com a mão acima da cabeça | 350 |
| Sem recepção | 0 |

As cinco recepções seguem o [manual de California Games para Master System](https://www.smspower.org/Manuals/CaliforniaGames-SMS-US). Os valores dos mergulhos foram adaptados para que cada tipo de recepção tenha uma pontuação distinta.

Some os pontos das três tentativas. Mantenha no servidor um ranking persistente com o melhor total de cada conta do Telegram, em ordem decrescente. Identifique cada conta pelo ID validado do Telegram, sem exibi-lo. Mostre posição, nome de exibição do Telegram e pontos. Uma partida com pontuação inferior não substitui o recorde.

## Sprites do jogo

Use os sprites fornecidos pelo usuário nos **arquivos ZIP na raiz do jogo** (`games/frisbee/`), incluindo o pacote adicional de arremessos e árvores. Confira o conteúdo dos arquivos e identifique os recursos pelo que contêm, sem depender de nomes de arquivo predefinidos. Use a arte fornecida para montar os personagens, o cenário, o aviãozinho e os balões. Preserve a transparência e os pixels bem definidos.

## Trilha sonora e efeitos sonoros

Use as faixas fornecidas pelo usuário, *Louie Louie* na tela inicial e *Flying Disk* na partida, a 10% do volume. Deixe `02 - Menu.flac` de fora. Associe os efeitos da prova *Flying Disk* da [adaptação de *California Games* para BBC Micro](https://github.com/huppy/California-Games-for-BBC-Micro), baseada no Commodore 64, às ações equivalentes do aviãozinho.

## Cenário em movimento

O cenário se move horizontalmente durante a jogada. Use quatro camadas alinhadas, do fundo para a frente, na ordem céu, montanhas, árvores e campo. Faça as camadas distantes se moverem mais devagar que as próximas para criar profundidade por paralaxe. Mantenha a transparência fora do desenho nas camadas à frente do céu.

## Mecânica do arremesso

O jogador define a velocidade e o ângulo do arremesso separadamente. Cada parâmetro tem sua própria barra de precisão. A barra de velocidade é horizontal e a de ângulo é vertical.

O mecanismo é o mesmo nas duas barras. Em cada uma, o marcador se desloca automaticamente ao longo da barra e o alvo verde fica exatamente no meio. O jogador confirma cada parâmetro no instante em que o marcador passa pelo centro do alvo verde.

## Escala e física dos personagens

Use Bobeto como referência de altura. **Rotário mede exatamente 50% da altura de Bobeto**, dos pés ao topo da cabeça. Mantenha os pés na mesma linha de chão e preserve as proporções de cada personagem. Se o sprite já vier com meia altura, não aplique a redução duas vezes.

- **Lançamento** — O aviãozinho inicia o voo na posição real da mão no quadro de soltura. Calcule essa posição a partir dos pés, da pose, da orientação e da escala do lançador. Com Rotário, a trajetória começa mais perto do chão. A velocidade e o ângulo continuam definidos pelas barras.
- **Recepção** — Use a mesma escala e a mesma pose do desenho para posicionar e dimensionar a área de contato da mão em cada quadro da corrida, do alcance acima da cabeça e do mergulho. Um aviãozinho que passe acima do alcance de Rotário deve seguir em voo, mesmo que Bobeto pudesse pegá-lo.
- **Verificação** — Teste as duas escolhas de lançador com os mesmos ajustes das barras. Confira se o aviãozinho parte da mão de cada um e se cada receptor consegue pegá-lo no limite do próprio alcance. Teste também uma passagem logo acima desse limite. Nesse caso, não deve haver recepção, pontos nem resposta no balão.

## Mensagens nos balões

**As falas são obrigatórias durante a partida.** Para cada tentativa, escolha um dos pares cadastrados e mantenha esse par até o fim da jogada.

1. **No lançamento**, no instante em que o aviãozinho sai da mão, exiba a `mensagem` do par no balão de quem lançou. A primeira fala aparece em todo lançamento, mesmo que o outro personagem não consiga pegar o aviãozinho.
2. **Na recepção**, se o outro personagem pegar o aviãozinho, exiba a `resposta` do mesmo par no balão de quem pegou. Se o aviãozinho não for pego, não mostre o balão de resposta.

Os papéis acompanham a jogada. Quando Bobeto lança, Rotário pode responder. Quando Rotário lança, Bobeto pode responder. Use a variante do balão cuja ponta aponta para quem fala. Insira o conteúdo no balão durante o jogo, sem gravar texto nos sprites.

### Pares de mensagens

Use os quatro pares abaixo como conteúdo inicial do jogo. Mantenha a lista em `games/frisbee/mensagens.json`, separada da lógica do jogo. O usuário acrescentará novos pares depois. Leia a lista completa, sem limitar a seleção aos quatro pares iniciais, para que cada novo par fique disponível sem alterar o código. Preserve as falas exatamente como estão escritas.

```json
[
  { "mensagem": "fzd?", "resposta": "sentado ponte e vc" },
  { "mensagem": "e a foto do almoço?", "resposta": { "tipo": "emoji_comida_aleatorio" } },
  { "mensagem": "ql a boa", "resposta": "ytb" },
  { "mensagem": "botou na chapa?", "resposta": "nada mein, so paguei o uber" }
]
```

Quando `resposta` for texto, exiba esse texto. Quando o tipo for `emoji_comida_aleatorio`, sorteie um único emoji de comida no momento da recepção e mantenha o mesmo emoji enquanto o balão estiver visível. Não exiba o nome do tipo.

## Referências

A versão de *California Games* para o Master System é a referência principal de jogabilidade. Use a [adaptação para BBC Micro](https://github.com/huppy/California-Games-for-BBC-Micro), baseada na versão para Commodore 64, como referência de áudio e referência técnica secundária para as mecânicas.

## Sprites e história

Não use os sprites desse repositório. Os sprites finais dos personagens serão fornecidos pelo usuário nos ZIPs. A história será definida depois. Não invente outras falas, detalhes da história ou regras de jogo.

## Entrega da implementação

Ao concluir a implementação e os testes, abra um pull request da branch `feat/frisbee` para `main`. Descreva o que foi implementado e os testes realizados. Compartilhe o link do pull request com o usuário.

## Referência visual para o Nano Banana

Esta seção descreve a arte de referência. Na implementação do jogo, use os sprites dos ZIPs. Para a geração de referências visuais, use o contexto do jogo, incluindo a mecânica das barras, e gere oito imagens estáticas separadas, cada uma em seu próprio arquivo. Não desenhe as barras, não misture a interface com os personagens e não reúna os elementos em uma cena ou folha de sprites.

Use pixel art original com o espírito dos jogos esportivos de 8 bits e o acabamento de 16 bits. Imagine o clima de *California Games* no Super Nintendo, com pixels bem definidos e sem copiar sprites existentes. Mantenha a paleta e o tamanho aparente dos pixels consistentes entre as oito imagens.

A captura de *Flying Disk* abaixo vem do [repositório da adaptação de *California Games* para BBC Micro](https://github.com/huppy/California-Games-for-BBC-Micro), baseada na versão para Commodore 64. Use-a apenas como referência para tornar as silhuetas dos personagens originais fáceis de reconhecer em pixel art. Não reproduza os sprites nem a cena da captura.

![Captura de Flying Disk em pixel art na adaptação de California Games para BBC Micro baseada na versão para Commodore 64](https://raw.githubusercontent.com/huppy/California-Games-for-BBC-Micro/main/docs/images/flying-disk.png)

### Imagem 1 — Referência de Bobeto e Rotário

Mostre apenas os dois personagens de corpo inteiro, em pé, lado a lado, com os pés na mesma linha e à mesma distância da câmera para facilitar a comparação das alturas. Deixe de fora o cenário, o aviãozinho, os balões e qualquer outro elemento de interface.

- **Bobeto** é inspirado no jogador Bebeto. É branco, de altura média, e usa uma camisa amarela que remete ao uniforme da seleção brasileira de futebol.
- **Rotário** é inspirado no jogador Romário. Tem a pele mais morena que a de Bobeto e é baixinho. Dos pés ao topo da cabeça, Rotário deve medir **exatamente metade da altura de Bobeto**.

### Imagens 2 a 5 — Camadas do cenário para paralaxe

Crie quatro camadas independentes com as mesmas dimensões e o mesmo enquadramento. Alinhe as camadas para que se encaixem quando sobrepostas e possam rolar horizontalmente em velocidades diferentes.

- **Imagem 2 — Céu.** Preencha todo o fundo apenas com o céu.
- **Imagem 3 — Montanhas.** Desenhe apenas as montanhas.
- **Imagem 4 — Árvores.** Desenhe apenas as árvores.
- **Imagem 5 — Campo.** Desenhe apenas o campo em primeiro plano.

Nas camadas de montanhas, árvores e campo, deixe transparente toda a área fora do desenho. Não inclua personagens, balões, aviãozinho ou interface em nenhuma camada.

### Imagem 6 — Aviãozinho de papel do Telegram

Crie um sprite isolado do aviãozinho de papel do Telegram em pixel art, com fundo transparente. Mantenha a silhueta reconhecível e as dobras legíveis mesmo em tamanho pequeno.

### Imagens 7 e 8 — Arte dos balões de fala

Crie dois sprites reutilizáveis de balões de fala em pixel art, separados dos personagens. Na imagem 7, a ponta do balão deve ficar voltada para a esquerda. Na imagem 8, para a direita.

Deixe o exterior de cada balão transparente. **Somente os arquivos de imagem dos balões devem ter o interior vazio.** Durante a partida, o jogo desenha sobre esses sprites a mensagem no lançamento e a resposta correspondente na recepção bem-sucedida, conforme a seção “Mensagens nos balões”.
