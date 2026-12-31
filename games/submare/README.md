# Submaré — O Resgate das Asiáticas

[**Jogar localmente com Node.js**](http://127.0.0.1:4173/games/submare/) · [**Jogar com Docker**](http://127.0.0.1:8185/games/submare/) · [**Ver a partida a 60 fps**](docs/demo.mp4)

[![Submaré — O Resgate das Asiáticas, com o Jota Pê e as três nadadoras na Baía das Lanternas](docs/capa.png)](docs/demo.gif)

Pilote o submarino amarelo, abra caminho com torpedos, recolha seis mergulhadoras e volte à superfície com o máximo de oxigênio possível.

[Abertura animada](docs/abertura.gif) · [Resgate completo](docs/resgate.gif) · [Combate no nível 9](docs/partida.gif) · [Patrulha do navio](docs/patrulha.gif) · [Antes e depois](docs/comparacao.mp4)

## Jogar agora

Na raiz do repositório, rode `npm ci` e `npm start`. Abra [http://127.0.0.1:4173/games/submare/](http://127.0.0.1:4173/games/submare/). Com Docker, rode `make dev-up`, confira `make dev-status` e abra [http://127.0.0.1:8185/games/submare/](http://127.0.0.1:8185/games/submare/). [A saúde do serviço](http://127.0.0.1:8185/healthz) deve responder com `{"ok":true}`. Use `SUBMARE_PORT` para trocar a porta local se necessário.

Os dois modos usam a identidade fixa **dev** e funcionam sem credenciais, cliente ou chamadas ao Telegram. No Node, o placar fica em `data/dev/submare/scores.sqlite` por padrão. O Compose usa o volume local `<projeto>_dev_submare`. Termine uma partida, abra **Ranking** e confira a posição. Rode `make dev-down` e suba novamente para confirmar que o recorde persiste.

| Ação | Teclado | Celular |
| --- | --- | --- |
| Pilotar | Setas ou WASD, incluindo diagonais | Arraste o direcional ou o próprio mar |
| Disparar | Espaço | Toque ou segure o botão amarelo enquanto pilota |
| Pausar e continuar | P ou Esc | Botão de pausa e **Continuar** |
| Ligar ou desligar o som | Clique no alto-falante ou selecione-o com Tab e pressione Enter | Toque no alto-falante na abertura, na partida, na pausa ou no resultado |

Durante a partida, o alto-falante fica ao lado do botão de pausa. Você pode silenciar ou reativar os efeitos sem interromper o jogo. O navegador lembra a sua escolha.

Espere o tanque encher e mergulhe. As mergulhadoras e os inimigos já se movem durante a recarga. As bandeiras presas aos cilindros identificam as mergulhadoras da Malásia, da China e do Japão. As setas verdes indicam quem pode embarcar. Seu torpedo acompanha sua profundidade e só pode haver um em voo. Os tiros duplos dos submarinos inimigos mantêm a profundidade de disparo. Ao sair da janela, a partida pausa e os comandos são soltos. Virar o aparelho preserva a partida.

## Resgate e níveis

**Vidas** conta o submarino em uso e os três de reserva. Com **1**, a próxima perda encerra a partida. **A bordo** indica os lugares ocupados, até seis. **Salvas** conta apenas quem já desembarcou. No celular em paisagem, o direcional e o disparo ficam fora das raias.

A carga máxima é de 64 unidades. O jogo desconta uma unidade a cada 32 passos de 16 ms em profundidade suficiente. Com 16 unidades ou menos durante o mergulho, uma exclamação e faixas diagonais acompanham o alarme.

A partir do **nível 3**, um barco cruza a superfície da esquerda para a direita. Ele começa com 0,25 unidade por passo e acelera 0,03125 por nível, sempre à metade da velocidade inicial dos grupos inimigos. Passe por baixo dele ou espere a passagem antes de subir. Uma colisão na superfície custa uma vida e uma mergulhadora, se houver, mesmo ao voltar com seis. Durante o desembarque e a recarga, o submarino está protegido.

| A bordo depois de consumir ar | O que acontece ao subir |
| --- | --- |
| Nenhuma | Perde o submarino. |
| De uma a cinco | Perde uma mergulhadora, mantém as demais, recarrega e avança o nível sem aumentar os valores dos alvos. |
| Seis | Converte cada unidade de ar restante em 20 pontos, desembarca as seis uma por vez, avança o nível e recarrega. |

Colidir com um inimigo, ser atingido ou ficar sem ar custa o submarino e uma passageira, se houver. Cada 10 mil pontos dão uma vida extra. O jogo termina ao perder o último submarino. Não há cronômetro de missão ou última fase predefinida.

| Nível na tela | Velocidade inicial de cada grupo em unidades por passo | Formação após eliminar o grupo anterior |
| --- | --- | --- |
| 1 e 2 | 0,375 e 0,4375 | Um inimigo |
| 3 e 4 | 0,5 e 0,5625 | Dois com intervalo de 16 |
| 5 e 6 | 0,625 e 0,6875 | Dois com intervalo de 32 |
| 7 em diante | 0,75 e mais 0,0625 por nível | Três com intervalo de 16 |

O [submarino com visor vermelho](docs/submarino-inimigo.gif) sempre tem uma cor diferente da do tubarão. Ele dispara dois torpedos. As quatro raias funcionam de forma independente. Um grupo que atravessa a tela volta como submarinos armados ou tubarões, alternadamente. Destruir a última unidade traz uma nova formação de tubarões. O grupo que já estava no mar conserva a velocidade até a próxima entrada. Uma mergulhadora resgatada tem 50% de chance de retornar em cada tentativa de reaparecimento da sua raia.

Cada inimigo rende inicialmente 20 pontos e cada pessoa desembarcada, 50. Ao avançar com seis para os níveis 2 a 8, os dois valores sobem em 10 e 50 respectivamente, até 90 e 400 se todos os desembarques forem completos. A velocidade continua aumentando depois disso. As três paisagens se alternam a cada nível.

## Referência e fluidez

As regras foram adaptadas do `script.js` do arquivo fornecido `seaquest-atari-clone-game-using-html-css-and-vanillajs.zip`. O SHA-256 do arquivo consultado é `9943870AE0AEA7EDA5D5CC22BFDD6CB86F35F239E7ABC4F49F7D166A79E6D5F2`. A interface e os desenhos são próprios. Os [nove efeitos](public/sounds/) vieram da pasta `sounds/` do ZIP. A [recodificação](docs/artes.md#efeitos-sonoros) reduziu a amplitude em 70% nos próprios MP3 e preservou a duração.

- [dive.js](public/js/dive.js) simula regras e colisões nas coordenadas do código fornecido. O primeiro nível da tela corresponde à dificuldade interna zero. A partida usa uma semente reproduzível. Após uma explosão o motor fica travado durante a recarga para que segurar a seta para baixo não consuma outra vida com o tanque vazio.
- [clock.js](public/js/clock.js) separa passos de 16 ms do desenho via `requestAnimationFrame`. Antes de trocar os botões, o jogo processa o tempo transcorrido com os comandos anteriores. [renderer.js](public/js/renderer.js) interpola posições fracionárias, suaviza a oscilação e usa quadros de animação preparados na abertura. A colisão continua no tempo da simulação.
- [sound.js](public/js/sound.js) reproduz os MP3 no nível gravado, via Web Audio ou pelo elemento de áudio do navegador. A recarga parcial inicia no ponto proporcional à reserva. Alarme e bônus se repetem enquanto a condição durar. Pausar ou desligar o som interrompe os efeitos de imediato. Ao reativar o som, o jogo retoma os avisos que ainda se aplicam.
- [O teste de dez entregas](tests/levels.test.js) compara 9.915 atualizações a uma referência calculada com os mesmos comandos, posições iniciais e sequência aleatória no código fornecido. Os campos são passo, x, y, ar, passageiras, pontos, reservas e dificuldade. A referência chegou ao nível 11 com 60 resgates, seis reservas e 38.320 pontos.
- Para repetir a medição de movimento, rode `node games/submare/docs/motion.mjs` sem outros testes de navegador em execução. O relatório separa a quantidade de posições distintas de um tubarão por segundo, o intervalo entre quadros e o tempo gasto pelo código do quadro. O número de quadros reais depende do aparelho e do navegador.

Na medição local com áudio, o Chromium em modo headless manteve cerca de 60 fps em 1366 × 768, 390 × 844 e 844 × 390. O percentil 95 do intervalo entre quadros ficou em 16,7 ms. Os tamanhos de celular foram emulados no computador. Esses dados não medem o cliente real do Telegram.

## Placar e Telegram

O [servidor do jogo](index.js) segue o caminho do [Hugatto](../hugatto/index.js) para a montagem em `/games/submare/` e o modelo de conferência de jogadas da [Tabelinha](../frisbee/index.js). O [bot compartilhado](../../server/telegram.js) recebe o comando no único webhook `POST https://bot.fliperama.fun/api/telegram/webhook`, repassa o update e entrega o cartão com **Jogar**. O toque de cada pessoa gera um código próprio para `/games/submare/telegram`. O navegador remove o fragmento do histórico e troca o código de uso único, válido por 90 segundos, por um cookie seguro e HttpOnly de 12 horas. Após a expiração, reabra pelo cartão. O acesso direto em produção mostra a entrada padronizada.

| Campo | Configuração proposta |
| --- | --- |
| Título, pasta e ID | Submaré — O Resgate das Asiáticas · `games/submare/` · `submare` |
| Comando | `/submare` ou `/submare@fliperamagamesbot` |
| Nome curto e cartão | `submare` · [link proposto do Telegram](https://t.me/fliperamagamesbot?game=submare) |
| Origem e abertura | `SUBMARE_ORIGIN=https://submare.fliperama.fun` · `/games/submare/telegram` |
| Serviço e rota | `submare:8080` · `/games/submare/` e `/healthz` |
| Volume externo | `SUBMARE_DATA_VOLUME=fliperama_submare` montado em `/data` |

O [reprodutor](replay.js) calcula o resultado no servidor a partir da semente, duração em passos e alterações de comandos. O envio é limitado a 512 KiB e à duração máxima de uma sessão. Pontos informados pelo cliente e partidas incompletas são rejeitados. Essa conferência verifica o resultado da sequência enviada e não autentica a habilidade de uma pessoa.

O nome de exibição e o melhor resultado aparecem no ranking comum a todos os jogadores com acesso. A tela mostra até 50 posições e a do próprio jogador se estiver fora delas. Em empate, vale a primeira inscrição no placar. O ID de conta fica no servidor. Em falha de rede, use **Reenviar resultado** antes de iniciar outra partida. Repetir a mesma gravação preserva um único recorde por conta.

## Validação local

Na raiz, execute os comandos do [ensaio local isolado](../../docs/publicacao.md#ensaio-local-isolado). Para isolar os casos deste jogo, use também o filtro abaixo.

```sh
npm ci
npm test
npx playwright install chromium firefox webkit
npm run test:browser -- games/submare
npm run test:browser
node tests/compose/run.js
```

O último comando usa portas e volumes temporários, [Bot API simulada](../../tests/compose/mock.mjs) e registro local. Ele confere a URL que o bot realmente entrega, o HTML de entrada, a troca por sessão, a partida, os arquivos do cliente, o placar e a persistência após recriação por digest. Não usa contas reais. Para reproduzir a [demonstração, a capa e o avatar](docs/artes.md), consulte os comandos de exportação e as matrizes.

## Capturas e demonstração

| Cena | Desktop | Celular |
| --- | --- | --- |
| Abertura | [PNG](docs/capturas/abertura.png) | [PNG](docs/capturas/abertura-celular.png) |
| Partida com painel | [PNG](docs/capturas/partida.png) | [Retrato](docs/capturas/partida-celular.png) · [Paisagem](docs/capturas/partida-paisagem.png) |
| Superfície com navio | [PNG](docs/capturas/superficie.png) | [PNG](docs/capturas/superficie-celular.png) |
| Fundo do mar | [PNG](docs/capturas/fundo.png) | [PNG](docs/capturas/fundo-celular.png) |
| Resgate | [PNG](docs/capturas/resgate.png) | [PNG](docs/capturas/resgate-celular.png) |
| Ar crítico | [PNG](docs/capturas/ar-critico.png) | [PNG](docs/capturas/ar-critico-celular.png) |
| Resultado | [PNG](docs/capturas/resultado.png) | [PNG](docs/capturas/resultado-celular.png) |

Com o FFmpeg e libx264 no PATH, depois de instalar as dependências e o Chromium, rode na raiz do projeto.

```sh
node games/submare/docs/art.mjs
node games/submare/docs/sprites.mjs
node games/submare/docs/capturas.mjs
node games/submare/docs/demo.mjs
```

Os [arquivos de divulgação](docs/artes.md) usam servidores temporários e a conta simulada `dev`. Para regenerar também o vídeo lado a lado, acrescente `--comparar` ao último comando numa cópia com o commit `a3cc9ea` disponível.

## Pendências de publicação

1. Confirmar a autorização para distribuir a adaptação do código e os efeitos fornecidos e o nome curto disponível. Com autorização, cadastrar o jogo no [BotFather](https://t.me/BotFather) com a capa e animação, preservando o bot e o webhook compartilhados.
2. Seguir o [fluxo de release](../../docs/publicacao.md#releases-e-deploy-manual). Confirmar os jobs `tests` e `compose` no último commit do PR e os pacotes da `main` no GHCR. A release manual deve conter o SHA completo e os digests. Verificar leitura dos pacotes, segredos no ambiente, volume externo e plano de reversão dos bancos `/data/telegram.sqlite` e `/data/submare/scores.sqlite`. Preservar o volume ao reverter a aplicação.
3. Conferir [DNS](../../infra/terraform/dns/README.md) e [Caddy](../../Caddyfile.fliperama) para o novo host sem alias legado. Uma revisão sem o jogo deve falhar no plano. Com autorização, publicar exclusivamente por `terraform apply` manual do plano salvo. Conferir saúde, rotas privadas, TLS e repetição sem alterações.
4. Só então incluir o comando no [menu completo](../../docs/telegram.md#comandos) e validar o cliente real em privado e grupo, com outra pessoa abrindo o cartão, jogando, gravando e reabrindo o resultado.
