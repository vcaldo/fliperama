# Um Dia no Vestiário

**[Jogar Um Dia no Vestiário no Telegram](https://t.me/fliperamagamesbot?game=vestiario)**

No [@fliperamagamesbot](https://t.me/fliperamagamesbot), envie `/vestiario` e toque em **Jogar**. Em grupos, use `/vestiario@fliperamagamesbot`. O jogo só abre pelo Telegram. O endereço web mostra apenas o caminho para o bot.

Futebol de cabeça contra a máquina, em **Jogar offline**, ou contra outra pessoa, em **Jogar multiplayer**. Faça mais gols antes de o relógio zerar. No empate, o gol de ouro decide em até 30 segundos.

| Ação | Teclado | Celular |
| --- | --- | --- |
| Andar | ← → ou A D | Setas |
| Pular e cabecear | ↑ ou W | Pulo |
| Chutar | Espaço | Chute |
| Superchute, com a barra cheia | Shift, ↓ ou S | Super |
| Pausar | P ou Esc | Botão no placar |
| Som | M | Botão no placar |

## Multiplayer

**Jogar multiplayer** abre a lista de salas. Quem cria a sala escolhe o personagem e o tempo de partida, de 30 a 120 segundos, e espera. Quem entra joga com o outro personagem, e a partida começa na hora.

- Cabem duas salas ao mesmo tempo em todo o servidor, contando as que estão em jogo. O limite é `MAX_ROOMS`, em [score-rules.js](public/js/score-rules.js). As salas aparecem para qualquer pessoa que abriu o jogo pelo Telegram, de qualquer conversa.
- Uma sala sem rival fecha em 10 minutos. Se o dono perder a conexão, ela espera 1 minuto.
- Não há pausa. Quem desiste perde, seja qual for o placar. Se a conexão cair, a partida congela e a pessoa tem 15 segundos no total para voltar.
- Depois do resultado, os dois podem pedir revanche na mesma sala.

A partida roda no [servidor](rooms.js), a 120 passos por segundo, com a mesma [física](public/js/game.js) do modo offline. Cada aparelho envia só os botões apertados, por WebSocket, em `/games/vestiario/api/telegram/rooms`, com a sessão do Telegram. Para esconder o atraso da rede, a página [adianta a física](public/js/predict.js) e se corrige a cada retrato recebido, 30 por segundo. As salas ficam na memória: reiniciar o container encerra as partidas em andamento sem registrar resultado.

## Ranking

A tela tem duas tabelas. **Máquina** reúne as partidas offline. **Player x Player** reúne as partidas entre duas pessoas, ordenadas por vitórias, saldo de gols e gols marcados. O próprio servidor registra essas partidas.

Na tabela **Máquina**, o servidor guarda cada partida concluída. Cada jogador tem uma linha, com o recorde de gols em uma partida e as vitórias por dificuldade. A ordem é pelo recorde e, no empate, pelas vitórias no Difícil, no Médio e no Fácil. A tela mostra os 50 primeiros.

O jogador é identificado pelo ID da conta do Telegram e aparece com o nome dela. Se a conexão falhar no fim da partida, **Tentar salvar de novo** reenvia sem duplicar.

As preferências ficam em `localStorage`, na chave `vestiario.prefs.2`.

## Desenvolver

O Vestiário tem [servidor próprio](server.js) e não aparece no endereço do Hugatto. Da raiz do Fliperama:

```sh
npm ci
npm run start:vestiario
```

A [página local](http://127.0.0.1:4175/games/vestiario/) mostra só o convite para o Telegram, porque a partida exige uma sessão aberta pelo bot. Para jogar no computador sem o Telegram, inclusive o multiplayer com duas janelas, rode `npm run preview:vestiario` e abra os dois endereços que ele mostra. Os testes de navegador simulam essa sessão e percorrem o jogo inteiro.

Com Docker, rode `make dev-up` na raiz e abra [o convite do Vestiário](http://127.0.0.1:8183/games/vestiario/). Confira [a saúde](http://127.0.0.1:8183/healthz) e `make dev-logs SERVICE=vestiario`. Para validar a sessão e o ranking, rode `node tests/compose/run.js` com a [Bot API simulada](../../docs/publicacao.md#ensaio-local-isolado).

| Arquivo | Responsabilidade |
| --- | --- |
| [config.js](public/js/config.js) | Constantes de campo, física, dificuldade e personagens |
| [game.js](public/js/game.js) e [ai.js](public/js/ai.js) | Física, regras e decisões da máquina, sem acesso à tela |
| [input.js](public/js/input.js), [renderer.js](public/js/renderer.js) e [sound.js](public/js/sound.js) | Teclado e toque, desenho e áudio |
| [rooms.js](rooms.js) e [sockets.js](sockets.js) | Salas, partida online e conexões no servidor |
| [multiplayer.js](public/js/multiplayer.js), [connection.js](public/js/connection.js) e [predict.js](public/js/predict.js) | Telas das salas, conexão e previsão no navegador |
| [main.js](public/js/main.js) | Telas, preferências e loop |
| [leaderboard.js](leaderboard.js) e [telegram.js](telegram.js) | Ranking e sessão do Telegram no servidor |

- [Telegram e BotFather](docs/telegram.md)
- [Domínio, HTTPS e publicação](docs/publicacao.md)
- [Arte](docs/arte.md)

## Testes

```sh
npm test
npm run test:browser -- games/vestiario
npm run verify:vestiario -- http://127.0.0.1:4175
```
