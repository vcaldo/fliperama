# Hugatto no Telegram

Abra o [@fliperamagamesbot](https://t.me/fliperamagamesbot), envie `/hugatto` e toque em **Jogar**. Em grupos, use `/hugatto@fliperamagamesbot`. Cada pessoa que toca no botão recebe uma entrada própria para o jogo e participa do placar público. Sem sessão, a [entrada](https://hugatto.fliperama.fun/games/hugatto/) leva ao bot.

## Cadastrar e configurar

1. Siga a [configuração compartilhada do bot](../../../docs/telegram.md).
2. Em [@BotFather](https://t.me/BotFather), envie `/newgame`, selecione o bot e registre **Hugatto**. Use a [capa de 640 × 360](hugatto-telegram.png) e uma descrição que mencione o placar público. [Gaming Platform](https://core.telegram.org/bots/games)
3. Informe o nome curto exato em `HUGATTO_TELEGRAM_GAME_SHORT_NAME`, cujo padrão é `hugatto`. A configuração antiga `TELEGRAM_GAME_SHORT_NAME` ainda funciona. Use `HUGATTO_ORIGIN=https://hugatto.fliperama.fun` para abrir o jogo. Reserve `TELEGRAM_ORIGIN=https://bot.fliperama.fun` para o [webhook compartilhado](../../../docs/telegram.md).

## Do botão ao ranking

- O bot encaminha pelo nome curto do jogo e usa a conta de quem tocou em **Jogar**. A URL abre `/games/hugatto/telegram#code=…`. O cliente remove o fragmento do histórico, e o fragmento fica fora das requisições HTTP.
- O código dura 90 segundos e é consumido uma única vez por `POST /games/hugatto/api/telegram/session`. O cookie `HttpOnly`, `Secure` e `SameSite=Strict` dura 12 horas e tem escopo na página e na API do jogo. A entrada e a API de sessão usam `Cache-Control: no-store`. As rotas legadas em `/telegram` e `/api/telegram/` continuam funcionando.
- Em `POST /games/hugatto/api/telegram/scores`, o servidor obtém o nome pela sessão. Se ela expirar, abra o jogo pelo botão do Telegram novamente. O placar é compartilhado com `/games/hugatto/api/scores` e mostra as 10 melhores partidas, com desempate por ordem de gravação. As gravações em `/api/scores` e `/games/hugatto/api/scores` também exigem sessão e usam o nome da conta. A pontuação é calculada no cliente.

## Verificação

Rode `npm test` e `npm run test:browser -- games/hugatto` na raiz. O navegador simula as respostas do Telegram. Para verificar no aplicativo, envie o comando em privado e em grupo, peça a outra pessoa que toque em **Jogar**, confira o nome na abertura, gire o aparelho no meio do voo e confirme o resultado no placar do jogo. Repita nos clientes Telegram que pretende suportar.
