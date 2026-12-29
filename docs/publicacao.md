# Publicar o Fliperama

Use o projeto `fliperama` com [compose.yaml](../compose.yaml) e [compose.prod.yaml](../compose.prod.yaml) da raiz. O Caddy continua no projeto `beammp-manager`. Os cinco serviços escutam em `8080` na rede do projeto e na rede externa `beammp-manager_default`. Produção não publica portas no host. Cada processo roda como `node`, com raiz somente leitura, `/data` gravável e `GET /healthz`.

**Exija autorização explícita antes de intervir em produção, DNS, Caddy ativo, webhook ou BotFather.** A adoção do [DNS no Terraform](../infra/terraform/dns/README.md) dispensa alterações de registros para esta migração. Preserve `@fliperamagamesbot` e `https://hugatto.dibre.fun/api/telegram/webhook`. Não rode `set`.

## Ensaio local isolado

Use Docker local com socket Unix ou named pipe do Docker Desktop. Na raiz, sem apontar para um servidor remoto, execute:

```sh
docker context show
docker compose --env-file .env.example -f compose.yaml -f compose.override.yaml config --quiet
docker compose --env-file .env.example -f compose.yaml -f compose.prod.yaml config --quiet
node tests/compose/run.js
python -B -m unittest discover -s tests -p migrate.py
```

O [ensaio](../tests/compose/run.js) substitui credenciais, usa `.env.example`, portas aleatórias em loopback, projeto e cinco volumes com UUID. Mudar somente `-p` não isola volumes com `name`. O ensaio sobe a combinação local com a [Bot API simulada](../tests/compose/mock.mjs) e um Caddy HTTP descartável com os blocos versionados. Verifica os quatro hosts, aliases, bloqueios, comandos, callbacks, códigos, cookies, recibos e dados após recriação. Testa também a reunião e a separação dos bancos em área temporária. Remove apenas os recursos do ensaio. Não testa o TLS nem o aplicativo real do Telegram. Use Python 3.11+ para o teste unitário de reversão.

## Inventário e destino

Os nomes abaixo são os padrões dos arquivos anteriores. Confirme no host os mounts reais com `docker inspect --format '{{range .Mounts}}{{println .Name .Destination}}{{end}}' CONTAINER` e ajuste cada variável `<SERVIÇO>_DATA_VOLUME` no novo `.env`. Não use o antigo `FLIPERAMA_DATA_VOLUME` nos serviços novos. Todos os caminhos são relativos a `/data`.

| Origem | Arquivos e tratamento | Serviço escritor e volume de destino |
| --- | --- | --- |
| `fliperama/fliperama` em `hugatto_scores` | `telegram.sqlite`, recibos do webhook | `bot` em `fliperama_bot` |
| mesmo volume | `scores.sqlite` e sessões/códigos sem sufixo de jogo de `telegram.sqlite` | `hugatto` em `fliperama_hugatto` |
| mesmo volume | `frisbee/scores.sqlite` e sessões/códigos com sufixo `:frisbee` de `telegram.sqlite` | `tabelinha` em `fliperama_tabelinha` |
| `fliperama/piruckle` | `piruckle.sqlite` com mensagens, desafios, tentativas e ranking, além de `telegram.sqlite` | `piruckle` reutiliza `piruckle_data` inteiro |
| `vestiario/vestiario` | `vestiario/scores.sqlite` e `telegram.sqlite` com sessões e recibos | `vestiario` reutiliza `vestiario_scores` inteiro |

O [migrador offline](../tools/migrate.py) conserva os caminhos e hashes. Como os recibos anteriores não identificam o jogo, copia a janela de deduplicação para cada um dos três novos bancos. Cada serviço registra os updates que processa em seu próprio arquivo. O script confere a integridade SQLite e recusa origens ausentes, escopos desconhecidos ou destinos não vazios. Se falhar, investigue e repita com destinos vazios novos. Nunca monte um banco em duas réplicas escritoras.

## Preparar a versão

