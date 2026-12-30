# Arte e trajes do Hugo

Os trajes publicados são conversões diretas dos PNGs para WebP de 200 × 200 com compressão sem perdas e canal alfa. Cada um preserva o enquadramento do personagem voltado para a direita. Os PNGs de origem dos trajes e dos primeiros panoramas estão no histórico do Git, na revisão `320bad2`.

| Traje | Original em `320bad2` | Sprite em `public/assets/` |
| --- | --- | --- |
| Clássico | `1798499989126.png` | [hugo.webp](../public/assets/hugo.webp) |
| Flamengo | `1798500573462.png` | [flamengo.webp](../public/assets/flamengo.webp) |
| Francês | `1798500709294.png` | [frances.webp](../public/assets/frances.webp) |
| Europeu | `frances.png` | [europeu.webp](../public/assets/europeu.webp) |
| Arsenal | `1798500751358.png` | [arsenal.webp](../public/assets/arsenal.webp) |
| Marista | `1798500925246.png` | [marista.webp](../public/assets/marista.webp) |
| Mago | `1798501043228.png` | [mago.webp](../public/assets/mago.webp) |
| 99 Táxi | `1798501127902.png` | [taxi.webp](../public/assets/taxi.webp) |
| Motorola | `1798501174958.png` | [motorola.webp](../public/assets/motorola.webp) |
| MIT | `1798501347353.png` | [mit.webp](../public/assets/mit.webp) |
| Itaú | `1798501411860.png` | [itau.webp](../public/assets/itau.webp) |

## Substituir ou acrescentar um traje

1. Guarde o original e prepare uma imagem quadrada, de frente para a direita, com fundo transparente. Centralize o corpo e deixe aproximadamente 3% de margem. Mantenha o rosto no centro da área de jogo. Todas as versões compartilham a mesma colisão, deixando chapéu, asas e cauda com folga.
2. Para substituir o clássico, salve o novo arquivo em `public/assets/hugo.webp`. Para acrescentar outro, use um nome novo em minúsculas e registre `{ id: 'nome', label: 'Nome visível' }` em [skins.js](../public/js/skins.js). O `id` é o nome do arquivo sem extensão.
3. Recarregue o jogo, toque no personagem, confira a galeria e jogue com o traje novo. Ao adicionar vários trajes, confira se a galeria continua cabendo na menor tela. Atualize o container para publicar.

Com FFmpeg instalado, o comando abaixo faz a conversão para um novo traje chamado `piloto`. Ele lê um PNG quadrado que já tem transparência. A interpolação por vizinho mais próximo mantém o desenho em pixel art.

```sh
ffmpeg -i piloto.png -vf "scale=200:200:flags=neighbor,format=bgra" -frames:v 1 -c:v libwebp -lossless 1 -compression_level 6 public/assets/piloto.webp
```

O ícone de aba é [icon.png](../public/assets/icon.png). Se quiser que acompanhe o novo clássico, exporte também uma cópia quadrada de 80 × 80 em PNG.

## Cenários

