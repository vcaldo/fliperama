# Publicar o Fliperama

O servidor `172.233.108.136` executa o projeto `fliperama` com [Compose](../compose.yaml), [produção](../compose.prod.yaml) e [Caddy](../Caddyfile.fliperama) da revisão da release. Só o Caddy publica TCP 80 e 443. Os serviços de aplicação rodam como `node`, com raiz somente leitura, `/data` gravável e `GET /healthz` na rede interna, porta 8080. O proxy usa HTTP/1.1 e HTTP/2. Os volumes `fliperama_caddy_data` e `fliperama_caddy_config` persistem certificados e configuração.

**Produção, DNS, Caddy ativo, webhook e BotFather exigem autorização explícita.** Para transferir os dados entre servidores, siga o [roteiro de corte e retorno](corte.md). O bot usa `https://bot.fliperama.fun/api/telegram/webhook`. A primeira passagem da `v1.1.1` para a `v1.2.0` exige a [troca da URL no Telegram](telegram.md#trocar-a-url-registrada) após o apply. Para [reverter a troca](telegram.md#reverter-a-troca), restaure também o cadastro compatível. Atualizações normais preservam esse registro.

## Releases e deploy manual

GitHub Actions executa testes e publica imagens e releases. O único comando de publicação em produção é o `terraform apply` manual do operador. Antes do merge, exija `tests` e `compose` verdes no último commit do PR. No PR, `images` fica pulado.

### Publicar uma versão

1. Aguarde o job `images` do [CI](../.github/workflows/ci.yml) na `main`. PRs executam os testes. Cada push na `main` que passa nos testes publica `ghcr.io/vcaldo/fliperama/<serviço>:<sha>` para todos os serviços com `build` no Compose. O SHA tem 40 caracteres. Não há tag Docker `latest`.
2. Em **Actions → Publicar release → Run workflow**, escolha a branch `main`, uma versão inédita como `v1.2.3` e o SHA completo da execução do CI. Use o commit integrado, inclusive em merges por squash. Também é possível executar na raiz de uma cópia local com GitHub CLI autenticado.

   ```sh
   git fetch origin main
   gh workflow run release.yml --ref main -f version=v1.2.3 -f sha="$(git rev-parse origin/main)"
   ```

3. Para uma versão nova, deixe `tags_only` desmarcado. O [workflow manual](../.github/workflows/release.yml) confere o histórico da `main`, a tag Git e as imagens do Compose daquele commit. Se listar serviços pendentes, confira a execução do CI e as permissões dos pacotes antes de repetir. Essa falha ocorre antes da criação de qualquer tag.
4. O job `tags` verifica os destinos e adiciona a versão a cada imagem pelo digest. Assim, `ghcr.io/vcaldo/fliperama/hugatto:v1.2.3` e a tag do SHA completo identificam a mesma imagem. O workflow preserva tags que já têm o digest correto e interrompe se detectar uma versão apontando para outra imagem. Se houver falha parcial no GHCR, corrija a causa e repita com os mesmos dados. O job `release` só começa após a conferência de todos os digests.
5. Confira a tag no commit escolhido, as notas geradas e o anexo `manifest.json` na [página de releases](https://github.com/vcaldo/fliperama/releases). O manifesto contém `version`, `sha` e o mapa `images`, com uma referência `ghcr.io/vcaldo/fliperama/<serviço>@sha256:<64 hexadecimais>` por serviço. A release reutiliza as imagens do CI. Retenha os digests das versões que pretende reinstalar.

Apenas os jobs `images` do CI e `tags` da release têm escrita de pacotes, com leitura do repositório. Só o job `release` recebe escrita de conteúdo para a tag Git e a publicação. Para pacotes preexistentes, confira se o repositório tem acesso em **Manage Actions access**.

### Adicionar tags Docker a uma release existente

Em **Publicar release**, escolha `main`, informe a versão e o SHA do manifesto original e marque **Adicionar apenas as tags Docker de uma release já publicada**. O workflow exige uma release estável, confere o commit da tag Git e compara os digests do CI com o manifesto publicado. Só então adiciona as tags Docker ausentes. A tag Git, a release e o anexo original permanecem intactos.

Para a primeira release do Fliperama, o comando equivalente é

```sh
gh workflow run release.yml --ref main -f version=v1.0.0 \
  -f sha=babcb34a241f720bf472e19f75663adc4e2ee6d2 -F tags_only=true
```

### Preparar o servidor

No destino, verifique SSH por chave com host conhecido, Docker com Compose e `up --wait`, Python 3.11+, `curl`, `dig`, disco e TCP 80/443. O instalador usa a conta `admin` com acesso ao Docker. O host dispensa checkout, Node no sistema e pacotes npm.

```sh
sudo install -d -o admin -g admin -m 700 /opt/stacks/fliperama
cd /opt/stacks/fliperama
docker version
docker compose version
python3 --version
command -v curl dig
```

Prepare `/opt/stacks/fliperama/.env` privado (0600) fora do Git. Parta de [.env.example](../.env.example). Preserve os segredos, IDs de coleta, fuso, nomes curtos e origens corretos. As origens dos jogos vêm dos padrões de `compose.yaml` se omitidas. Não copie o `.env` do desenvolvedor nem inclua credenciais da Linode, GitHub ou GHCR no ambiente dos jogos. O servidor guarda uma cópia privada do ambiente por revisão para poder voltar à configuração compatível. Para corrigir uma revisão já preparada, ajuste também o `.env` privado dela e use o procedimento de reparo no [guia Terraform](../infra/terraform/dns/README.md#plano-e-apply).

Para pacotes privados, use um gerenciador de credenciais do Docker e conta com acesso de leitura e [`read:packages`](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry). No Bash do servidor, injete as variáveis pelo gerenciador e desligue o rastreamento.

```bash
set +x
printf '%s' "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin
unset GHCR_TOKEN
```

### Consultar e planejar com Make

Use o [Makefile](../Makefile) na raiz da cópia do operador, somente com autorização para produção. Instale GNU Make, Node.js 20.10+, Terraform 1.14.1 ou compatível, Git, OpenSSH e Docker com Compose **local**. Confira `docker context show`, a chave do host, o acesso SSH de `admin`, o backup e a leitura das imagens pelo servidor. Para repositório privado, forneça `GH_TOKEN` de leitura no ambiente do operador.

Proteja o diretório `~/.fliperama/dns/` e o `.env` da raiz para acesso exclusivo do operador (0700 no diretório, 0600 nos arquivos ou permissões equivalentes no Windows). Use o [estado existente](../infra/terraform/dns/README.md#zonas-e-estado) em `~/.fliperama/dns/terraform.tfstate`. Se faltar, recupere a cópia correta pelo canal privado. Nunca crie um estado vazio.

Coloque `LINODE_API_TOKEN` no `.env` local. O [comando](../tools/prod.mjs) lê só essa chave, sem executar o arquivo, e passa `LINODE_TOKEN` no ambiente de `terraform plan` e `terraform apply`. Mantenha segredos fora da linha de comando e das gravações. A consulta e o planejamento executam `terraform init -reconfigure` em `infra/terraform/dns`, com backend local apontando para esse estado, workspace `default` e lock de providers somente para leitura.

```sh
git fetch origin main --tags
make prod-status
make prod-plan
```

O Terraform seleciona a última release estável publicada no GitHub em cada plano. Para fixar uma versão, use `make prod-status VERSION=v1.2.3` e `make prod-plan VERSION=v1.2.3`.

- `prod-status` interpreta `terraform plan -detailed-exitcode`. Os códigos 0 (sem mudanças) e 2 (mudanças pendentes) concluem a consulta com sucesso. Em caso de diferenças, confira a release e os recursos listados, inclusive DNS. Erros interrompem o Make. O plano temporário da consulta é descartado e preserva a revisão anterior.
- `prod-plan` invalida a revisão anterior ao iniciar o planejamento, exibe `terraform show` e salva `~/.fliperama/dns/prod.tfplan` e seu comprovante `prod.tfplan.sha256`. Revise a tag, o SHA completo, os digests, os hashes dos arquivos e cada alteração de DNS. Não prossiga se houver exclusões de registros.

### Atualizar e verificar

Para a primeira migração, siga as [etapas de preparação e corte](corte.md). Para atualizações com dados compatíveis, após revisar o plano na mesma máquina e cópia do repositório, execute apenas o comando abaixo.

```sh
make prod-deploy
```

O comando exibe o plano salvo novamente. Digite **sim** para confirmar o `terraform apply` manual. Qualquer outra resposta cancela e mantém o plano. O deploy confere o hash após a confirmação e usa o arquivo revisado, com a versão e os digests já fixados. Não aceita `VERSION` nem consulta uma nova release. A tentativa de aplicação consome o plano.

Se o arquivo faltar, mudar ou for rejeitado, confira o estado e eventuais alterações parciais. Gere outro plano com `make prod-plan`, repita a versão se necessário e revise tudo antes de confirmar. Após o deploy, rode `make prod-status` com a mesma seleção. Sem nova release ou desvio, espere produção sem mudanças. O [guia do Terraform](../infra/terraform/dns/README.md#plano-e-apply) detalha os comandos diretos e a ordem de implantação.

O servidor retém os arquivos de `releases/<tag>-<sha>/`, inclusive `compose.yaml`, `compose.prod.yaml`, `Caddyfile.fliperama`, `release.json` e a sobreposição `images.json`. O diretório estável `proxy/` permite trocar o arquivo do Caddy por renomeação atômica. Confira o resultado no servidor sem imprimir o ambiente.

```bash
cd /opt/stacks/fliperama
readlink current
docker ps --filter label=com.docker.compose.project=fliperama -q |
  xargs -r docker inspect --format '{{.Name}} {{.Config.Image}} {{.State.Health.Status}}'
docker exec fliperama-caddy-1 caddy validate --config /etc/caddy/Caddyfile
docker exec fliperama-bot-1 node tools/telegram-webhook.js info
docker exec fliperama-bot-1 node tools/telegram-webhook.js piruckle
```

Exija na release do Submaré os sete serviços saudáveis, seis digests do manifesto e o digest versionado do proxy. Verifique [DNS, HTTPS e Telegram real](corte.md#verificação). Um `compose up` avulso perde a fixação das imagens. Não o use para atualizar o servidor.

### Reversão de versão

Se validação ou download falhar, corrija a causa e gere outro plano. Uma falha durante a troca dos serviços pode deixar imagens misturadas. Confirme digests reais e a revisão apontada por `current`. Se o TLS falhar após a troca, o instalador tenta restaurar o Caddyfile anterior e não avança o ponteiro. Os registros novos já criados podem precisar de correção. Revise novamente o plano. Não force um reload inválido.

Para versão compatível com os mesmos jogos, use um plano com a tag anterior e os bancos atuais. Se os dados mudaram de esquema, pare os escritores e reconcilie os dados antes de voltar. Não restaure uma cópia antiga sobre gravações novas.

```sh
make prod-plan VERSION=v1.2.3
# Revise o plano da versão anterior antes de confirmar.
make prod-deploy
make prod-status VERSION=v1.2.3
```

Se a versão escolhida não contiver um dos jogos solicitados, o plano falha antes do SSH. Para retirar um jogo adicionado depois, use um worktree da revisão compatível no **mesmo estado**. Preserve no mapa `local.records` a chave e o nome do A já publicado que será desativado, fora da lista `local.games` solicitada. Revise a manutenção desse host e pare apenas o serviço retirado, preservando seu volume. Não remova registros protegidos nem use `--remove-orphans`. Revise a reversão com o operador antes da janela. A release histórica `v1.0.0` antecede esta infraestrutura. Para o primeiro corte, [recupere a instalação preservada na origem](corte.md#reversão-entre-servidores).

## Ensaio local isolado

Execute na raiz com GNU Make, Docker local com Buildx, Compose com suporte a `!override`, Python 3.11+, curl e Terraform 1.7+. No Windows, use o WSL para a suíte Python e integre o WSL padrão ao mesmo Docker Desktop. Não aponte o Docker para um servidor remoto. Os [testes do Makefile](../tests/prod.test.js) do `npm test` usam um [Terraform simulado](../tests/terraform.mock.mjs), estado temporário e credenciais fictícias.

```sh
npm ci
npm test
npx playwright install chromium firefox webkit
npm run test:browser
python3 -B -m unittest discover -s tests -p '*.py'
docker context show
docker compose --env-file .env.example -f compose.yaml -f compose.override.yaml config --quiet
docker compose --env-file .env.example -f compose.yaml -f compose.prod.yaml config --quiet
node tests/compose/run.js
terraform -chdir=infra/terraform/dns fmt -check -recursive
terraform -chdir=infra/terraform/dns init -backend=false -lockfile=readonly -input=false
terraform -chdir=infra/terraform/dns validate
terraform -chdir=infra/terraform/dns test
```

O [ensaio](../tests/compose/run.js) usa projeto e volumes com UUID e portas aleatórias em loopback. Mudar só `-p` não isola volumes com `name`. Primeiro executa `make dev-up` sem credenciais, verifica `make dev-status`, `/healthz`, as URLs impressas, o HTML de cada partida e a identidade `dev` na porta local. Depois executa `make dev-down` e confirma que os arquivos de teste nos volumes persistem após a recriação. Remove os volumes temporários de desenvolvimento e monta outros para testar a configuração de produção com `FLIPERAMA_DEV=0`.

Com credenciais fictícias e a [Bot API simulada](../tests/compose/mock.mjs), o ensaio verifica os [destinos](../tests/compose/launch.js), comandos, callbacks, códigos de uso único, cookies, recibos, placares e desafios. Confere o HTML da entrada, as recusas sem sessão e, com a sessão, o HTML da partida, JS e CSS dos cinco jogos antes e depois do deploy por digest. O instalador compara o hash de `public/index.html`, a entrada pública de cada jogo.

O registro temporário compara as tags de SHA e de versão. A [simulação](../tests/compose/rehearse.py) executa o instalador da release com Caddy HTTP restrito a loopback, confere os digests dos containers e repete a instalação sem recriá-los. Exercita também os aliases, o bloqueio de APIs e a separação e reunião dos bancos antigos. [Testes de release](../tests/release.test.js), [falhas](../tests/test_rollout.py) e [transferência](../tests/test_volumes.py) cobrem incompatibilidades e reversão. Não há DNS público, emissão ACME, envio ao Telegram real nem publicação no GitHub durante o ensaio.

## Inventário e destino

O Submaré entra com volume externo próprio `fliperama_submare` (`SUBMARE_DATA_VOLUME`), com `submare/scores.sqlite` e `telegram.sqlite` em `/data`. Confira a preparação desse volume na primeira publicação. Preserve-o separadamente na reversão. A versão escolhida precisa conter o serviço e sua rota antes de o plano autorizar a criação do registro DNS.

No corte original entre hosts os cinco volumes já estavam separados. Os caminhos abaixo são relativos a `/data`. Confirme os mounts ativos na origem. Cada serviço é o único escritor de seu volume.

| Serviço | Volume | Arquivos SQLite e conteúdo |
| --- | --- | --- |
| `bot` | `fliperama_bot` | `telegram.sqlite` com recibos do webhook |
| `hugatto` | `fliperama_hugatto` | `scores.sqlite` e `telegram.sqlite` com placar, sessões e recibos |
| `tabelinha` | `fliperama_tabelinha` | `frisbee/scores.sqlite` e `telegram.sqlite` com recordes e sessões |
| `piruckle` | `piruckle_data` | `piruckle.sqlite` com mensagens, palavras, desafios, tentativas e resultados, além de `telegram.sqlite` |
| `vestiario` | `vestiario_scores` | `vestiario/scores.sqlite` com partidas e `telegram.sqlite` |

O [utilitário de volumes](../tools/volumes.py) usa os nomes conferidos acima. Copia também arquivos auxiliares, compara SHA-256, tabelas, contagens, chaves estrangeiras e `integrity_check` nos nove bancos. A saída da auditoria mostra apenas um resumo. O [migrador histórico](../tools/migrate.py) serve para o antigo `hugatto_scores` compartilhado. Não faça `split` nem `merge` entre os cinco volumes do corte. Mantenha dados pessoais, sessões e mensagens fora do Git, do CI e das gravações.