Em uma janela autorizada, preserve a árvore antiga de `/opt/stacks/fliperama`, seu `.env`, os arquivos do projeto separado em `/opt/stacks/vestiario/games/vestiario`, as imagens em execução (registre IDs e retenha tags para rollback) e o arquivo completo `/opt/stacks/beammp-manager/caddy/Caddyfile`. Use uma pasta nova. Exemplo em Bash para enviar a revisão aprovada:

```bash
set -euo pipefail
DESTINO=admin@IP_DO_SERVIDOR
git archive HEAD Dockerfile .dockerignore .env.example package.json package-lock.json \
  compose.yaml compose.prod.yaml Caddyfile.fliperama server games tools/telegram-webhook.js tools/migrate.py |
  ssh "$DESTINO" 'mkdir /opt/stacks/fliperama-next && tar -x -C /opt/stacks/fliperama-next'
```

No servidor, prepare `/opt/stacks/fliperama-next/.env` com permissão 0600. Use o [exemplo](../.env.example) e preserve token, usuário, segredos, origens, nomes curtos, fuso e IDs de coleta atuais. Traga também `VESTIARIO_ORIGIN` e confirme `TELEGRAM_REMOTE_GAMES=vestiario=http://vestiario:8080`. Não imprima o ambiente. Mantenha o token da Linode fora do deploy.

```bash
set -euo pipefail
cd /opt/stacks/fliperama-next
novo() { docker compose -p fliperama -f compose.yaml -f compose.prod.yaml "$@"; }
antigo() { (cd /opt/stacks/fliperama && docker compose -p fliperama -f compose.yaml -f compose.prod.yaml "$@"); }
vest_antigo() { (cd /opt/stacks/vestiario/games/vestiario && docker compose -p vestiario -f compose.yaml -f compose.prod.yaml "$@"); }
docker network inspect beammp-manager_default --format '{{.Name}}'
novo config --quiet
novo build
docker pull python:3-alpine
```

Prepare uma cópia candidata do arquivo completo do Caddy substituindo somente os quatro blocos dos jogos pelos de [Caddyfile.fliperama](../Caddyfile.fliperama). Preserve os demais sites, opções globais e imports. Evite duplicar hosts. Valide o candidato com a mesma versão e os mesmos arquivos auxiliares do proxy. Não substitua o arquivo inteiro pelo fragmento. O Caddy continua ligado no stack atual.

## Migrar com um único escritor

1. Suspenda o tráfego dos quatro sites durante o corte, com resposta temporária 503 inclusive no webhook para permitir retentativas. Aguarde as requisições em andamento. Mantenha o Caddy ativo. Pare primeiro o receptor antigo, depois os jogos. Confira os volumes existentes **antes** de montá-los. A saída de `docker ps` abaixo deve estar vazia para cada volume.
2. Faça snapshots ou cópias privadas consistentes dos três volumes parados, incluindo sessões para a transição. Verifique a restauração e compare contagens e integridade. Restrinja acesso, criptografe e descarte cópias temporárias conforme a retenção. Não inclua sessões em backups de placar de longo prazo.
3. Crie três volumes vazios exclusivos. O exemplo assume os nomes padrão, UID/GID 1000 e uma instalação com os dois placares existentes. Ajuste aos mounts conferidos.

```bash
antigo stop fliperama
antigo stop piruckle
vest_antigo stop vestiario
for vol in hugatto_scores piruckle_data vestiario_scores; do
  docker volume inspect "$vol" --format '{{.Name}}'
  test -z "$(docker ps -q --filter volume="$vol")"
done
# Pare aqui até concluir e conferir os backups.
volume_novo() {
  if docker volume inspect "$1" >/dev/null 2>&1; then return 1; fi
  docker volume create "$1"
  docker run --rm --network none -v "$1:/dest" python:3-alpine chown 1000:1000 /dest
}
volume_novo fliperama_bot
volume_novo fliperama_hugatto
volume_novo fliperama_tabelinha
docker run --rm --network none --user 1000:1000 -v "$PWD/tools/migrate.py:/migrate.py:ro" \
  -v hugatto_scores:/volumes/shared:ro -v fliperama_bot:/volumes/bot \
  -v fliperama_hugatto:/volumes/hugatto -v fliperama_tabelinha:/volumes/tabelinha \
  python:3-alpine python /migrate.py split
```

