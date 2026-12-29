# Tabelinha no Telegram com Bobeto e Rotário

Envie `/tabelinha` ao [@fliperamagamesbot](https://t.me/fliperamagamesbot?game=tabelinha) e toque em **Jogar**. O nome na abertura vem da conta que tocou no botão. [Na web](https://tabelinha.dibre.fun/), quem está sem sessão pode jogar e consultar o ranking. O registro de pontos exige uma sessão do Telegram.

## Jogar

Escolha o lançador para as três tentativas. Confirme a velocidade e depois o ângulo no centro do alvo verde. Na soltura, acompanhe o avião no mapa e controle o outro jogador. Bobeto veste a 7 e Rotário a 11. As setas no mapa destacam o receptor.

| Ação | Teclado | Mouse ou toque |
| --- | --- | --- |
| Confirmar cada barra | Espaço ou Enter | Pressione Velocidade e depois Ângulo |
| Correr | A / D ou ← / → | Segure a direção |
| Erguer o braço | W ou ↑ | Segure Erguer |
| Mergulhar | S ou ↓ | Pressione Mergulhar |
| Pausar | P ou Esc | Pressione o botão de pausa |

No celular, segure uma direção e use o outro dedo para erguer o braço ou mergulhar. A tabela de pontos fica em **Como jogar**. A mão acima da cabeça vale 350 pontos, o máximo por tentativa.

## Desenvolvimento

Na raiz do Fliperama, execute `npm ci` e `npm start`. Abra [a partida local](http://127.0.0.1:4173/games/frisbee/). Em produção o [Caddy](../../Caddyfile.fliperama) encaminha `tabelinha.dibre.fun` ao mesmo servidor. O identificador interno continua sendo `frisbee`. Veja os guias do [bot](../../docs/telegram.md) e de [publicação](../../docs/publicacao.md).

- O [módulo do jogo](index.js) usa o armazenamento de sessões do Fliperama. O cliente troca o código de uso único do fragmento por um cookie de sessão e limpa a URL. O código vence em 90 segundos e a sessão dura 12 horas.
- [flight.js](public/js/flight.js) simula passos de 1/120 s em coordenadas do campo. O desenho e as áreas de contato usam os mesmos quadros e âncoras de [poses.js](public/js/poses.js). A mudança de tamanho afeta apenas a projeção da câmera e do mapa.
- O servidor reproduz as três sequências de comandos, calcula os pontos e guarda o recorde por conta em `<FLIPERAMA_DATA_DIR>/frisbee/scores.sqlite`. A consulta retorna as 100 primeiras posições e a da própria conta, inclusive quando está fora dessas 100. O ID fica no servidor.

### Acrescentar falas

Inclua um objeto em [mensagens.json](mensagens.json) e recarregue a página. Use `mensagem` com texto e `resposta` com texto ou `{ "tipo": "emoji_comida_aleatorio" }`. O cliente lê a lista inteira na abertura. Cada tentativa sorteia um par. Só uma recepção bem-sucedida revela a resposta ou sorteia o emoji.

### Arte e som

Os PNGs em [public/assets](public/assets/) vieram dos pacotes fornecidos. As dez pontes ficam na abertura. A partida usa céu, serras, árvores e pista. O pacote `tabelinha-arremesso-e-arvores.zip` inclui a vegetação e os cinco quadros de cada arremesso. Confira as [instruções para gerar variações](docs/arte.md) e a [licença da fonte Jersey 10](public/assets/fonts/OFL.txt).

As oito referências individuais usam a mesma arte da partida. Os personagens medem 412 e 206 px em pé. As quatro camadas têm 1774 × 596 px e a mesma origem.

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

Os testes usam um banco temporário, simulam a Bot API e verificam as duas escolhas de lançador, os cinco tipos de recepção, o limite das mãos e os recordes após reinício. O Playwright cobre desktop, retrato e paisagem, rotação com o avião fora da câmera e comandos simultâneos no Chromium com toque.
