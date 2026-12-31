# Fliperama

Para jogar em produção, abra o [@fliperamagamesbot](https://t.me/fliperamagamesbot), envie o comando e toque em **Jogar**. Em grupos, inclua o nome do bot, como em `/piruckle@fliperamagamesbot`. A partida usa a conta de quem tocou no cartão.

| Jogo | Comando no Telegram | Abrir no bot |
| --- | --- | --- |
| [Hugatto](games/hugatto/README.md) | `/hugatto` | [Jogar Hugatto](https://t.me/fliperamagamesbot?game=hugatto) |
| [Um Dia no Vestiário](games/vestiario/README.md) | `/vestiario` | [Jogar Um Dia no Vestiário](https://t.me/fliperamagamesbot?game=vestiario) |
| [Piruckle](games/piruckle/README.md) | `/piruckle` | [Jogar Piruckle](https://t.me/fliperamagamesbot?game=piruckle) |
| [Tabelinha no Telegram com Bobeto e Rotário](games/frisbee/README.md) | `/tabelinha` | [Jogar Tabelinha](https://t.me/fliperamagamesbot?game=tabelinha) |
| [Submaré](games/submare/README.md) | `/submare` | [Jogar Submaré](https://t.me/fliperamagamesbot?game=submare) (cadastro proposto) |

Sem sessão válida, os endereços atuais e antigos mostram **Abra este jogo pelo Telegram** e o botão **Abrir no Telegram**. O servidor valida a sessão antes de entregar a partida e aceitar ações. O cookie pode ser usado por 12 horas. Ele comprova a sessão iniciada pelo cartão, mas não identifica o aplicativo que a está usando. Se expirar, toque novamente em **Jogar**.

[fliperama.fun](https://fliperama.fun/) leva ao bot. O Telegram envia os comandos e os toques em **Jogar** ao [webhook único](docs/telegram.md) em `bot.fliperama.fun`. Os cartões abrem os jogos em `hugatto.fliperama.fun`, `tabelinha.fliperama.fun`, `piruckle.fliperama.fun` e `vestiario.fliperama.fun`. Os quatro endereços em `dibre.fun` continuam atendendo links e sessões antigos. No domínio novo, toque de novo em **Jogar** para obter o cookie desse host.

O Submaré já roda localmente. O domínio `submare.fliperama.fun` e o cartão do bot aguardam publicação e cadastro.

## Criar um jogo

Copie o [prompt para criar um jogo no Fliperama](docs/prompt-novo-jogo.md) e preencha só **Ideia do jogo**. Se estiver trabalhando neste repositório, também pode citar o arquivo e descrever a partida na própria mensagem.

> Use `docs/prompt-novo-jogo.md` para criar **Vaga-lume**. Vejo cinco lanternas piscarem em sequência. Toco nelas na mesma ordem e cada acerto reacende uma lanterna. A cada rodada a sequência ganha um passo. Se eu errar, vejo quantas rodadas completei e posso tentar de novo.

## Executar localmente

Escolha Docker ou Node.js. Os dois modos abrem os cinco jogos como **dev**, sem login, edição de nome, credenciais ou chamadas ao Telegram. Termine uma partida e consulte o ranking para conferir o registro. No Vestiário, use **Jogar offline**. O Piruckle gera um desafio diário fictício e mantém as tentativas e o resultado do dia.

| Jogo | `make dev-up` | `npm start` |
| --- | --- | --- |
| Hugatto | [http://127.0.0.1:8181/games/hugatto/](http://127.0.0.1:8181/games/hugatto/) | [http://127.0.0.1:4173/games/hugatto/](http://127.0.0.1:4173/games/hugatto/) |
| Um Dia no Vestiário | [http://127.0.0.1:8183/games/vestiario/](http://127.0.0.1:8183/games/vestiario/) | [http://127.0.0.1:4173/games/vestiario/](http://127.0.0.1:4173/games/vestiario/) |
| Piruckle | [http://127.0.0.1:8182/games/piruckle/](http://127.0.0.1:8182/games/piruckle/) | [http://127.0.0.1:4173/games/piruckle/](http://127.0.0.1:4173/games/piruckle/) |
| Tabelinha | [http://127.0.0.1:8184/games/frisbee/](http://127.0.0.1:8184/games/frisbee/) | [http://127.0.0.1:4173/games/frisbee/](http://127.0.0.1:4173/games/frisbee/) |
| Submaré | [http://127.0.0.1:8185/games/submare/](http://127.0.0.1:8185/games/submare/) | [http://127.0.0.1:4173/games/submare/](http://127.0.0.1:4173/games/submare/) |

No [Submaré](games/submare/README.md), espere o tanque encher, pilote com as setas ou o direcional e segure espaço ou o botão de tiro. Recolha seis mergulhadoras e suba com oxigênio para ganhar o bônus. Confira [a saúde do serviço](http://127.0.0.1:8185/healthz) e o resultado no ranking após a partida. A entrada de produção sem sessão pede o cartão do Telegram.

[Submaré — O Resgate das Asiáticas](games/submare/README.md) · [Abertura](games/submare/docs/abertura.gif) · [Partida](games/submare/docs/demo.mp4) · [Resgate](games/submare/docs/resgate.gif) · [Antes e depois](games/submare/docs/comparacao.mp4) · [Capturas](games/submare/docs/capturas/)

Para gravar com a identidade local `dev`, instale as dependências com `npm ci`, o Chromium com `npx playwright install chromium` e o FFmpeg com libx264. Execute `node games/submare/docs/capturas.mjs` e `node games/submare/docs/demo.mjs`. O [guia de arte](games/submare/docs/artes.md) explica como exportar os sprites, a capa e a comparação histórica.

### Bot e todos os jogos com Docker

Instale GNU Make e Docker com Buildx e Compose com suporte a `--wait`. Confira com `docker context show` que o Docker é local. Na raiz do projeto, rode `make dev-up`. O comando usa [compose.yaml](compose.yaml) e [compose.override.yaml](compose.override.yaml) com [.env.example](.env.example). Não é preciso criar `.env` nem configurar o Telegram. Variáveis exportadas no terminal têm precedência, então deixe credenciais reais fora desse ambiente.

| Comando | O que faz |
| --- | --- |
| `make dev-up` | Constrói e sobe todos os serviços em segundo plano e aguarda os testes de saúde. Imprime o nome e a URL de cada jogo com a porta publicada. Repita após alterar o código. |
| `make dev-status` | Mostra estado, saúde e portas, inclusive de contêineres parados, e lista os links dos jogos em execução. |
| `make dev-logs` | Acompanha todos os logs. Use Ctrl+C para sair. |
| `make dev-logs SERVICE=piruckle` | Acompanha só o serviço indicado pelo nome no Compose. |
| `make dev-down` | Remove os contêineres e a rede local. Preserva o volume de cada serviço para a próxima execução. |

As portas escutam apenas em `127.0.0.1`. Cada serviço responde a `GET /healthz` com HTTP 200 e `{"ok":true}`. Se uma porta estiver ocupada, defina a variável correspondente no terminal, por exemplo `make dev-up PIRUCKLE_PORT=9182`. Confira a porta publicada com `make dev-status`.

O [bot local](http://127.0.0.1:8180/healthz) sobe com o webhook desativado. O override define `FLIPERAMA_DEV=1` e `NODE_ENV=development`. Os volumes `<projeto>_dev_<serviço>` são distintos dos volumes de produção. `make dev-down` mantém os resultados.

Para validar as sessões, siga os pré-requisitos do [ensaio local isolado](docs/publicacao.md#ensaio-local-isolado) e rode `node tests/compose/run.js` na raiz. Ele usa portas e volumes temporários e uma [Bot API simulada](tests/compose/mock.mjs) para testar o comando, o toque em **Jogar**, a página de destino e a troca do código por cookie em cada jogo. Não há contato com o Telegram real.

Antes de atualizar uma instalação existente, siga a [migração](docs/publicacao.md#inventário-e-destino). Mudar só o nome do projeto não isola os volumes nomeados.

### Servidor web com Node.js

Use Node.js 20.10 ou superior e npm.

```sh
npm ci
npm start
```

O script `npm start` usa `node server/server.js --dev`. A escuta padrão é `127.0.0.1:4173`. Ajuste `HOST` e `PORT` se necessário. Os dados ficam em `data/dev/` ou no subdiretório `dev/` de `FLIPERAMA_DATA_DIR`.

Para testar o bloqueio, inicie `node server/server.js` sem `--dev` e sem `FLIPERAMA_DEV` e abra o Hugatto. Para os cinco jogos, use o ensaio isolado. O Compose de produção define `FLIPERAMA_DEV=0` e as imagens usam `NODE_ENV=production`, que impede o modo local mesmo se a opção for solicitada. Veja o [guia do Telegram](docs/telegram.md).

## Releases e deploy

O CI publica os builds da `main` aprovada no GHCR com o SHA completo. Execute **Publicar release** no GitHub Actions com a versão e esse SHA. A release vincula as mesmas imagens aos digests de `manifest.json`. O GitHub não acessa produção.

No computador do operador, use [o estado Terraform existente](infra/terraform/dns/README.md). O `terraform apply` manual instala o bot, cada jogo com seu volume e o Caddy do projeto `fliperama` em `172.233.108.136`. Só o proxy publica portas.

Consulte as mudanças com `make prod-status`, revise o plano de `make prod-plan` e confirme a aplicação com `make prod-deploy`. Sem versão, o plano fixa a última release estável. Use `VERSION=v1.2.3` na consulta e no planejamento para instalar ou reverter uma versão compatível. Veja os [pré-requisitos e comandos](docs/publicacao.md#consultar-e-planejar-com-make).

## Estrutura

| Caminho | Responsabilidade |
| --- | --- |
| [server/](server/) | Servidor HTTP, registro de jogos, webhook e cliente da Bot API |
| [games/](games/) | Uma pasta por jogo, com interface, assets, código de servidor, testes e documentação |
| [tools/telegram-webhook.js](tools/telegram-webhook.js) | Registrar e consultar o webhook compartilhado |
| [docs/](docs/) | Guias para adicionar jogos, configurar o bot e publicar o Fliperama |

Os jogos usam caminhos sob `/games/<id>/`. O bot recebe os comandos e callbacks em um único webhook. Ele repassa comandos e callbacks ao Hugatto, à Tabelinha, ao Submaré e ao [Vestiário](games/vestiario/docs/publicacao.md) e usa a API interna do [Piruckle](games/piruckle/README.md). Cada novo jogo exige um container no projeto `fliperama`, uma entrada no [Terraform de DNS](infra/terraform/dns/README.md) e um bloco no [Caddy](Caddyfile.fliperama). Consulte o [guia para adicionar um jogo ou Mini App](docs/jogos.md) e o [guia de publicação e migração](docs/publicacao.md).

## Testes

Instale GNU Make para os testes dos comandos locais e de produção. Confira os pré-requisitos do [ensaio isolado](docs/publicacao.md#ensaio-local-isolado) para a suíte Docker.

```sh
npm test
npx playwright install chromium firefox webkit
npm run test:browser
python3 -B -m unittest discover -s tests -p '*.py'
node tests/compose/run.js
```

A suíte Node.js usa bancos temporários e simula a Bot API. A suíte de navegador usa um servidor local com banco em `test-results/board`. Use `BASE_URL` apenas com uma instalação de desenvolvimento. As partidas completas com gravação e os testes de sessão usam servidores locais e dados temporários.
