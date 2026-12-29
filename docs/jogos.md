# Adicionar um jogo ou Mini App

Para descrever uma partida e pedir a implementação completa, use o [prompt de novo jogo](prompt-novo-jogo.md).

## Escolher a integração

Todo jogo novo deve rodar em seu próprio container no projeto Compose `fliperama`, integrado ao bot e ao webhook compartilhados. Adicione obrigatoriamente o nome de domínio do jogo ao mapa de DNS do stack Terraform e inclua o bloco correspondente na configuração versionada do Caddy. Confira que o domínio, a rota e o nome do serviço no Compose correspondem.

O serviço [bot](../server/server.js) recebe o webhook e [encaminha](../server/telegram.js) pelo comando ou nome curto.

| Exemplo | Quando seguir | Onde conferir |
| --- | --- | --- |
| [Hugatto](../games/hugatto/README.md) | Web e Telegram no mesmo caminho, com placar compartilhado | [Módulo](../games/hugatto/index.js) e [sessão](../games/hugatto/telegram.js). Preserve os caminhos legados apenas para o Hugatto. |
| [Tabelinha](../games/frisbee/README.md) | Raiz do domínio próprio, com partidas web e recordes autenticados | [Módulo](../games/frisbee/index.js) com `hostname` e [Caddyfile.fliperama](../Caddyfile.fliperama). O proxy preserva `Host` e bloqueia o webhook no domínio do jogo. |
| [Piruckle](../games/piruckle/README.md) | Dependências nativas e dados isolados, com a Bot API no serviço `bot` | [Compose da raiz](../compose.yaml), [Dockerfile próprio](../games/piruckle/Dockerfile) com contexto na raiz e [adaptador](../server/piruckle.js). A API interna usa um segredo próprio. O jogo fica fora de `TELEGRAM_REMOTE_GAMES`. |
| [Vestiário](../games/vestiario/README.md) | O serviço do jogo recebe o update e responde ao Telegram | [Compose da raiz](../compose.yaml) com o [Dockerfile da raiz](../Dockerfile) e [servidor próprio](../games/vestiario/server.js). O webhook encaminha via `TELEGRAM_REMOTE_GAMES`. Comando e nome curto coincidem. |

