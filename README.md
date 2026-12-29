# Fliperama

O [@fliperamagamesbot](https://t.me/fliperamagamesbot) reúne jogos e Mini Apps num único bot do Telegram. Cada jogo tem seu comando e seu endereço web.

| Jogo | Comando no Telegram | Web |
| --- | --- | --- |
| [Hugatto](games/hugatto/README.md) | `/hugatto` | [Jogar Hugatto](https://hugatto.dibre.fun/games/hugatto/) |
| [Um Dia no Vestiário](games/vestiario/README.md) | `/vestiario` | Só pelo [Telegram](https://t.me/fliperamagamesbot?game=vestiario) |
| [Piruckle](games/piruckle/README.md) | `/piruckle` | [Exclusivo do Telegram](https://t.me/fliperamagamesbot?game=piruckle) |

Em grupos, envie o comando com o nome do bot, como `/piruckle@fliperamagamesbot`, e toque em **Jogar**. O Hugatto compartilha o placar entre web e Telegram. O Piruckle tem um desafio e um ranking por dia.

## Executar localmente

Use Node.js 20.10 ou superior e npm.

```sh
npm ci
npm start
```

Abra [Hugatto no servidor local](http://127.0.0.1:4173/games/hugatto/). O servidor escuta em `127.0.0.1:4173` por padrão. Use `HOST` e `PORT` para configurar a escuta e `FLIPERAMA_DATA_DIR` para mudar o diretório de dados, cujo padrão é `data/`. O jogo web pode rodar sem credenciais do Telegram. Para configurar o bot, siga o [guia do Telegram](docs/telegram.md).

Com Docker, o serviço local usa a porta 8181. Defina `FLIPERAMA_PORT` para mudar a porta e `FLIPERAMA_DATA_VOLUME` para escolher outro volume. O padrão reutiliza `hugatto_scores`, o volume do deploy anterior.

```sh
docker compose up -d --build --wait
```

Abra [Hugatto no Docker local](http://127.0.0.1:8181/games/hugatto/).

O Compose também constrói a imagem Alpine do Piruckle com o Hunspell e seus dois dicionários. A porta local `8182` serve para diagnóstico. A partida exige o botão do Telegram e uma sessão HTTPS. Veja a [configuração e a carga inicial do Piruckle](games/piruckle/README.md).

## Estrutura

| Caminho | Responsabilidade |
| --- | --- |
| [server/](server/) | Servidor HTTP, registro de jogos, webhook e cliente da Bot API |
| [games/](games/) | Uma pasta por jogo, com interface, assets, código de servidor, testes e documentação |
| [tools/telegram-webhook.js](tools/telegram-webhook.js) | Registrar e consultar o webhook compartilhado |
| [docs/](docs/) | Guias para adicionar jogos, configurar o bot e publicar o Fliperama |

Os jogos usam caminhos sob `/games/<id>/`. O bot recebe os comandos e callbacks em um único webhook. Ele repassa os comandos do [Vestiário](games/vestiario/docs/publicacao.md) e usa a API interna do [Piruckle](games/piruckle/README.md), cada um em seu container. Consulte o [guia para adicionar um jogo ou Mini App](docs/jogos.md) e o [guia de publicação e migração](docs/publicacao.md).

## Testes

```sh
npm test
npx playwright install chromium firefox webkit
npm run test:browser
```

A suíte Node.js usa bancos temporários e simula a Bot API. A suíte de navegador usa um servidor local com banco em `test-results/board`. Para testar uma instalação existente, use `BASE_URL` com a origem do site. Nesse modo, os testes simulam os envios ao placar.