4. Confira as contagens dos dois placares, tickets por escopo e recibos antes de iniciar. Preserve `hugatto_scores` intacto. Mantenha o serviço órfão `fliperama` e o antigo projeto `vestiario` parados, inclusive em atualizações automáticas. Não use `--remove-orphans` durante a transição. Suba os jogos e depois o bot.

```bash
novo up -d --wait hugatto tabelinha piruckle vestiario
novo up -d --wait bot
novo ps
for service in bot hugatto tabelinha piruckle vestiario; do
  docker exec beammp-caddy wget -qO- "http://$service:8080/healthz"
done
novo exec -T bot node tools/telegram-webhook.js info
```

5. Com autorização para o Caddy, instale o candidato no arquivo montado preservando o bind mount. Valide antes de recarregar. Em caso de erro restaure a cópia e siga a reversão. Ajuste o caminho interno ao mount inspecionado.

```sh
docker exec beammp-caddy caddy validate --config /etc/caddy/Caddyfile
docker exec beammp-caddy caddy reload --config /etc/caddy/Caddyfile
```

6. Confira TLS, `/healthz` nos quatro hosts, `/`, `/telegram`, `/api/scores` e `/games/hugatto/` no Hugatto, `/games/frisbee/` no Hugatto, raiz e `/mensagens.json` na Tabelinha, `/games/piruckle/telegram` e `/games/vestiario/` em seus hosts. Exija 404 nas APIs internas e no webhook dos outros domínios. Um POST sem segredo no webhook do Hugatto deve retornar 403. Confira [o webhook](telegram.md#registrar-e-conferir-o-webhook), os rankings, a coleta e as sessões anteriores. Libere tráfego e, quando autorizado, teste comandos, cartões e reabertura pelo Telegram real. Registre a nova pasta como diretório operacional. Desative os lançadores antigos.

## Reversão

Volte à manutenção com 503. Pare `novo stop bot`, depois `novo stop hugatto tabelinha piruckle vestiario`. Confira que os cinco volumes ficaram sem escritores. Faça snapshots privados antes de reverter. Piruckle e Vestiário podem retomar os próprios volumes com as versões antigas compatíveis. Não reverta dados novos silenciosamente.

Se nenhum dado mudou, pode reutilizar `hugatto_scores`. Se os serviços já processaram tráfego, recomponha o banco compartilhado em um **sexto volume novo**. O modo `merge` lê os placares e sessões atuais e reúne os recibos por bot e ID. Assim não reativa códigos já usados. Use as funções e o diretório da etapa anterior.

```bash
volume_novo fliperama_retorno
docker run --rm --network none --user 1000:1000 -v "$PWD/tools/migrate.py:/migrate.py:ro" \
  -v fliperama_retorno:/volumes/shared -v fliperama_bot:/volumes/bot:ro \
  -v fliperama_hugatto:/volumes/hugatto:ro -v fliperama_tabelinha:/volumes/tabelinha:ro \
  python:3-alpine python /migrate.py merge
```

Confira integridade e contagens. No `.env` **antigo**, defina `FLIPERAMA_DATA_VOLUME=fliperama_retorno` se usou o merge. Restaure as tags antigas, inclusive a do Piruckle. Execute `vest_antigo up -d --no-build --wait vestiario`, `antigo up -d --no-build --wait piruckle` e `antigo up -d --no-build --wait fliperama`. Restaure o Caddyfile completo anterior, valide e recarregue como acima. Confirme hosts, webhook, sessões e rankings antes de liberar tráfego. Preserve todos os volumes até a conferência final. Não use `down -v` em produção. DNS, webhook e BotFather continuam iguais.