A [gravação de uma volta](https://github.com/user-attachments/assets/857dafae-ae78-4775-9b61-e6dba716b114) mostra a mesma partida local em retrato e paisagem. Os avisos de nível coincidem com o centro das emendas. Aos 35 pontos, o muro de tijolos do Podcast se abre para a baía do Rio.

A tela inicial sorteia um cenário por carregamento. Cada voo começa no Rio e segue a ordem de [scenes.js](../public/js/scenes.js). O campo `id` identifica os arquivos e `label` dá nome ao lugar na bandeira e no aviso de nível.

### Camadas

A referência de cada lugar é o [panorama da revisão `264b635`](https://github.com/vcaldo/fliperama/tree/264b6356cca7315f988d118eb8104a2ae06b2006/games/hugatto/public/assets/scenes). Usamos a mesma composição nas três chamadas da ferramenta nativa `image_gen` do Codex. Os [prompts por camada e por emenda](prompts-cenarios.md) incluem os detalhes de cada lugar.

Os [arquivos do jogo](../public/assets/scenes/) usam WebP sem perdas. Cada desenho tem 864 colunas. As 768 centrais aparecem durante o nível e as 48 de cada lado entram nas emendas. O nome `itau.webp` na pasta de cenários identifica o saguão. O arquivo de mesmo nome na pasta acima é um traje.

| Plano | Arquivo do Rio | Tamanho | Recorte |
| --- | --- | --- | --- |
| Atmosfera | [sky/rio.webp](../public/assets/scenes/sky/rio.webp) | 864 × 288 | Céu ou interior opaco até a base. Deslocamento mais lento. |
| Marco | [rio.webp](../public/assets/scenes/rio.webp) | 864 × 288 | Silhueta com alfa, 48 linhas superiores livres e base opaca. |
| Primeiro plano | [near/rio.webp](../public/assets/scenes/near/rio.webp) | 864 × 72 | Grupos separados por vãos transparentes, alinhados ao chão. Deslocamento mais rápido. |

Ao exportar, reduza a arte para a grade final, preserve os contornos finos como o cabo do bondinho e deixe o alfa dos recortes em 0 ou 255. No primeiro plano, separe os grupos pelas colunas transparentes e redimensione cada um na mesma proporção nos dois eixos. Mantenha os grupos maiores nas laterais. Confira a silhueta sobre uma cor clara e outra escura.

O campo `focus` indica o centro do marco na imagem inteira, de 0 à esquerda até 1 à direita. `sky` e `near` posicionam as outras camadas. Sem `near`, o primeiro plano usa o centro da imagem. Em retrato, a câmera limita a distância percorrida pelo marco para mantê-lo no quadro. Em paisagem, abre o campo de visão e aproveita a margem transparente no alto. Use `water: true` onde couberem reflexos na água.

### Emendas

| Saída e chegada | Marco na saída | Ligação | Tempo no vídeo |
| --- | --- | --- | --- |
| [Rio de Janeiro → UnB](../public/assets/scenes/joins/rio--unb.webp) | Pão de Açúcar e bondinho | A orla dá lugar ao lago e aos ipês do campus. | 7,8 s |
| [UnB → Itaú](../public/assets/scenes/joins/unb--itau.webp) | Cúpula e edifícios do campus | Um terraço leva ao saguão de vidro. | 14,7 s |
| [Itaú → Maracanã](../public/assets/scenes/joins/itau--maracana.webp) | Placa azul na parede laranja | A escada do mezanino encontra a arquibancada. | 21,2 s |
| [Maracanã → Hugo’s Mansion](../public/assets/scenes/joins/maracana--hugos-mansion.webp) | Campo e bandeira rubro-negra | O túnel do estádio se abre para o jardim. | 27,4 s |
| [Hugo’s Mansion → Quarto](../public/assets/scenes/joins/hugos-mansion--quarto.webp) | Fachada da mansão | A escadaria chega à sala com cortinas. | 33,3 s |
| [Quarto → Podcast](../public/assets/scenes/joins/quarto--podcast.webp) | Carrinho de golfe | A estante encontra o arco de tijolos do bar. | 39,0 s |
| [Podcast → Rio de Janeiro](../public/assets/scenes/joins/podcast--rio.webp) | Mesa e letreiro luminoso | A varanda do bar termina entre as folhagens da baía. | 44,7 s |

Para preparar uma emenda, siga a [técnica de encaixe da Tabelinha](../../frisbee/docs/arte.md#4-margens-entre-as-pontes).

1. Componha os três planos de cada cenário com a base alinhada. Anexe o resultado de saída e o de chegada, nessa ordem, em cada chamada.
2. Como terceira imagem, use uma guia da camada em edição. Encoste as 96 colunas finais da saída à esquerda e as 96 iniciais da chegada à direita, com 192 colunas vazias entre elas. A guia mede 384 × 288 para a atmosfera e o marco. No primeiro plano, use 384 × 128 com a arte nas 72 linhas inferiores.
3. Gere uma ligação por camada. Reponha o tamanho da guia, alinhe a base e remova 48 colunas de cada extremo. Restam 48 colunas de sobreposição de cada lado do trecho novo. Escolha o corte acompanhando o contorno de menor diferença entre as imagens. Preserve as 12 colunas externas de cada ponta exatamente como no cenário original.
4. Empilhe os três recortes em um WebP de 288 × 648. A atmosfera começa na linha 0, o marco na 288 e o primeiro plano na 576. Salve como `joins/saida--chegada.webp`. Ao substituir um cenário, refaça também as duas ligações vizinhas.

[landscape.js](../public/js/landscape.js) desenha cada fileira entre as duas paisagens, com a mesma escala e base. As três fileiras cruzam juntas o centro da tela no quinto ponto. O jogo antecipa o próximo lugar e a emenda. Enquanto uma imagem estiver indisponível, usa um degradê para o céu, o [Rio original](../public/assets/rio.png) para o marco e omite o detalhe próximo ausente. As margens reservadas dos dois cenários cobrem uma emenda ausente. O [prompt do Rio original](prompt-rio.txt) continua disponível.

Para conferir o ciclo no Docker local, rode `make dev-up` na raiz e abra [Hugatto](http://127.0.0.1:8181/games/hugatto/). Gire a tela durante uma passagem e confira a volta ao Rio no nível 8. Rode `npm run test:browser -- games/hugatto` para verificar os encaixes, o canal alfa, a antecipação das imagens e a partida com falhas de rede.

## Outras artes e som

- A grama, o chão e as torres são sprites originais desenhados em pequenos canvases por [landscape.js](../public/js/landscape.js) e [robots.js](../public/js/robots.js). O título está em [hugatto.svg](../public/assets/hugatto.svg).
- A fonte Jersey 10 é servida localmente com a [licença SIL Open Font License 1.1](../public/assets/fonts/OFL.txt).
- [sound.js](../public/js/sound.js) sintetiza os efeitos curtos. Na colisão, toca o [MP3 fornecido](../public/assets/hello-moto.mp3). O botão de som, a casinha e o reinício interrompem a reprodução. O efeito de colisão sintetizado continua disponível se o navegador usar Web Audio e o MP3 não estiver pronto.
