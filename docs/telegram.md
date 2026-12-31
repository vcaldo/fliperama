# Bot do Fliperama no Telegram

O Telegram entrega os comandos e os toques em **Jogar** do [@fliperamagamesbot](https://t.me/fliperamagamesbot) em `POST https://bot.fliperama.fun/api/telegram/webhook`. O [Caddy](../Caddyfile.fliperama) encaminha apenas esse método e caminho ao serviço `bot`. Na raiz e nos domínios dos jogos, incluindo `hugatto.dibre.fun`, o webhook responde 404. Os jogos recebem as interações pela rede Docker.

## Configuração compartilhada

Crie o bot com `/newbot` no [BotFather](https://t.me/BotFather) se necessário. Copie [.env.example](../.env.example) para `.env` no servidor com permissão `0600`.

| Variável | Valor |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Token do BotFather |
| `TELEGRAM_BOT_USERNAME` | Usuário do bot, com ou sem `@` |
| `TELEGRAM_WEBHOOK_SECRET` | Segredo aleatório, por exemplo gerado por `openssl rand -hex 32` |
| `TELEGRAM_ORIGIN` | `https://bot.fliperama.fun`, exclusiva do webhook |
| `HUGATTO_ORIGIN` | `https://hugatto.fliperama.fun` com abertura em `/games/hugatto/telegram` |
| `TABELINHA_ORIGIN` | `https://tabelinha.fliperama.fun` com abertura em `/` |
| `PIRUCKLE_ORIGIN` | `https://piruckle.fliperama.fun` com abertura em `/games/piruckle/telegram` |
| `VESTIARIO_ORIGIN` | `https://vestiario.fliperama.fun` com abertura em `/games/vestiario/telegram` |
| `SUBMARE_ORIGIN` | `https://submare.fliperama.fun` com abertura em `/games/submare/telegram` (proposta) |

O Compose lê o `.env`. Para rodar fora dele, use `node --env-file=.env server/server.js`. Guarde o token e o segredo no servidor. Sem as credenciais, o bot fica desativado. Isso não libera partidas em produção.

## Entrada e sessão

Em produção, envie o comando ao [@fliperamagamesbot](https://t.me/fliperamagamesbot) e toque em **Jogar**. Sem sessão, a página pública mostra o nome, **Abra este jogo pelo Telegram** e **Abrir no Telegram** para o jogo escolhido. A [entrada compartilhada](../server/public/js/access.js) remove o fragmento do histórico e troca o código de uso único de 90 segundos por um cookie `HttpOnly`, `Secure` e `SameSite=Strict`. O cookie cobre a página e a API do jogo. Cookies antigos restritos à API podem ser reaproveitados até o vencimento original.

O [servidor](../server/access.js) verifica a sessão antes de servir a partida. Cada jogo também valida suas ações e gravações. A sessão identifica quem tocou no cartão. Não é possível confirmar se o cliente que apresenta o cookie é o Telegram ou um navegador externo. Um código ainda válido também pode ser usado por quem o receber. Nunca divulgue esses dados.

Para desenvolvimento, [abra as URLs locais](../README.md#executar-localmente) impressas por `make dev-up` ou `npm start`. O jogador é `dev` e o bot fica desativado. Use a [Bot API simulada](publicacao.md#ensaio-local-isolado) para testar cartões e sessões separadamente.

## Jogos em containers próprios

O [Compose](../compose.yaml) inclui Hugatto, Tabelinha e Submaré automaticamente. Mantenha `TELEGRAM_REMOTE_GAMES=vestiario=http://vestiario:8080` no `.env`. Adicione outros destinos separados por vírgulas. Esses jogos recebem o update e respondem ao Telegram pelo próprio container. O nome é o comando e também o nome curto do BotFather. O webhook repassa a eles os comandos e botões correspondentes, com o mesmo segredo. Se um deles não responder, o jogador recebe um aviso e os outros jogos continuam.

Mantenha o Piruckle fora de `TELEGRAM_REMOTE_GAMES`. O serviço `bot` responde ao Telegram e chama a API interna do Piruckle com `PIRUCKLE_INTERNAL_SECRET`. O serviço do jogo recebe apenas os campos necessários para a sessão ou a coleta.

## Comandos

Use `/setcommands` no BotFather para publicar a lista completa. Preserve quaisquer outras entradas já cadastradas.

```text
hugatto - Jogar Hugatto
vestiario - Jogar Um Dia no Vestiário
piruckle - Jogar Piruckle
tabelinha - Jogar Tabelinha no Telegram com Bobeto e Rotário
submare - Jogar Submaré
```

Em grupos, use `/hugatto@fliperamagamesbot`, `/vestiario@fliperamagamesbot` ou `/piruckle@fliperamagamesbot`. Se o Telegram mostrar **Iniciar** no primeiro acesso, abra a conversa e envie o comando do jogo. Um link `t.me/fliperamagamesbot?start=<jogo>` equivale ao comando do jogo, e `?start=<jogo>-<detalhe>` entrega o detalhe à entrada que declara `started`, como o convite do [Vestiário](../games/vestiario/docs/telegram.md). Veja [como registrar novos comandos](jogos.md) e [como ativar a coleta do Piruckle](../games/piruckle/README.md).

O comando `/tabelinha` ou `/tabelinha@fliperamagamesbot` envia o [cartão já cadastrado](https://t.me/fliperamagamesbot?game=tabelinha). **Jogar** abre `https://tabelinha.fliperama.fun/` com o código de quem tocou no botão. O [serviço da Tabelinha](../games/frisbee/README.md) mantém o ID interno `frisbee`. Preserve o `Host` no upstream.

Inclua `submare` no menu real só depois de confirmar o [cadastro proposto e a publicação do Submaré](../games/submare/README.md). O ensaio usa `/submare` ou `/submare@fliperamagamesbot`, o nome curto `submare` e `https://submare.fliperama.fun/games/submare/telegram`. A conta é a de quem toca no cartão. O jogo não tem alias antigo.

Os quatro aliases em `dibre.fun` continuam servindo os caminhos antigos. Os bancos preservam sessões, códigos ainda válidos e recibos. O navegador não transfere o cookie de um host para outro. Reabra pelo cartão para obter uma sessão de 12 horas na nova origem. Nunca copie cookies ou códigos entre domínios. Uma requisição de troca com `Origin` do outro host recebe 403.

## Registrar e conferir o webhook

Depois do [apply manual](publicacao.md), rode no servidor.

```sh
docker exec fliperama-bot-1 node tools/telegram-webhook.js info
docker exec fliperama-bot-1 node tools/telegram-webhook.js piruckle
```

O utilitário confere a identidade do bot via `getMe` e verifica a URL, o IP de entrega, a fila e os tipos `message` e `callback_query`. Use `piruckle` no lugar de `info` para consultar também a permissão de leitura no grupo. Ambos são somente de consulta. O cadastro inicial e a troca de URL ou segredo exigem autorização explícita. O [setWebhook](https://core.telegram.org/bots/api#setwebhook) substitui o cadastro único e preserva a fila com `drop_pending_updates=false`. Não execute `deleteWebhook`.

O webhook valida o segredo antes de ler o JSON. Cada receptor guarda recibos de updates em `/data/telegram.sqlite` por 48 horas para evitar duplicação, inclusive após reinícios. O mesmo arquivo pode conter sessões temporárias, que devem ficar fora dos backups de placar.

## Corte e testes reais

No [corte entre servidores](corte.md) da `v1.1.0`, o cadastro continuou em `hugatto.dibre.fun` e a ponte encaminhou os acessos em cache ao único receptor novo. A mudança abaixo é uma etapa separada. Atualizações normais do Fliperama e inclusão de jogos dispensam novo cadastro.

### Preparar o domínio do bot

Depois do corte, a versão `v1.1.1` prepara o HTTPS de `bot.fliperama.fun` no Caddy do Fliperama. Publique pelo [apply manual](publicacao.md#atualizar-e-verificar). O plano acrescenta apenas o A do bot à zona nova e substitui os controles da release. Durante essa etapa, o novo host deve responder 404 até para o webhook. O único receptor continua em `hugatto.dibre.fun`.

```bash
for host in bot.fliperama.fun hugatto.dibre.fun; do
  curl -sS --resolve "$host:443:172.233.108.136" -o /dev/null -w '%{http_code}\n' \
    -d '{}' "https://$host/api/telegram/webhook"
done
```

Exija 404 e 403, nessa ordem, certificado válido e fila vazia em `info`. Em caso de falha, mantenha o registro no Telegram e corrija a preparação. Um plano explícito da `v1.1.0` recupera a revisão anterior com seu ambiente e conserva o novo A. A ativação em outra URL exige uma versão compatível e autorização própria.

### Trocar a URL registrada

1. Confirme DNS e TLS do novo host, identidade, fila e permissão do bot. Mantenha a `v1.1.1` com seu ambiente privado. Em `/opt/stacks/fliperama/.env` do destino, altere só `TELEGRAM_ORIGIN` para `https://bot.fliperama.fun`, mantendo permissão 0600. Não edite a cópia da versão anterior.
2. No computador do operador, [publique por plano salvo](publicacao.md#atualizar-e-verificar) com `-var='release_version=v1.2.0'`. O plano deve manter os dez registros. Aguarde o apply e confira `current` e os seis containers saudáveis. Repita os dois POSTs acima. Exija 403 no bot e 404 no Hugatto antigo. Mantenha esta janela curta. O Telegram [repete entregas sem sucesso por tempo limitado](https://core.telegram.org/bots/api#setwebhook).
3. Com autorização para a troca, execute no destino logo após validar as rotas.

```sh
docker exec fliperama-bot-1 node tools/telegram-webhook.js set
docker exec fliperama-bot-1 node tools/telegram-webhook.js info
docker exec fliperama-bot-1 node tools/telegram-webhook.js piruckle
```

Confirme `@fliperamagamesbot`, a nova URL, IP `172.233.108.136`, os dois tipos de atualização, fila drenada e ausência de novos erros. Confira os quatro jogos no cliente real. Preserve os comandos, nomes curtos e o BotFather. As origens dos jogos e os cookies permanecem iguais.

### Reverter a troca

Em caso de resposta incerta de `set`, consulte `info` antes de repetir. Para retornar, restaure só `TELEGRAM_ORIGIN=https://hugatto.dibre.fun` no ambiente base, publique por plano explícito a `v1.1.1` com seus volumes atuais e exija novamente 404 no host do bot e 403 no antigo. Se o cadastro tiver mudado, rode `set` no receptor recuperado. Confira `info`, `piruckle` e os quatro cartões. O DNS antigo já aponta para o destino. O A de `bot` continua protegido, mesmo durante a reversão. Não ligue o bot do servidor anterior.

### Testes reais

O [ensaio local](publicacao.md#ensaio-local-isolado) usa a Bot API simulada. Em produção confira separadamente `getMe`, `getWebhookInfo`, a fila e a permissão de coleta. No cliente real abra a conversa privada com o bot, envie cada comando e toque em **Jogar**. Confirme título, identificação e reabertura. Não registre fragmentos, cookies, nomes ou mensagens. Só teste em grupos com autorização para enviar mensagens naquele grupo.
