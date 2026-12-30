# Tabelinha no Telegram com Bobeto e Rotário

Envie `/tabelinha` ao [@fliperamagamesbot](https://t.me/fliperamagamesbot?game=tabelinha) e toque em **Jogar**. O nome na abertura vem da conta que tocou no botão. Em produção, a [entrada direta](https://tabelinha.fliperama.fun/) sem sessão mostra **Abrir no Telegram**. A partida e o registro de pontos exigem uma sessão iniciada pelo cartão.

## Jogar

Escolha o lançador para as três tentativas. Confirme a velocidade e depois o ângulo no centro do alvo verde. As duas barras são horizontais, têm o mesmo comprimento e levam 0,55 s para cada travessia do marcador. Com os dois marcadores no centro, o avião leva de 10,2 a 10,7 segundos para chegar ao chão, dependendo do lançador.

A câmera segue o avião desde a soltura. Use o minimapa para posicionar o outro jogador antes que ele entre em cena. Bobeto veste a 7 e Rotário a 11. As setas no mapa destacam o receptor.

| Ação | Teclado | Mouse ou toque |
| --- | --- | --- |
| Confirmar cada barra | Espaço ou Enter | Pressione Velocidade e depois Ângulo |
| Correr | A / D ou ← / → | Segure a direção |
| Erguer o braço | W ou ↑ | Segure Erguer |
| Mergulhar | S ou ↓ | Pressione Mergulhar |
| Pausar | P ou Esc | Pressione o botão de pausa |

No celular, segure uma direção e use o outro dedo para erguer o braço ou mergulhar. A tabela completa fica em **Como jogar**. Erguer a mão vale 150 pontos. Correndo, você ganha 200 para a direita ou 250 para a esquerda. Mergulhando, ganha 300 para a direita ou 350 para a esquerda.

## Desenvolvimento

Na raiz, rode `make dev-up` e abra [Tabelinha no Docker](http://127.0.0.1:8184/games/frisbee/). Jogue como `dev`, complete os três lançamentos e confira seu recorde no ranking local. Para diagnosticar, confira [a saúde](http://127.0.0.1:8184/healthz) e `make dev-logs SERVICE=tabelinha`. Para validar o envio de recordes com sessão, rode `node tests/compose/run.js` com a [Bot API simulada](../../docs/publicacao.md#ensaio-local-isolado).

Na raiz do Fliperama, execute `npm ci` e `npm start`. Abra [a partida local](http://127.0.0.1:4173/games/frisbee/). Em produção o [Caddy](../../Caddyfile.fliperama) encaminha `tabelinha.fliperama.fun` ao serviço `tabelinha:8080` preservando `Host`. O identificador interno continua sendo `frisbee`. Veja os guias do [bot](../../docs/telegram.md) e de [publicação](../../docs/publicacao.md).

- O [módulo do jogo](index.js) usa o armazenamento de sessões do Fliperama. O cliente troca o código de uso único do fragmento por um cookie de sessão e limpa a URL. O código vence em 90 segundos e a sessão dura 12 horas.
- [flight.js](public/js/flight.js) simula passos de 1/120 s em coordenadas do campo. O desenho e as áreas de contato usam os mesmos quadros e âncoras de [poses.js](public/js/poses.js). A mudança de tamanho afeta apenas a projeção da câmera e do mapa.
- O servidor reproduz as três sequências de comandos, calcula os pontos e guarda o recorde por conta em `<FLIPERAMA_DATA_DIR>/frisbee/scores.sqlite`. A consulta retorna as 100 primeiras posições e a da própria conta, inclusive quando está fora dessas 100. O ID fica no servidor.

### Acrescentar falas

Inclua um objeto em [mensagens.json](mensagens.json) e recarregue a página. Use `mensagem` com texto e `resposta` com texto ou `{ "tipo": "emoji_comida_aleatorio" }`. O cliente lê a lista inteira na abertura. Cada tentativa sorteia um par. Só uma recepção bem-sucedida revela a resposta ou sorteia o emoji.

### Arte e som

A ponte sorteada na abertura inicia o primeiro percurso. Cada tentativa distribui cinco das dez pontes ao longo do rio. O alcance do arremesso determina quantas delas aparecem. A partir da segunda tentativa, a sequência avança três pontes por vez.

As dez [pontes](public/assets/pontes/) mantêm os sprites originais. Cada par de vizinhas ganhou uma [margem própria](public/assets/margens/), com desenhos separados para a abertura e as pontas do percurso. As [camadas de paralaxe](public/assets/camadas/) agora incluem novos trechos de serra, cidade e mata. O pacote `tabelinha-arremesso-e-arvores.zip` forneceu a vegetação inicial e os cinco quadros de cada arremesso. Confira o [guia de arte e encaixe das margens](docs/arte.md) e a [licença da fonte Jersey 10](public/assets/fonts/OFL.txt).

As oito referências abaixo documentam a arte original. Os personagens medem 412 e 206 px em pé. As quatro camadas de referência têm 1774 × 596 px e a mesma origem.

| Referência | PNG |
| --- | --- |
| Proporção e linha de chão | [1. Bobeto e Rotário](docs/referencias/01-personagens.png) |
| Paralaxe | [2. Céu](docs/referencias/02-ceu.png) · [3. Montanhas](docs/referencias/03-montanhas.png) · [4. Árvores](docs/referencias/04-arvores.png) · [5. Campo](docs/referencias/05-campo.png) |
| Objeto e balões vazios | [6. Aviãozinho](docs/referencias/06-aviao-telegram.png) · [7. Ponta à esquerda](docs/referencias/07-fala-esquerda.png) · [8. Ponta à direita](docs/referencias/08-fala-direita.png) |

As músicas em MP3 vieram dos arquivos locais `01 - Louie Louie.flac` (abertura) e `09 - Flying Disk.flac` (partida). Ambas tocam a 10% do volume. Se o navegador bloquear o início automático, o som começa na primeira interação. Os seis efeitos de voo, pegada, queda, aterrissagem, acerto e erro foram renderizados a partir da cópia local fornecida da [adaptação para BBC Micro](https://github.com/huppy/California-Games-for-BBC-Micro/blob/main/docs/FLYING_DISK.md). Os ZIPs, os FLACs e a documentação ficam fora da imagem de produção.

### Testar

```sh
node --test games/frisbee/tests/game.test.js games/frisbee/tests/server.test.js
npx playwright install chromium firefox webkit
npm run test:browser -- games/frisbee
```

Os testes usam um banco temporário, simulam a Bot API e verificam o tempo das barras e do voo, as duas escolhas de lançador, os cinco tipos de recepção, o limite das mãos e os recordes após reinício. O Playwright cobre desktop, retrato e paisagem, rotação durante o voo, transparência e encaixe das dez margens, passagem pelas pontes e comandos simultâneos no Chromium com toque.
