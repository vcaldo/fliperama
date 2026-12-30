# Bot do Fliperama no Telegram

O [@fliperamagamesbot](https://t.me/fliperamagamesbot) recebe mensagens e callbacks em `POST https://hugatto.dibre.fun/api/telegram/webhook`. Só esse host chega ao serviço `bot` no [Caddy](../Caddyfile.fliperama). Os outros hosts, inclusive `hugatto.fliperama.fun`, respondem 404 nessa rota. Os jogos recebem interações pela rede Docker.

## Configuração compartilhada

Crie o bot com `/newbot` no [BotFather](https://t.me/BotFather) se necessário. Copie [.env.example](../.env.example) para `.env` no servidor com permissão `0600`.

| Variável | Valor |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Token do BotFather |
| `TELEGRAM_BOT_USERNAME` | Usuário do bot, com ou sem `@` |
| `TELEGRAM_WEBHOOK_SECRET` | Segredo aleatório, por exemplo gerado por `openssl rand -hex 32` |
| `TELEGRAM_ORIGIN` | Origem HTTPS do webhook, hoje `https://hugatto.dibre.fun` |
| `HUGATTO_ORIGIN` | `https://hugatto.fliperama.fun` com abertura em `/games/hugatto/telegram` |
| `TABELINHA_ORIGIN` | `https://tabelinha.fliperama.fun` com abertura em `/` |
| `PIRUCKLE_ORIGIN` | `https://piruckle.fliperama.fun` com abertura em `/games/piruckle/telegram` |
| `VESTIARIO_ORIGIN` | `https://vestiario.fliperama.fun` com abertura em `/games/vestiario/telegram` |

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

O comando `/tabelinha` ou `/tabelinha@fliperamagamesbot` envia o [cartão já cadastrado](https://t.me/fliperamagamesbot?game=tabelinha). **Jogar** abre `https://tabelinha.fliperama.fun/` com o código de quem tocou no botão. O [serviço da Tabelinha](../games/frisbee/README.md) mantém o ID interno `frisbee`. Preserve o `Host` no upstream.

Os quatro aliases em `dibre.fun` continuam servindo os caminhos antigos. Os bancos preservam sessões, códigos ainda válidos e recibos. O navegador não transfere o cookie de um host para outro. Reabra pelo cartão para obter uma sessão de 12 horas na nova origem. Nunca copie cookies ou códigos entre domínios. Uma requisição de troca com `Origin` do outro host recebe 403.

## Registrar e conferir o webhook

Depois do [apply manual](publicacao.md), rode no servidor.

```sh
docker exec fliperama-bot-1 node tools/telegram-webhook.js info
docker exec fliperama-bot-1 node tools/telegram-webhook.js piruckle
```

O utilitário confere a identidade do bot via `getMe` e verifica a URL, a fila e os tipos `message` e `callback_query`. Use `piruckle` no lugar de `info` para consultar também a permissão de leitura no grupo. Ambos são somente de consulta. O Piruckle mantém o webhook do Hugatto. Para um cadastro inicial ou uma troca de URL ou segredo, obtenha confirmação antes de executar `set`, que atualiza a configuração sem descartar a fila. [Bot API](https://core.telegram.org/bots/api#setwebhook)

O webhook valida o segredo antes de ler o JSON. Cada receptor guarda recibos de updates em `/data/telegram.sqlite` por 48 horas para evitar duplicação, inclusive após reinícios. O mesmo arquivo pode conter sessões temporárias, que devem ficar fora dos backups de placar.

## Corte e testes reais

Mantenha a URL registrada durante o [corte](corte.md). Com o receptor anterior parado, o proxy de origem atende caches antigos e encaminha por HTTPS ao único receptor novo. Não execute `set`, não descarte a fila e não altere o BotFather nesta transição.

### Preparar o domínio do bot

Depois do corte, a versão `v1.1.1` prepara o HTTPS de `bot.fliperama.fun` no Caddy do Fliperama. Publique pelo [apply manual](publicacao.md#atualizar-e-verificar). O plano acrescenta apenas o A do bot à zona nova e substitui os controles da release. Durante essa etapa, o novo host deve responder 404 até para o webhook. O único receptor continua em `hugatto.dibre.fun`.

```bash
for host in bot.fliperama.fun hugatto.dibre.fun; do
  curl -sS --resolve "$host:443:172.233.108.136" -o /dev/null -w '%{http_code}\n' \
    -d '{}' "https://$host/api/telegram/webhook"
done
```

Exija 404 e 403, nessa ordem, certificado válido e fila vazia em `info`. Em caso de falha, mantenha o registro no Telegram e corrija a preparação. Um plano explícito da `v1.1.0` recupera a revisão anterior com seu ambiente e conserva o novo A. A ativação em outra URL exige uma versão compatível e autorização própria.

### Testes reais

O [ensaio local](publicacao.md#ensaio-local-isolado) usa a Bot API simulada. Em produção confira separadamente `getMe`, `getWebhookInfo`, a fila e a permissão de coleta. No cliente real abra a conversa privada com o bot, envie cada comando e toque em **Jogar**. Confirme título, identificação e reabertura. Não registre fragmentos, cookies, nomes ou mensagens. Só teste em grupos com autorização para enviar mensagens naquele grupo.
