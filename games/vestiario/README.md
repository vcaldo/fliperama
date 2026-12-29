# Um Dia no Vestiário

**[Jogar Um Dia no Vestiário no Telegram](https://t.me/fliperamagamesbot?game=vestiario)**

No [@fliperamagamesbot](https://t.me/fliperamagamesbot), envie `/vestiario` e toque em **Jogar**. Em grupos, use `/vestiario@fliperamagamesbot`. O jogo só abre pelo Telegram. O endereço web mostra apenas o caminho para o bot.

Futebol de cabeça contra a máquina. Faça mais gols antes de o relógio zerar. No empate, o gol de ouro decide em até 30 segundos.

| Ação | Teclado | Celular |
| --- | --- | --- |
| Andar | ← → ou A D | Setas |
| Pular e cabecear | ↑ ou W | Pulo |
| Chutar | Espaço | Chute |
| Superchute, com a barra cheia | Shift, ↓ ou S | Super |
| Pausar | P ou Esc | Botão no placar |
| Som | M | Botão no placar |

## Ranking

O servidor guarda cada partida concluída. Cada jogador tem uma linha, com o recorde de gols em uma partida e as vitórias por dificuldade. A ordem é pelo recorde e, no empate, pelas vitórias no Difícil, no Médio e no Fácil. A tela mostra os 50 primeiros.

O jogador é identificado pelo ID da conta do Telegram e aparece com o nome dela. Se a conexão falhar no fim da partida, **Tentar salvar de novo** reenvia sem duplicar.

As preferências ficam em `localStorage`, na chave `vestiario.prefs.2`.

## Desenvolver

O Vestiário tem [servidor próprio](server.js) e não aparece no endereço do Hugatto. Da raiz do Fliperama:

```sh
npm ci
npm run start:vestiario
```

A [página local](http://127.0.0.1:4175/games/vestiario/) mostra só o convite para o Telegram, porque a partida exige uma sessão aberta pelo bot. Os testes de navegador simulam essa sessão e percorrem o jogo inteiro. Com Docker, rode `docker compose up -d --build --wait` na raiz do projeto e use a [porta 8183](http://127.0.0.1:8183/games/vestiario/).

| Arquivo | Responsabilidade |
| --- | --- |
| [config.js](public/js/config.js) | Constantes de campo, física, dificuldade e personagens |
| [game.js](public/js/game.js) e [ai.js](public/js/ai.js) | Física, regras e decisões da máquina, sem acesso à tela |
| [input.js](public/js/input.js), [renderer.js](public/js/renderer.js) e [sound.js](public/js/sound.js) | Teclado e toque, desenho e áudio |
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
