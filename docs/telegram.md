# Bot do Fliperama no Telegram

O [@fliperamagamesbot](https://t.me/fliperamagamesbot) recebe mensagens e callbacks em `POST /api/telegram/webhook`. O serviço `bot` recebe o webhook público em `https://hugatto.dibre.fun/api/telegram/webhook`. Os demais serviços só recebem interações pela rede Docker.

## Configuração compartilhada

Crie o bot com `/newbot` no [BotFather](https://t.me/BotFather) se necessário. Copie [.env.example](../.env.example) para `.env` no servidor com permissão `0600`.

| Variável | Valor |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Token do BotFather |
| `TELEGRAM_BOT_USERNAME` | Usuário do bot, com ou sem `@` |
| `TELEGRAM_WEBHOOK_SECRET` | Segredo aleatório, por exemplo gerado por `openssl rand -hex 32` |
| `TELEGRAM_ORIGIN` | Origem HTTPS do webhook, hoje `https://hugatto.dibre.fun` |

O Compose lê o `.env`. Para rodar fora dele, use `node --env-file=.env server/server.js`. Guarde o token e o segredo no servidor. Sem as credenciais, o Hugatto e a Tabelinha continuam disponíveis na web e o bot fica desativado.

## Jogos em containers próprios

O [Compose](../compose.yaml) inclui Hugatto e Tabelinha automaticamente. Mantenha `TELEGRAM_REMOTE_GAMES=vestiario=http://vestiario:8080` no `.env`. Adicione outros destinos separados por vírgulas. Esses jogos recebem o update e respondem ao Telegram pelo próprio container. O nome é o comando e também o nome curto do BotFather. O webhook repassa a eles os comandos e botões correspondentes, com o mesmo segredo. Se um deles não responder, o jogador recebe um aviso e os outros jogos continuam.

Mantenha o Piruckle fora de `TELEGRAM_REMOTE_GAMES`. O serviço `bot` responde ao Telegram e chama a API interna do Piruckle com `PIRUCKLE_INTERNAL_SECRET`. O serviço do jogo recebe apenas os campos necessários para a sessão ou a coleta.

## Comandos

Use `/setcommands` no BotFather para publicar a lista completa. Preserve quaisquer outras entradas já cadastradas.

```text
hugatto - Jogar Hugatto
vestiario - Jogar Um Dia no Vestiário
piruckle - Jogar Piruckle
tabelinha - Jogar Tabelinha no Telegram com Bobeto e Rotário
```

Em grupos, use `/hugatto@fliperamagamesbot`, `/vestiario@fliperamagamesbot` ou `/piruckle@fliperamagamesbot`. Se o Telegram mostrar **Iniciar** no primeiro acesso, abra a conversa e envie o comando do jogo. Veja [como registrar novos comandos](jogos.md) e [como ativar a coleta do Piruckle](../games/piruckle/README.md).

O comando `/tabelinha` ou `/tabelinha@fliperamagamesbot` envia o [cartão já cadastrado](https://t.me/fliperamagamesbot?game=tabelinha). **Jogar** abre `https://tabelinha.dibre.fun/` com um código de uso único da pessoa que tocou no botão. O [serviço da Tabelinha](../games/frisbee/README.md) compartilha o webhook do Hugatto. Mantenha `TELEGRAM_ORIGIN` e `TELEGRAM_REMOTE_GAMES` como estão.

## Registrar e conferir o webhook

Com o [deploy](publicacao.md) saudável, rode do diretório do Fliperama no servidor.

```sh
docker compose -f compose.yaml -f compose.prod.yaml exec -T bot node tools/telegram-webhook.js info
```

O utilitário confere a identidade do bot via `getMe` e verifica a URL, a fila e os tipos `message` e `callback_query`. Use `piruckle` no lugar de `info` para consultar também a permissão de leitura no grupo. Ambos são somente de consulta. O Piruckle mantém o webhook do Hugatto. Para um cadastro inicial ou uma troca de URL ou segredo, obtenha confirmação antes de executar `set`, que atualiza a configuração sem descartar a fila. [Bot API](https://core.telegram.org/bots/api#setwebhook)

O webhook valida o segredo antes de ler o JSON. Cada receptor guarda recibos de updates em `/data/telegram.sqlite` por 48 horas para evitar duplicação, inclusive após reinícios. O mesmo arquivo pode conter sessões temporárias, que devem ficar fora dos backups de placar.
