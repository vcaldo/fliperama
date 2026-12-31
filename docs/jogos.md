# Adicionar um jogo ou Mini App

Para descrever uma partida e pedir a implementação completa, use o [prompt de novo jogo](prompt-novo-jogo.md).

## Acesso obrigatório

Em produção, valide a sessão iniciada pelo Telegram antes de liberar o HTML da partida e antes de cada ação, inclusive gravações e comandos por WebSocket. Use [gameAccess](../server/access.js) como na [Tabelinha](../games/frisbee/index.js). Guarde o HTML da partida em `games/<id>/game.html`, fora de `public/`. Em `public/index.html`, siga a [entrada do Hugatto](../games/hugatto/public/index.html) com o nome do jogo, **Abra este jogo pelo Telegram** e **Abrir no Telegram** apontando para o jogo no bot. Essa página também é verificada por hash no deploy. Sirva [JS](../server/public/js/access.js) e [CSS](../server/public/js/access.css) compartilhados em todos os caminhos de entrada, inclusive os legados.

Com `npm start` e `make dev-up`, abra a [URL local](../README.md#executar-localmente) em um navegador comum e jogue como `dev`, sem credenciais, cliente ou chamadas ao Telegram. Preserve a identidade fixa definida pelo servidor. Use o diretório de desenvolvimento e um volume local exclusivo. Se o jogo tiver placar, complete a partida e confira o registro normal. Cubra os dois modos com testes de servidor e navegador.

## Escolher a integração

Todo jogo novo deve rodar em seu próprio container no projeto Compose `fliperama`, integrado ao bot e ao webhook compartilhados. Adicione obrigatoriamente o nome de domínio do jogo ao mapa de DNS do stack Terraform e inclua o bloco correspondente na configuração versionada do Caddy. Confira que o domínio, a rota e o nome do serviço no Compose correspondem.

O serviço [bot](../server/server.js) recebe `POST https://bot.fliperama.fun/api/telegram/webhook` e [encaminha](../server/telegram.js) pelo comando ou nome curto. Reserve `bot` para esse serviço e `apex` para a raiz no mapa DNS. Os hosts dos jogos devem devolver 404 nessa rota, inclusive para pedidos com o segredo correto. Mantenha o cadastro do webhook ao integrar jogos.

| Exemplo | Quando seguir | Onde conferir |
| --- | --- | --- |
| [Hugatto](../games/hugatto/README.md) | Compatibilidade com endereços e placar anteriores | [Módulo](../games/hugatto/index.js) e [sessão](../games/hugatto/telegram.js). Mantenha os atalhos do Hugatto na raiz do servidor compartilhado. |
| [Tabelinha](../games/frisbee/README.md) | Raiz do domínio próprio, com partidas e recordes autenticados | [Módulo](../games/frisbee/index.js) com `hosts` e [Caddyfile.fliperama](../Caddyfile.fliperama). O proxy preserva `Host` e bloqueia o webhook no domínio do jogo. |
| [Piruckle](../games/piruckle/README.md) | Dependências nativas e dados isolados, com a Bot API no serviço `bot` | [Compose da raiz](../compose.yaml), [Dockerfile próprio](../games/piruckle/Dockerfile) com contexto na raiz e [adaptador](../server/piruckle.js). A API interna usa um segredo próprio. O jogo fica fora de `TELEGRAM_REMOTE_GAMES`. |
| [Vestiário](../games/vestiario/README.md) | O serviço do jogo recebe o update e responde ao Telegram | [Compose da raiz](../compose.yaml) com o [Dockerfile da raiz](../Dockerfile) e [servidor próprio](../games/vestiario/server.js). O webhook encaminha via `TELEGRAM_REMOTE_GAMES`. Comando e nome curto coincidem. |

Para a imagem compartilhada, confira se o [filtro do build](../.dockerignore) inclui os arquivos necessários e exclui originais, gravações, testes e dados privados. O Piruckle tem [filtro próprio](../games/piruckle/Dockerfile.dockerignore). Preserve o usuário `node`, a raiz somente leitura, `/data` gravável e a verificação de `/healthz` na porta interna `8080`. Use o [ensaio local isolado](publicacao.md#ensaio-local-isolado).

## Adicionar o serviço

1. Escolha um identificador único, como `meu-jogo`, e crie `games/meu-jogo/`. Guarde a entrada e os assets em `public/` e mantenha handlers HTTP, testes e documentação do jogo na mesma pasta.
2. Exporte o jogo em `index.js` com `id`, `title` e `create({ mount, env, dataDir, config, store })`. Importe o módulo e inclua-o no [registro](../server/games.js). Se precisar de um serviço separado, inclua também a versão local no [registro de desenvolvimento](../server/server.js). O servidor monta a interface em `/games/meu-jogo/` e entrega o restante do caminho para o handler do jogo. Use URLs relativas para os assets e as chamadas à API do jogo.
3. No [Compose](../compose.yaml), herde `<<: *service`, preserve o build e use `FLIPERAMA_SERVICE=meu-jogo` para carregar o módulo registrado. Para dependências próprias, siga o Piruckle com contexto na raiz. Declare `MEU_JOGO_ORIGIN=https://meu-jogo.fliperama.fun` no Compose e em [.env.example](../.env.example). Monte `meu-jogo:/data` com nome exclusivo e declare o volume externo em [produção](../compose.prod.yaml). Use a rede padrão do projeto. Só o Caddy publica portas. Reserve uma porta de loopback no [override local](../compose.override.yaml). Acrescente `meu_jogo=http://meu-jogo:8080` ao trecho fixo dos destinos no bot, preservando todos os anteriores e a substituição de `TELEGRAM_REMOTE_GAMES`. Para um adaptador próprio, ajuste também as validações do [plano](../infra/terraform/dns/topology.mjs) e do [servidor](../infra/terraform/dns/rollout.py).
4. No [mapa DNS](../infra/terraform/dns/main.tf), adicione somente a `local.games` a entrada `meu-jogo = { name = "meu-jogo", service = "meu-jogo", path = "/games/meu-jogo/telegram" }`. Para abrir na raiz use `path = "/"`. Inclua o bloco `meu-jogo.fliperama.fun` no [Caddy](../Caddyfile.fliperama), com upstream `meu-jogo:8080`. Preserve `Host`, libere as rotas públicas e `/healthz` e devolva 404 para webhooks e APIs internas. Teste os dois arquivos no [ensaio](../tests/compose/run.js). Confira a [zona e o estado](../infra/terraform/dns/README.md). Só altere produção, DNS, Caddy ativo, webhook e BotFather com autorização explícita.
5. Configure a entrada `telegram` no retorno de `create` conforme o tipo abaixo. Use um comando único em minúsculas, com até 32 letras ASCII, números ou sublinhados. Inclua-o na [lista de comandos](telegram.md#comandos). Antes de aplicar `/setcommands` com autorização, confira a lista ativa no BotFather para preservar todas as entradas.
6. Adicione o jogo à tabela do [README do Fliperama](../README.md), [crie e rode os testes](prompt-novo-jogo.md#5-crie-e-execute-os-testes) e prepare a [publicação](publicacao.md). Sinalize cadastros e endereços pendentes.

O objeto retornado por `create` implementa `handle(req, res, path, prefix)` e, se necessário, `close()` para liberar recursos. Dentro de `handle`, a raiz do jogo é `/` e uma API como `/api/scores` pertence ao jogo. O [servidor de arquivos](../server/static.js) serve arquivos de uma raiz pública indicada pelo módulo. Guarde dados persistentes em um subdiretório próprio de `dataDir`, fora da raiz pública. O Hugatto tem [aliases e caminhos de dados legados](publicacao.md#inventário-e-destino).

## Verificar o serviço local

O [Makefile](../Makefile) executa `make dev-up` com todos os serviços de [compose.yaml](../compose.yaml) e [compose.override.yaml](../compose.override.yaml). Mantenha o jogo fora de perfis opcionais. Por exemplo, para `meu-jogo`, confira se a porta `8186` está livre no host e no override. Adicione estas entradas às seções existentes.

```yaml
# compose.yaml
services:
  meu-jogo:
    <<: *service
    environment:
      <<: *telegram
      FLIPERAMA_SERVICE: meu-jogo
      MEU_JOGO_ORIGIN: ${MEU_JOGO_ORIGIN:-https://meu-jogo.fliperama.fun}
    volumes: [meu-jogo:/data]
volumes:
  meu-jogo:
    name: ${MEU_JOGO_DATA_VOLUME:-fliperama_meu_jogo}
```

```yaml
# compose.override.yaml
services:
  meu-jogo:
    environment: *dev
    labels:
      fliperama.title: Meu Jogo
      fliperama.path: /games/meu-jogo/
    ports:
      - "127.0.0.1:${MEU_JOGO_PORT:-8186}:8080"
volumes:
  meu-jogo:
    name: ${COMPOSE_PROJECT_NAME}_dev_meu_jogo
```

Registre `MEU_JOGO_DATA_VOLUME=fliperama_meu_jogo` em [.env.example](../.env.example). O ensaio usa `MEU_JOGO_PORT=0` para alocar uma porta aleatória e substitui `MEU_JOGO_DATA_VOLUME` por um nome exclusivo. No override, `*dev` ativa o modo local. Os rótulos `fliperama.title` e `fliperama.path` permitem a `make dev-up` imprimir o nome e a URL com a porta efetivamente publicada. O Compose de produção usa `FLIPERAMA_DEV=0`.

Execute estes comandos na raiz do repositório com o Docker local e sem credenciais reais.

```sh
make dev-up
make dev-status
curl -fsS http://127.0.0.1:8186/healthz
curl -fsS http://127.0.0.1:8186/games/meu-jogo/
make dev-logs SERVICE=meu-jogo
```

Confira `healthy`, a porta em loopback, HTTP 200 com `{"ok":true}` e o HTML do jogo certo. Abra a URL impressa e confirme a identidade `dev` também com `npm start` em `http://127.0.0.1:4173/games/meu-jogo/`. Saia dos logs com Ctrl+C e rode `make dev-down`. Documente no README da raiz e no do jogo os endereços locais, a entrada em produção sem sessão e como validar a partida com a Bot API simulada.

No [ensaio isolado](publicacao.md#ensaio-local-isolado), cubra também a rota local do jogo em `verifyDev`. Rode `node tests/compose/run.js` e confirme que os dados reaparecem após `make dev-down` e a recriação dos serviços.

## Integrar ao CI e ao deploy

O [CI](../.github/workflows/ci.yml) e a [release manual](../.github/workflows/release.yml) usam os serviços com `build` no Compose da raiz. A chave do serviço determina o caminho no GHCR e a entrada em `manifest.json`. Por exemplo, a pasta `games/frisbee/` corresponde ao serviço `tabelinha` e à imagem `ghcr.io/vcaldo/fliperama/tabelinha`. Reutilize [a descoberta de serviços](../tools/images.mjs) e [a seleção de release pelo Terraform](../infra/terraform/dns/release.mjs). Evite listas paralelas de imagens e workflows por jogo.

O [ensaio](../tests/compose/run.js) mantém uma lista independente para detectar serviços ausentes. Em [destinations](../tests/compose/launch.js), associe o serviço à pasta real (`id`) e ao caminho público (`mount`, vazio na raiz do domínio). Os jogos atuais usam o nome do serviço como comando, nome curto e subdomínio. Se algum desses valores diferir, explicite o mapeamento e adapte os [testes do catálogo](../tests/launch.test.js). Confira o filtro de variáveis, os nomes de porta e volume, a substituição do host no Caddy de teste e os destinos internos da [Bot API simulada](../tests/compose/mock.mjs). Se o nome tiver hífen, confira a conversão para variáveis com sublinhado. Preserve o bloqueio de chamadas externas.

Para Games, o ensaio verifica a URL de `answerCallbackQuery` pelo Caddy local antes e depois do deploy por digest. Confira a entrada pública, a troca do código com a origem recebida e, com o cookie, o HTML da partida e seus arquivos. Para um Mini App, teste o link do botão de `sendMessage` e a página HTTPS de abertura configurada para o aplicativo separadamente. Links `t.me` são conferidos localmente contra o catálogo. A confirmação do cadastro ativo no BotFather e da abertura no cliente real é uma etapa externa.

Depois dos jobs `tests` e `compose` e do merge, aguarde `images` na `main`. Publique a release do SHA completo e confira o digest do novo pacote. Prepare o acesso de leitura e os segredos privados do serviço. Um plano com o jogo novo e uma release antiga deve falhar antes do SSH e do DNS. Com a revisão compatível, o `terraform apply` manual instala os arquivos desse SHA, prepara o volume externo, valida as rotas com a imagem por digest, publica o A e verifica o TLS. Siga o [guia de deploy e reversão](publicacao.md#releases-e-deploy-manual).

## Gaming Platform

Registre o jogo com `/newgame` no BotFather. Associe o nome curto exato ao comando do bot e implemente `launch(from)`, que recebe quem tocou em **Jogar** e devolve a URL HTTPS de abertura. O bot faz o `sendGame` e encaminha o callback pelo nome curto. [Gaming Platform](https://core.telegram.org/bots/games)

```js
telegram: config && {
  command: 'meu_jogo',
  gameShortName: 'meu_jogo',
  launch(from) {
    const code = store.sessions('meu-jogo').launch(from.id, telegramName(from))
    return `${env.MEU_JOGO_ORIGIN}${mount}/telegram#code=${code}`
  },
}
```

Importe `telegramName` de [server/telegram.js](../server/telegram.js) e use [store.sessions(id)](../server/telegram-store.js). O [servidor da Tabelinha](../games/frisbee/index.js) emite um código válido por 90 segundos para quem tocou em **Jogar**. O [cliente](../games/frisbee/public/js/telegram.js) limpa o fragmento da URL e troca o código uma única vez por um cookie de 12 horas com `HttpOnly`, `Secure` e `SameSite=Strict`. Use nome próprio para o cookie e ajuste o caminho ao prefixo da página e da API. A chamada sem identificador do Hugatto existe para preservar sessões anteriores à migração.

## Mini App

Registre um Mini App nomeado no BotFather com a URL HTTPS da sua interface. Use seu link direto no retorno do módulo. O bot envia um botão **Abrir** com esse link, inclusive em grupos. [Links diretos de Mini Apps](https://core.telegram.org/bots/webapps#direct-link-mini-apps)

```js
telegram: config && {
  command: 'meu_app',
  title: 'Meu App',
  miniAppUrl: `https://t.me/${config.username}/meuapp`,
}
```

Valide a assinatura e a idade dos dados de inicialização no servidor antes de criar a sessão do Mini App. Se exigir SDK ou incorporação no Telegram Web, configure a política de conteúdo nas respostas desse módulo e teste nos clientes a que ele se destina. [Integração de Mini Apps](https://core.telegram.org/bots/webapps#initializing-mini-apps)