Para a imagem compartilhada, confira se o [filtro do build](../.dockerignore) inclui os arquivos necessários e exclui originais, gravações, testes e dados privados. O Piruckle tem [filtro próprio](../games/piruckle/Dockerfile.dockerignore). Preserve o usuário `node`, a raiz somente leitura, `/data` gravável e a verificação de `/healthz` na porta interna `8080`. Use o [ensaio local isolado](publicacao.md#ensaio-local-isolado).

## Adicionar o serviço

1. Escolha um identificador único, como `meu-jogo`, e crie `games/meu-jogo/`. Guarde a interface e os assets em `public/` e mantenha handlers HTTP, testes e documentação do jogo na mesma pasta.
2. Exporte o jogo em `index.js` com `id` e `create({ mount, env, dataDir, config, store })`. Importe o módulo e inclua-o no [registro](../server/games.js). O servidor monta a interface em `/games/meu-jogo/` e entrega o restante do caminho para o handler do jogo. Use URLs relativas para os assets e as chamadas à API do jogo.
3. No [Compose](../compose.yaml), herde `<<: *service` para manter o build da raiz, rede, saúde, limites e proteções. Use `FLIPERAMA_SERVICE=meu-jogo` para carregar o módulo registrado. Se precisar de dependências próprias, sobrescreva `build` com contexto na raiz como no Piruckle. Declare as variáveis em [.env.example](../.env.example) sem segredos e dê ao jogo um volume exclusivo em `/data`. Adicione uma porta de loopback livre no [override local](../compose.override.yaml) e rede externa do proxy e volume externo na [produção](../compose.prod.yaml), sem publicar portas no host. Para o encaminhamento autenticado, adicione `meu_jogo=http://meu-jogo:8080` aos destinos do bot, com comando e nome curto iguais. Preserve os destinos anteriores. Para um adaptador como o Piruckle, use um segredo exclusivo.
4. Adicione `meu-jogo` ao [mapa DNS](../infra/terraform/dns/main.tf) e o host `meu-jogo.dibre.fun` ao [Caddy](../Caddyfile.fliperama), com upstream `meu-jogo:8080`. Libere apenas as rotas públicas e `/healthz`. Bloqueie webhooks e APIs internas. Confira `Host` e teste domínio, serviço e rota no [ensaio](../tests/compose/run.js). Valide o [plano Terraform](../infra/terraform/dns/README.md) antes de qualquer publicação. Só altere produção, DNS, Caddy ativo, webhook e BotFather com autorização explícita.
5. Configure a entrada `telegram` no retorno de `create` conforme o tipo abaixo. Use um comando único em minúsculas, com até 32 letras ASCII, números ou sublinhados. Inclua-o na [lista de comandos](telegram.md#comandos). Antes de aplicar `/setcommands` com autorização, confira a lista ativa no BotFather para preservar todas as entradas.
6. Adicione o jogo à tabela do [README do Fliperama](../README.md), [crie e rode os testes](prompt-novo-jogo.md#5-crie-e-execute-os-testes) e prepare a [publicação](publicacao.md). Sinalize cadastros e endereços pendentes.

O objeto retornado por `create` implementa `handle(req, res, path, prefix)` e, se necessário, `close()` para liberar recursos. Dentro de `handle`, a raiz do jogo é `/` e uma API como `/api/scores` pertence ao jogo. O [servidor de arquivos](../server/static.js) serve arquivos de uma raiz pública indicada pelo módulo. Guarde dados persistentes em um subdiretório próprio de `dataDir`, fora da raiz pública. O Hugatto tem [aliases e caminhos de dados legados](publicacao.md#inventário-e-destino).

## Integrar ao CI e ao deploy

O [CI](../.github/workflows/ci.yml) e a [release manual](../.github/workflows/release.yml) usam os serviços com `build` no Compose da raiz. A chave do serviço determina o caminho no GHCR e a entrada em `manifest.json`. Por exemplo, a pasta `games/frisbee/` corresponde ao serviço `tabelinha` e à imagem `ghcr.io/vcaldo/fliperama/tabelinha`. Reutilize [a descoberta de serviços](../tools/images.mjs) e [o deploy compartilhado](../tools/deploy.mjs). Evite listas paralelas de imagens e workflows por jogo.

O [ensaio](../tests/compose/run.js) mantém uma lista independente para detectar serviços ausentes. Em [destinations](../tests/compose/launch.js), associe o serviço à pasta real (`id`) e ao caminho público (`mount`, vazio na raiz do domínio). Os jogos atuais usam o nome do serviço como comando, nome curto e subdomínio. Se algum desses valores diferir, explicite o mapeamento e adapte os [testes do catálogo](../tests/launch.test.js). Confira o filtro de variáveis, os nomes de porta e volume, a substituição do host no Caddy de teste e os destinos internos da [Bot API simulada](../tests/compose/mock.mjs). Se o nome tiver hífen, confira a conversão para variáveis com sublinhado. Preserve o bloqueio de chamadas externas.

Para Games, o ensaio verifica a URL de `answerCallbackQuery` pelo Caddy local antes e depois do deploy por digest. Confira o HTML do jogo, os arquivos de entrada e a troca do código de sessão com a origem recebida. Para um Mini App, teste o link do botão de `sendMessage` e a página HTTPS de abertura configurada para o aplicativo separadamente. Links `t.me` são conferidos localmente contra o catálogo. A confirmação do cadastro ativo no BotFather e da abertura no cliente real é uma etapa externa.

O deploy exige que o manifesto e o Compose instalado tenham os mesmos serviços com build. Documente como preparar o volume externo, a configuração e o acesso de leitura ao novo pacote antes da primeira atualização. Para voltar a uma versão anterior à inclusão do jogo, registre os arquivos Compose compatíveis e o tratamento do serviço novo e de seus dados. Siga o [guia de deploy e reversão](publicacao.md#releases-e-deploy-manual).

## Gaming Platform

Registre o jogo com `/newgame` no BotFather. Associe o nome curto exato ao comando do bot e implemente `launch(from)`, que recebe quem tocou em **Jogar** e devolve a URL HTTPS de abertura. O bot faz o `sendGame` e encaminha o callback pelo nome curto. [Gaming Platform](https://core.telegram.org/bots/games)

```js
telegram: config && {
  command: 'meu_jogo',
  gameShortName: 'meu_jogo',
  launch: () => `https://meu-jogo.dibre.fun${mount}/`,
}
```

Se o jogo precisar de sessão, use [store.sessions(id)](../server/telegram-store.js). O [servidor da Tabelinha](../games/frisbee/index.js) emite um código válido por 90 segundos para quem tocou em **Jogar**. O [cliente](../games/frisbee/public/js/telegram.js) limpa o fragmento da URL e troca o código uma única vez por um cookie de 12 horas com `HttpOnly`, `Secure` e `SameSite=Strict`. Use nome próprio para o cookie e ajuste o caminho ao prefixo da API. A chamada sem identificador do Hugatto existe para preservar sessões anteriores à migração.

## Mini App

Registre um Mini App nomeado no BotFather com a URL HTTPS da sua interface. Use seu link direto no retorno do módulo. O bot envia um botão **Abrir** com esse link, inclusive em grupos. [Links diretos de Mini Apps](https://core.telegram.org/bots/webapps#direct-link-mini-apps)

```js
telegram: config && {
  command: 'meu_app',
  title: 'Meu App',
  miniAppUrl: `https://t.me/${config.username}/meuapp`,
}
```

Se o Mini App usar a identidade do jogador, valide os dados de inicialização em seu backend. Se exigir SDK ou incorporação no Telegram Web, configure a política de conteúdo nas respostas desse módulo e teste nos clientes a que ele se destina. [Integração de Mini Apps](https://core.telegram.org/bots/webapps#initializing-mini-apps)
