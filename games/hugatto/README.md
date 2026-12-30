# Hugatto

**[Jogar Hugatto](https://t.me/fliperamagamesbot?game=hugatto)**

No [@fliperamagamesbot](https://t.me/fliperamagamesbot), envie `/hugatto` e toque em **Jogar**. Em grupos, use `/hugatto@fliperamagamesbot`. Em produção, o [endereço direto](https://hugatto.fliperama.fun/games/hugatto/) sem sessão mostra **Abrir no Telegram**.

Escolha o Hugo e passe entre as torres. Cada par ultrapassado por inteiro vale um ponto. A cada cinco pontos, você sobe um nível. Bater em uma torre ou no chão encerra a partida e toca o **Hello Moto** se o som estiver ligado.

| Ação | Controle |
| --- | --- |
| Identificar a partida | Confira na tela inicial o nome da sua conta que aparecerá no ranking público. |
| Escolher o Hugo | Clique ou toque no personagem para ver os 11 trajes e a opção **Sortear**. As setas da tela e as teclas ← e → também trocam o traje. |
| Decolar | Use **Jogar**, clique ou toque no céu, ou aperte **Espaço**. |
| Ganhar altura | A cada clique, toque ou **Espaço**, o Hugo sobe. Solte e repita para outro impulso. |
| Pausar e continuar | Use o botão de pausa, **P** ou **Esc**. Mudar de aba ou sair da janela pausa o voo. |
| Ligar ou desligar o som | Use o botão de som ou **M**. O botão de tela cheia aparece em navegadores compatíveis. |
| Tentar outra vez | Use **Jogar de novo** ou **Espaço**. A casinha volta à seleção do Hugo. |
| Consultar o placar | Abra **Ranking** no início ou no fim de jogo. **Atualizar** busca as últimas partidas. |

## Níveis e cenários

O voo começa com o aviso **Nível 1 · Rio de Janeiro**. A cada mudança de nível, o número do nível e o nome do cenário aparecem na base da tela por dois segundos, com um leve destaque na entrada. A opção de reduzir movimento do sistema mantém o aviso estático. A bandeira no alto indica o nível durante todo o voo. A abertura perde 5 unidades por nível até chegar a 142. A sequência de cenários recomeça a cada sete níveis, sem reiniciar a dificuldade.

| Nível | Pontos | Cenário | Abertura |
| --- | --- | --- | --- |
| 1 | 0–4 | Rio de Janeiro | 182 |
| 2 | 5–9 | UnB | 177 |
| 3 | 10–14 | Itaú | 172 |
| 4 | 15–19 | Maracanã | 167 |
| 5 | 20–24 | Hugo's Mansion | 162 |
| 6 | 25–29 | Quarto | 157 |
| 7 | 30–34 | Podcast | 152 |
| 8 | 35–39 | Rio de Janeiro | 147 |
| 9 em diante | 40 ou mais | UnB, Itaú e assim por diante | 142 |

Cada torre recebe a abertura correspondente à pontuação com que o Hugo vai se aproximar dela. Aberturas já visíveis permanecem estáveis ao avançar de nível ou girar a tela. Cada partida começa no Rio, no nível 1.

O céu, os marcos e os objetos próximos se deslocam em velocidades diferentes. Uma faixa liga cada cenário ao seguinte, inclusive do Podcast de volta ao Rio. Com a opção de reduzir movimento ligada, o fundo fica parado e muda no quinto ponto. Veja [uma volta em retrato e paisagem](https://github.com/user-attachments/assets/857dafae-ae78-4775-9b61-e6dba716b114) e o [guia de arte dos cenários](docs/arte.md#cenários).

## Placar compartilhado

O servidor guarda cada partida concluída, inclusive com zero pontos. O ranking mostra as **10 melhores partidas** em ordem decrescente. Em caso de empate, aparece primeiro a que foi registrada antes. Um nome pode aparecer várias vezes. Ao pausar e sair pela casinha, a partida é abandonada sem envio.

O resultado mostra o Hugo usado naquele voo. No ranking, a miniatura do personagem aparece ao lado do nome da pessoa. Trocar de traje não altera partidas anteriores. A API aceita o campo `skin` com um dos [identificadores de traje](public/js/skins.js). Partidas antigas sem essa informação continuam legíveis e não recebem uma miniatura inventada.

O nome deve começar com letra ou número e pode ter até 20 caracteres. Aceita acentos, espaços, ponto, apóstrofo, hífen e sublinhado. O servidor só aceita pontuações inteiras de 0 a 99.999. A sessão do Telegram autentica a origem do nome. Contas com nomes iguais podem aparecer no placar. A pontuação é calculada no cliente.

O nome do Telegram vem de quem tocou em **Jogar**, mesmo quando outra pessoa pediu o jogo no grupo. O Hugatto combina nome e sobrenome, adapta os caracteres e limita o comprimento. Se o nome for inutilizável, usa o usuário sem `@` ou, na falta dele, **Jogador Telegram**. O jogo ignora apelidos antigos do navegador. Se a sessão expirar, abra o jogo de novo pelo botão do Telegram.

Se a conexão falhar, você pode tentar enviar novamente na tela de resultado ou seguir jogando. A repetição do envio da mesma partida não duplica o registro. Sair dessa tela descarta a opção de reenviar. As preferências de som, traje e o recorde do dispositivo ficam em `localStorage` nas chaves `hugatto.som`, `hugatto.hugo` e `hugatto.recorde`. Se o navegador bloquear esse armazenamento, as preferências duram até recarregar a página. O ranking continua compartilhado.

## Desenvolver

Na raiz, rode `make dev-up` e abra [Hugatto no Docker](http://127.0.0.1:8181/games/hugatto/). Jogue como `dev` e confira a pontuação no ranking local. Confira [a saúde](http://127.0.0.1:8181/healthz) e `make dev-logs SERVICE=hugatto`. Para validar também a sessão do Telegram, rode `node tests/compose/run.js` com a [Bot API simulada](../../docs/publicacao.md#ensaio-local-isolado).

Com `npm start` na raiz, abra [o jogo](http://127.0.0.1:4173/games/hugatto/). O [módulo do Hugatto](index.js) serve a interface e o [placar](leaderboard.js). O primeiro acesso à API do placar cria `scores.sqlite` no diretório de dados. Em desenvolvimento, o placar fica em `data/dev/scores.sqlite` por padrão. O diretório legado `HUGATTO_DATA_DIR` só se aplica fora desse modo.

O lançamento no Telegram usa a Gaming Platform. A configuração do jogo, as sessões e o checklist manual estão no [guia do Hugatto no Telegram](docs/telegram.md).

## Ajustes do jogo

[RULES em game.js](public/js/game.js) concentra os parâmetros. O mundo tem 720 unidades de altura. A física avança em passos de 1/120 s. Mudar a tela altera o enquadramento e preserva o estado da partida.

| Parâmetros | Efeito |
| --- | --- |
| `gravity`, `impulse`, `terminalSpeed` | Aceleração para baixo, velocidade inicial de cada impulso e limite de queda, em unidades por segundo² ou por segundo. |
| `speed`, `maxSpeed`, `hardestAt` | Velocidade horizontal de 182 a 232 unidades/s, com limite aos 25 pontos. |
| `gatesPerLevel`, `initialGap`, `gapStep`, `minGap` | Pares por nível, abertura inicial, redução por nível e limite inferior. |
| `maxShift` | O centro muda no máximo 72 unidades entre pares. |
| `spacing`, `minSpacing`, `minTower` | Distâncias entre os centros dos pares e altura mínima de cada torre. |
| `heroSize`, `radius` | Tamanho visual de 60 e colisão circular de raio 21, comum a todos os trajes. |

O primeiro vão fica perto da altura inicial. Os seguintes respeitam a margem para o chão e o teto, além do limite de deslocamento em relação ao vão anterior. Claude, Gemini, ChatGPT, Grok, Copilot e DeepSeek aparecem em grupos embaralhados de seis. A pontuação só muda depois de o Hugo inteiro passar pela torre.

- [Como substituir o sprite e preparar outras versões](docs/arte.md)
- [Torres e expressões](public/js/robots.js)
- [Ordem e enquadramento dos cenários](public/js/scenes.js) e [paisagem e chão](public/js/landscape.js)
- [Câmera e efeitos visuais](public/js/renderer.js)
- [Telas, controles e preferências](public/js/main.js)

## Testes

Rode da raiz do Fliperama.

```sh
npm test
npm run test:browser -- games/hugatto
npm run verify:hugatto -- http://127.0.0.1:4173
```

A suíte cobre a física, a progressão, as sete emendas, a transparência das camadas, o carregamento com falhas, o placar compartilhado e a abertura pelo Telegram com sessão simulada. A verificação compara os arquivos públicos da instalação byte a byte, confirma o isolamento dos arquivos privados e consulta o placar sem enviar partidas. Sem argumento, verifica a instalação publicada em `hugatto.fliperama.fun`.
