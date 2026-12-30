# Fliperama

O [@fliperamagamesbot](https://t.me/fliperamagamesbot) reúne jogos e Mini Apps num único bot do Telegram. Cada jogo tem seu comando e seu endereço web.

| Jogo | Comando no Telegram | Web |
| --- | --- | --- |
| [Hugatto](games/hugatto/README.md) | `/hugatto` | [Jogar Hugatto](https://hugatto.fliperama.fun/games/hugatto/) |
| [Um Dia no Vestiário](games/vestiario/README.md) | `/vestiario` | Só pelo [Telegram](https://t.me/fliperamagamesbot?game=vestiario) |
| [Piruckle](games/piruckle/README.md) | `/piruckle` | [Exclusivo do Telegram](https://t.me/fliperamagamesbot?game=piruckle) |
| [Tabelinha no Telegram com Bobeto e Rotário](games/frisbee/README.md) | [`/tabelinha`](https://t.me/fliperamagamesbot?game=tabelinha) | [Jogar Tabelinha](https://tabelinha.fliperama.fun/) |

Em grupos, envie o comando com o nome do bot, como `/piruckle@fliperamagamesbot`, e toque em **Jogar**. O Hugatto compartilha o placar entre web e Telegram. O Piruckle tem um desafio e um ranking por dia.

[fliperama.fun](https://fliperama.fun/) leva ao bot. O Telegram envia os comandos e os toques em **Jogar** ao [webhook único](docs/telegram.md) em `bot.fliperama.fun`. Os cartões abrem os jogos em `hugatto.fliperama.fun`, `tabelinha.fliperama.fun`, `piruckle.fliperama.fun` e `vestiario.fliperama.fun`. Os quatro endereços em `dibre.fun` continuam atendendo links e sessões antigos. No domínio novo, toque de novo em **Jogar** para obter o cookie desse host.

## Criar um jogo

Copie o [prompt para criar um jogo no Fliperama](docs/prompt-novo-jogo.md) e preencha só **Ideia do jogo**. Se estiver trabalhando neste repositório, também pode citar o arquivo e descrever a partida na própria mensagem.

> Use `docs/prompt-novo-jogo.md` para criar **Vaga-lume**. Vejo cinco lanternas piscarem em sequência. Toco nelas na mesma ordem e cada acerto reacende uma lanterna. A cada rodada a sequência ganha um passo. Se eu errar, vejo quantas rodadas completei e posso tentar de novo.

## Executar localmente

### Bot e todos os jogos com Docker

Instale GNU Make e Docker com Buildx e Compose com suporte a `--wait`. Confira com `docker context show` que o Docker é local. Na raiz do projeto, rode `make dev-up`. O comando usa [compose.yaml](compose.yaml) e [compose.override.yaml](compose.override.yaml) com [.env.example](.env.example). Não é preciso criar `.env` nem configurar o Telegram. Variáveis exportadas no terminal têm precedência, então deixe credenciais reais fora desse ambiente.

| Comando | O que faz |
| --- | --- |
| `make dev-up` | Constrói e sobe todos os serviços em segundo plano e aguarda os testes de saúde. Repita após alterar o código. |
| `make dev-status` | Mostra estado, saúde e portas, inclusive de contêineres parados. |
| `make dev-logs` | Acompanha todos os logs. Use Ctrl+C para sair. |
| `make dev-logs SERVICE=piruckle` | Acompanha só o serviço indicado pelo nome no Compose. |
| `make dev-down` | Remove os contêineres e a rede local. Preserva o volume de cada serviço para a próxima execução. |

As portas escutam apenas em `127.0.0.1`. Cada serviço responde a `GET /healthz` com HTTP 200 e `{"ok":true}`. Se uma porta estiver ocupada, defina a variável correspondente no terminal, por exemplo `make dev-up PIRUCKLE_PORT=9182`. Confira a porta publicada com `make dev-status`.

| Serviço | Endereço padrão | O que verificar |
| --- | --- | --- |
| `bot` | [Saúde do bot](http://127.0.0.1:8180/healthz) | O servidor funciona com o webhook desativado sem credenciais. |
| `hugatto` | [Hugatto](http://127.0.0.1:8181/games/hugatto/) | Jogue e consulte o placar web. |
| `piruckle` | [Entrada do Piruckle](http://127.0.0.1:8182/games/piruckle/telegram) | Sem sessão, a página orienta a voltar ao Telegram. A imagem inclui Hunspell e os dois dicionários. |
| `vestiario` | [Um Dia no Vestiário](http://127.0.0.1:8183/games/vestiario/) | Sem sessão, aparece o convite para o Telegram. Para jogar com sessão simulada, veja a [prévia](games/vestiario/README.md#desenvolver). |
| `tabelinha` | [Tabelinha](http://127.0.0.1:8184/games/frisbee/) | Jogue e consulte o ranking. O envio de recordes exige sessão. |

Para validar as sessões, siga os pré-requisitos do [ensaio local isolado](docs/publicacao.md#ensaio-local-isolado) e rode `node tests/compose/run.js` na raiz. Ele usa portas e volumes temporários e uma [Bot API simulada](tests/compose/mock.mjs) para testar o comando, o toque em **Jogar**, a página de destino e a troca do código por cookie em cada jogo. Não há contato com o Telegram real.

Antes de atualizar uma instalação existente, siga a [migração](docs/publicacao.md#inventário-e-destino). Mudar só o nome do projeto não isola os volumes nomeados.

### Servidor web com Node.js

Use Node.js 20.10 ou superior e npm.

```sh
npm ci
npm start
```

Abra [Hugatto no servidor local](http://127.0.0.1:4173/games/hugatto/). O servidor escuta em `127.0.0.1:4173` por padrão. Use `HOST` e `PORT` para configurar a escuta e `FLIPERAMA_DATA_DIR` para mudar o diretório de dados, cujo padrão é `data/`. O jogo web pode rodar sem credenciais do Telegram. Para configurar o bot, siga o [guia do Telegram](docs/telegram.md).

Também é possível jogar [Tabelinha](http://127.0.0.1:4173/games/frisbee/) no mesmo servidor.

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

Os jogos usam caminhos sob `/games/<id>/`. O bot recebe os comandos e callbacks em um único webhook. Ele repassa comandos e callbacks ao Hugatto, à Tabelinha e ao [Vestiário](games/vestiario/docs/publicacao.md) e usa a API interna do [Piruckle](games/piruckle/README.md). Cada novo jogo exige um container no projeto `fliperama`, uma entrada no [Terraform de DNS](infra/terraform/dns/README.md) e um bloco no [Caddy](Caddyfile.fliperama). Consulte o [guia para adicionar um jogo ou Mini App](docs/jogos.md) e o [guia de publicação e migração](docs/publicacao.md).

## Testes

Instale GNU Make para os testes dos comandos locais e de produção. Confira os pré-requisitos do [ensaio isolado](docs/publicacao.md#ensaio-local-isolado) para a suíte Docker.

```sh
npm test
npx playwright install chromium firefox webkit
npm run test:browser
python3 -B -m unittest discover -s tests -p '*.py'
node tests/compose/run.js
```

A suíte Node.js usa bancos temporários e simula a Bot API. A suíte de navegador usa um servidor local com banco em `test-results/board`. Para testar uma instalação existente, use `BASE_URL` com a origem do site. Nesse modo, os testes simulam os envios ao placar.
