# Piruckle

Abra o [Piruckle no Telegram](https://t.me/fliperamagamesbot?game=piruckle) ou envie `/piruckle` ao [@fliperamagamesbot](https://t.me/fliperamagamesbot) e toque em **Jogar**. Em grupos, use `/piruckle@fliperamagamesbot`. Cada pessoa que toca no cartão recebe sua própria partida.

O desafio é descobrir uma palavra que apareceu no grupo e não consta nos dicionários de português do Brasil e inglês dos EUA. Todos jogam a mesma palavra do dia. O servidor aceita qualquer combinação do tamanho certo, ignora acentos e desconta primeiro as letras na posição certa ao avaliar repetições.

| Letras | Tentativas | Pontos no primeiro acerto |
| --- | --- | --- |
| 4 a 6 | 6 | 6 |
| 7 ou 8 | 7 | 7 |

Durante a partida, toque em **💡 Dica** para ver até 15 palavras da mensagem de origem. O servidor mostra cerca de 40% das palavras, dando preferência a palavras próximas que formem uma expressão. As demais aparecem como `████`. A resposta e suas repetições ficam sempre escondidas, mesmo quando não sobra nenhuma palavra para mostrar. A dica é a mesma para todos no desafio do dia e não consome tentativas nem pontos.

Ao acertar, você ganha um ponto pelo acerto e um por tentativa que sobrou. A derrota vale zero. O ranking diário mostra os dez melhores resultados pelo nome do Telegram. Em empate, vem primeiro quem concluiu antes. A grafia original, a mensagem completa e a data aparecem apenas ao terminar.

## BotFather e sessão

1. A [Gaming Platform](https://core.telegram.org/bots/games) usa `/newgame` no [BotFather](https://t.me/BotFather). O jogo já foi registrado para `@fliperamagamesbot` com o nome curto `piruckle`. A [capa de 640 × 360](public/logo.png) está no repositório.
2. Em `/setcommands`, mantenha os comandos existentes e inclua `piruckle - Jogar Piruckle`. Veja a [lista do bot](../../docs/telegram.md#comandos).
3. O [webhook compartilhado](../../server/telegram.js) envia `sendGame`. No callback, o [adaptador](../../server/piruckle.js) usa o ID e o nome de quem tocou em **Jogar**. O serviço emite um código opaco de uso único válido por 90 segundos.
4. O Telegram abre `https://piruckle.fliperama.fun/games/piruckle/telegram#code=…`. O cliente remove o fragmento do histórico e troca o código por um cookie `HttpOnly`, `Secure` e `SameSite=Strict` com duração de 12 horas. Só os hashes ficam no `telegram.sqlite` do serviço.
5. O servidor exige a sessão para abrir a partida, enviar palpites e consultar o ranking. O endereço sem código ou cookie orienta a voltar ao Telegram. Reabra pelo botão para retomar depois que a sessão expirar.

## Desenvolvimento local

Na raiz, rode `make dev-up`. Confira [a saúde](http://127.0.0.1:8182/healthz) e abra [o Piruckle no Docker](http://127.0.0.1:8182/games/piruckle/). Com `npm ci` e `npm start`, abra [o Piruckle no Node](http://127.0.0.1:4173/games/piruckle/). Nos dois casos, jogue como `dev` e confira o resultado no ranking após acertar ou esgotar as tentativas. O desafio diário usa uma mensagem fictícia, sem coleta, importação ou dependência do Hunspell local. Use `make dev-logs SERVICE=piruckle` para o diagnóstico. Para validar a sessão e o desafio diário com dados fictícios, rode `node tests/compose/run.js` com a [Bot API simulada](../../docs/publicacao.md#ensaio-local-isolado).

## Configuração

Use o [`.env.example`](../../.env.example) e mantenha os valores reais no `.env` privado. O container do jogo não recebe o token do bot nem o segredo do webhook.

| Variável | Uso |
| --- | --- |
| `PIRUCKLE_TELEGRAM_GAME_SHORT_NAME` | Nome cadastrado no BotFather, `piruckle` |
| `PIRUCKLE_ORIGIN` | Origem HTTPS sem caminho, `https://piruckle.fliperama.fun` |
| `PIRUCKLE_TIMEZONE` | Fuso IANA da virada e da data da mensagem, `America/Sao_Paulo` por padrão |
| `PIRUCKLE_INTERNAL_SECRET` | Segredo exclusivo dos dois serviços, gerado com `openssl rand -hex 32`. Em branco, desativa a integração |
| `PIRUCKLE_SOURCE_USER_ID` | ID positivo do autor indicado no prompt privado |
| `PIRUCKLE_SOURCE_CHAT_ID` | ID negativo do grupo indicado no prompt privado. Sem os dois IDs, deixe a coleta desligada |
| `PIRUCKLE_DATA_VOLUME` | Volume de produção, `piruckle_data` por padrão. O override usa `fliperama_dev_piruckle` no projeto padrão |
| `FLIPERAMA_DATA_DIR` | Diretório de dados dentro de cada container, `/data` |
| `PIRUCKLE_PORT` | Porta local do Compose, `127.0.0.1:8182` por padrão |
| `PIRUCKLE_SERVICE_URL` | Para rodar o bot fora do Compose, use `http://127.0.0.1:8182`. Dentro da rede ele acessa `http://piruckle:8080` |

O único webhook continua em `https://bot.fliperama.fun/api/telegram/webhook`. As rotas `/internal/launch`, `/internal/messages` e `/internal/stats` exigem o segredo entre serviços. O [Caddy](../../Caddyfile.fliperama) publica apenas o caminho do jogo e `/healthz` no domínio do Piruckle.

## Dados e privacidade

- O webhook valida o segredo do Telegram e só encaminha mensagens novas do autor e grupo configurados. Envia IDs, tipo de chat, data, texto e legenda. A coleta não responde, não reage e não registra o conteúdo em caso de falha.
- O serviço confere a origem novamente. A [extração](extract.js) remove endereços, menções, comandos, hashtags, números e emojis. Descarta risadas e palavras com menos de três letras distintas. Para sequências de três ou mais letras iguais, testa as reduções para uma ou duas, guardando a mais curta se todas forem desconhecidas.
- A imagem Alpine carrega uma vez o Hunspell com `pt_BR` e `en_US`. A consulta testa minúsculas e inicial maiúscula. Durante a construção, `unmunch` expande os afixos. O [índice de acentos](dictionary/build.js) inclui flexões validadas pelo mesmo Hunspell. A consulta em execução é local e não usa rede.
- O `piruckle.sqlite` guarda só mensagens com palavras elegíveis. `messages` deduplica por chat e mensagem. `game_word_messages` preserva todas as ligações e grafias originais. Uma nova ocorrência nunca reativa uma palavra de `game_words`.
- O primeiro acesso autenticado do dia sorteia uma palavra disponível e fixa uma das origens. O sorteio e a marcação de uso ficam na mesma transação. Se a base esgotar, o jogo avisa que o desafio está indisponível. O servidor rejeita palpites do dia anterior e impede que reenvios gastem tentativas ou dupliquem resultados.
- A mensagem de origem será exibida por inteiro a quem concluir o desafio no Telegram. Trate o backup, o SQLite, o relatório e quaisquer cópias como privados. Mantenha-os fora do Git e do contexto de build. Para backup, pare só o serviço `piruckle` e copie `/data/piruckle.sqlite` para um local protegido. Deixe as sessões temporárias fora da cópia.

## Teste local do histórico

Os comandos abaixo usam Bash, Docker e Node.js 20.10 ou superior, na raiz do repositório. Use um terminal que preserve o UTF-8 no pipe. O arquivo `.sql.gz` deve estar fora do projeto. Os containers de ensaio recebem apenas os dois IDs de origem.

```sh
set -o pipefail
export BACKUP=/caminho/privado/backup.sql.gz
docker build -t piruckle:ensaio -f games/piruckle/Dockerfile .
node --env-file=.env games/piruckle/tools/history.js "$BACKUP"
```

O [exportador](tools/history.js) sobe um Postgres 17 com PostGIS em um container e volume novos, sem portas e sem rede, e restaura o backup em `piruckle`. Ao sair, remove apenas os recursos que criou. A primeira execução mostra somente as contagens. Confira os totais do autor e do grupo com a referência privada desse backup. A segunda execução exige ambas as contagens e exporta apenas as linhas do grupo, diretamente para a entrada do importador.

```sh
docker volume create piruckle_ensaio
read -rp 'Total do autor e total do grupo, separados por espaço: ' TOTAL GRUPO
node --env-file=.env games/piruckle/tools/history.js "$BACKUP" "$TOTAL" "$GRUPO" |
  docker run --rm -i --network none --read-only --memory 128m \
    --env-file <(grep '^PIRUCKLE_SOURCE_' .env) -v piruckle_ensaio:/data piruckle:ensaio \
    node --max-old-space-size=32 games/piruckle/tools/import.js --offline
```

Use `--offline` apenas em um volume de ensaio sem outro processo escrevendo. Repetir a carga deve mostrar `inserted: 0`. Para conferir integridade, vínculos e dicionários, e obter 50 exemplos aleatórios com data e contexto, crie uma pasta privada fora do repositório. O arquivo `amostra.txt` não é sobrescrito. Para ver só os totais, omita a montagem em `/report` e a opção `--examples`.

```sh
REPORT=$(mktemp -d)
docker run --rm --network none --read-only --memory 128m \
  --env-file <(grep '^PIRUCKLE_SOURCE_' .env) -v piruckle_ensaio:/data -v "$REPORT:/report" piruckle:ensaio \
  node --max-old-space-size=32 games/piruckle/tools/review.js --examples
```

O validador abre o banco para leitura. O diretório `/data` precisa aceitar o arquivo de trava temporário do `node-sqlite3-wasm`. Em Linux, conceda ao usuário `node` do container acesso de escrita à pasta do relatório.

## Ativação em produção

1. Com autorização para publicar, confira `piruckle.fliperama.fun` e o alias `piruckle.dibre.fun` no [Terraform](../../infra/terraform/dns/README.md) e no Caddy do projeto. Preserve o único webhook em `bot.fliperama.fun`.
2. Siga o [guia de publicação](../../docs/publicacao.md), configure os IDs e o segredo e preserve o volume externo. O `terraform apply` manual instala o Piruckle por digest antes de atualizar o bot. Use uma única instância por volume.
3. No servidor, confira as permissões e os totais abaixo. O primeiro comando consulta `getMe`, `getChatMember` e `getWebhookInfo`. O bot [recebe mensagens comuns](https://core.telegram.org/bots/faq#what-messages-will-my-bot-get) se for administrador ou estiver no grupo com a privacidade desativada. Se necessário, use `/setprivacy` → **Disable** no BotFather e remova e adicione o bot de novo ao grupo. Não é preciso registrar outro webhook. Peça confirmação antes de qualquer alteração no webhook.

```sh
fliperama_compose() {
  base=/opt/stacks/fliperama
  docker compose -p fliperama --project-directory "$base" --env-file "$base/current/.env" \
    -f "$base/current/compose.yaml" -f "$base/current/compose.prod.yaml" -f "$base/current/images.json" "$@"
}
fliperama_compose exec -T bot node tools/telegram-webhook.js piruckle
fliperama_compose run --rm --no-deps -T piruckle node games/piruckle/tools/import.js --stats
```

4. Confirme `canCollect: true`. Aguarde uma nova mensagem elegível com uma palavra desconhecida no grupo e confira o aumento de `messages` e `links` repetindo `--stats`. Só então faça um **backup novo**. O backup inicial é anterior à coleta e o Telegram não reenvia as mensagens desse intervalo.
5. Confira as contagens do novo arquivo com `history.js`. No host autorizado, use os novos totais na exportação. O importador encaminha os lotes pelo endereço interno do serviço em execução, que grava no mesmo SQLite da coleta. A sobreposição é deduplicada. Não substitua o volume pelo banco do ensaio.

```sh
set -o pipefail
node --env-file=.env games/piruckle/tools/history.js "$BACKUP_NOVO"
read -rp 'Total do autor e total do grupo, separados por espaço: ' TOTAL GRUPO
node --env-file=.env games/piruckle/tools/history.js "$BACKUP_NOVO" "$TOTAL" "$GRUPO" |
  fliperama_compose run --rm --no-deps -T piruckle node games/piruckle/tools/import.js
```

6. No Telegram, teste o comando em privado e em grupo, toque em **Jogar** com duas contas e confira os mesmos espaços e partidas independentes. Reabra depois de um palpite e verifique o resultado único no ranking. Fora do Telegram, sem cookie, `GET /games/piruckle/api/game` e `GET /games/piruckle/api/ranking` devem devolver `401`.

## Testes automatizados

```sh
npm test
npm run verify:piruckle
npm run test:browser -- games/piruckle
npm run test:browser -- games/hugatto
docker compose -f compose.yaml -f compose.prod.yaml config -q
```

Os testes usam dados fictícios, uma Bot API simulada e bancos temporários. A [fonte Fredoka](public/OFL.txt) e a capa são servidas localmente.
