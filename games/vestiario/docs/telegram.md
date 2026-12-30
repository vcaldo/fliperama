# Vestiário no Telegram

Abra o [@fliperamagamesbot](https://t.me/fliperamagamesbot), envie `/vestiario` e toque em **Jogar**. Em grupos, use `/vestiario@fliperamagamesbot`. O bot é o mesmo do Hugatto, e cada jogo tem seu comando.

## Cadastrar no BotFather

O jogo já está cadastrado com o nome curto `vestiario`, e o link dele é [t.me/fliperamagamesbot?game=vestiario](https://t.me/fliperamagamesbot?game=vestiario). Para refazer ou mudar o cadastro:

1. Em [@BotFather](https://t.me/BotFather), envie `/newgame` e selecione o **@fliperamagamesbot**.
2. Título: **Um Dia no Vestiário**. Na descrição, avise que o nome da conta aparece em um ranking público.
3. Foto: a [capa de 640 × 360](vestiario-telegram.png).
4. GIF: a [gameplay de 6 segundos](vestiario-telegram.gif). Se o seu Telegram mandar o GIF como arquivo, envie o [MP4 sem som](vestiario-telegram.mp4), que é a mesma cena.
5. Nome curto: exatamente `vestiario`. O bot usa esse nome para achar o jogo.
6. Com autorização, use `/setcommands` com a [lista completa do Fliperama](../../../docs/telegram.md#comandos). Preserve também as entradas adicionais do menu ativo, pois o envio substitui a lista anterior.

## Do comando ao ranking

- O Telegram entrega tudo em um único endereço, no serviço `bot` do projeto `fliperama`. Com `TELEGRAM_REMOTE_GAMES`, ele repassa os comandos e botões do Vestiário para `http://vestiario:8080`, pela rede interna. O container do Vestiário responde ao Telegram com o mesmo bot.
- Se o Vestiário estiver fora do ar, o botão **Jogar** avisa e os outros jogos continuam respondendo.
- A URL abre `https://vestiario.fliperama.fun/games/vestiario/telegram#code=…`. O código dura 90 segundos e só vale uma vez. A sessão dura 12 horas e fica em um cookie próprio deste jogo.
- O convite usa `t.me/fliperamagamesbot?start=vestiario-<sala>`. O bot responde com o cartão do jogo, e o próximo toque em **Jogar** daquela pessoa, em até 10 minutos, entra nela. O servidor guarda essa sala por conta e a página a consulta uma única vez ao abrir, porque a entrada compartilhada descarta o fragmento da URL. No [servidor local](../README.md#desenvolver) não há bot, e a sala não mostra os botões de convite.
- O ID da conta do Telegram identifica o jogador no servidor. Duas pessoas com o mesmo nome têm linhas separadas, e quem troca de nome mantém o recorde. O ID não aparece na API nem na tela.
- Sem a sessão aberta pelo botão **Jogar**, a página de produção mostra o link para o bot e a API recusa leitura e envio do ranking. A pontuação contra a máquina é calculada no cliente. Em [desenvolvimento](../README.md#desenvolver), jogue como `dev`.

## Verificação

Rode `npm test` e `npm run test:browser -- games/vestiario` na raiz. No aplicativo, envie o comando em privado e em grupo, peça a outra pessoa que toque em **Jogar**, gire o aparelho durante a partida e confira o som e o resultado no ranking.
