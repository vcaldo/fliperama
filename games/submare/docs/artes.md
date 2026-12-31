# Arte de Submaré — O Resgate das Asiáticas

O pôr do sol, o cais e o recife pertencem à mesma [baía desenhada em pixel art](../public/js/bay.js). Na abertura, procure as iniciais no cais, a mesa posta na concha e o encontro dos dois peixes. A bolha de coração só aparece ali. Ao jogar, a câmera se afasta do Jota Pê durante a primeira recarga e libera espaço para as quatro raias.

A paisagem combina montanhas azuladas, arcos submersos sob os feixes de luz e um primeiro plano de rocha, coral e algas. Os planos se deslocam em velocidades diferentes. A luz muda a cada nível, da Baía das Lanternas aos Arcos de Coral e à Fossa Lunar. O [painel](../public/js/hud.js) usa o casco amarelo para indicar vidas, uma fração para a ocupação e uma barra listrada com exclamação para a reserva crítica de ar.

## Galeria

| Cena | Desktop | Celular |
| --- | --- | --- |
| Abertura | [PNG](capturas/abertura.png) · [Antes e depois](capturas/comparacao-abertura.png) | [Retrato](capturas/abertura-celular.png) · [Paisagem](capturas/abertura-paisagem.png) · [Comparação](capturas/comparacao-abertura-celular.png) |
| Primeiro mergulho | [PNG](capturas/mergulho.png) | [PNG](capturas/mergulho-celular.png) |
| Partida | [PNG](capturas/partida.png) · [Antes e depois](capturas/comparacao-partida.png) | [Retrato](capturas/partida-celular.png) · [Paisagem](capturas/partida-paisagem.png) · [Comparação](capturas/comparacao-partida-celular.png) |
| Navio | [PNG](capturas/superficie.png) · [Antes e depois](capturas/comparacao-superficie.png) | [PNG](capturas/superficie-celular.png) · [Comparação](capturas/comparacao-superficie-celular.png) |
| Fundo do mar | [PNG](capturas/fundo.png) | [PNG](capturas/fundo-celular.png) |
| Resgate e retorno | [Resgate](capturas/resgate.png) · [Quatro](capturas/quatro.png) · [Seis](capturas/lotacao.png) · [Subida](capturas/retorno.png) | [Resgate](capturas/resgate-celular.png) · [Quatro](capturas/quatro-celular.png) · [Seis](capturas/lotacao-celular.png) · [Subida](capturas/retorno-celular.png) |
| Desembarque | [Bônus](capturas/desembarque.png) · [Nível seguinte](capturas/nivel.png) | [Bônus](capturas/desembarque-celular.png) · [Nível seguinte](capturas/nivel-celular.png) |
| Combate | [Nível 9](capturas/combate.png) · [Colisão](capturas/colisao.png) | [Nível 9](capturas/combate-celular.png) · [Colisão](capturas/colisao-celular.png) |
| Oxigênio | [Alarme](capturas/ar-critico.png) · [Tanque vazio](capturas/sem-ar.png) | [Alarme](capturas/ar-critico-celular.png) · [Tanque vazio](capturas/sem-ar-celular.png) |
| Pausa e fim | [Pausa](capturas/pausa.png) · [Última vida](capturas/ultima-vida.png) · [Resultado](capturas/resultado.png) | [Pausa](capturas/pausa-celular.png) · [Última vida](capturas/ultima-vida-celular.png) · [Resultado](capturas/resultado-celular.png) |

As [capturas](capturas/) usam 960 × 540 no desktop, 390 × 844 no celular emulado e 844 × 390 em paisagem. Cada comparação traz a [versão anterior](antes/) à esquerda e a nova à direita, com a mesma resolução e a mesma semente. A abertura aparece a 1 s, a partida no passo 197 e o navio no passo 1.045 do percurso de patrulha.

### Animações e materiais do cartão

| Arquivo | Conteúdo e formato |
| --- | --- |
| [Abertura](abertura.gif) | Ciclo de 4 s com o encontro no recife |
| [Partida](partida.gif) | 6 s de combate no nível 9 |
| [Resgate](resgate.gif) | 10 s do mergulho à volta com seis a bordo |
| [Patrulha](patrulha.gif) | 6 s com o navio do nível 3 e a perda de uma vida |
| [Cartão animado](demo.gif) | 12 s com abertura e uma entrega completa. Apenas a apresentação e a primeira recarga foram encurtadas. |
| [Demonstração](demo.mp4) | H.264, 960 × 540, 60 fps, 18 s sem cortes, da abertura ao nível 2 |
| [Comparação](comparacao.mp4) | H.264, 1920 × 540, 30 fps, 18 s lado a lado |
| [Capa](capa.png) | PNG de 640 × 360 com o Jota Pê e as três mergulhadoras |
| [Avatar](avatar.png) · [Ícone](../public/assets/icone.png) | PNGs de 1024 × 1024 e 96 × 96. Preserve a foto do bot compartilhado. |
| [Logotipo](../public/assets/logo.png) | PNG de 1280 × 427 a partir da [matriz transparente](matrizes/logo.png) |

Os cinco GIFs de cena têm 640 × 360, 25 fps e repetição contínua. Os vídeos são silenciosos. A fonte [Jersey 10](../public/assets/jersey-10.woff2) veio do Hugatto, sob a [SIL Open Font License 1.1](../public/assets/OFL.txt).

## Sprites

Os [desenhos e as animações](../public/js/sprites.js) são os mesmos usados pelo [jogo](../public/js/renderer.js). O [Jota Pê](submarino.png) segue o perfil do [Asherah](https://en.wikipedia.org/wiki/Asherah_%28submarine%29). Seu desenho de 56 × 32 foi preservado. Na partida, a largura de referência passou de 103 para 90, com o farol e o rastro alinhados ao casco. O submarino inimigo tem 76 e o tubarão, 70. O redimensionamento é visual e mantém as colisões e as margens da simulação.

| Elemento | Quadros | Animação |
| --- | --- | --- |
| Submarino amarelo | [12](submarino-quadros.png) | [Hélice](submarino.gif) |
| Submarino armado | [12](submarino-inimigo-quadros.png) | [Oito níveis ao lado do tubarão](submarino-inimigo.gif) |
| Tubarão | [20](tubarao-quadros.png) | [Nado](tubarao.gif) |
| Navio | [12](navio-quadros.png) | [Radar](navio.gif) |
| Malásia | [20](malasia-quadros.png) | [Nado](malasia.gif) |
| China | [20](china-quadros.png) | [Nado](china.gif) |
| Japão | [20](japao-quadros.png) | [Nado](japao.gif) |

O submarino armado tem quilha de aço, visor vermelho móvel e duas bocas de torpedo. A pintura do casco difere do dorso e do flanco do tubarão durante todo o ciclo. O [nível 9](capturas/combate.png) retoma a primeira dupla. Em cada captura abaixo, procure os dois na mesma cena. As versões em [celular](capturas/) têm o sufixo `-celular`.

| Nível | Tubarão | Submarino armado |
| --- | --- | --- |
| [1](capturas/nivel-1.png) e [7](capturas/nivel-7.png) | Verde-água | Lilás |
| [2](capturas/nivel-2.png) e [6](capturas/nivel-6.png) | Dourado | Azul |
| [3](capturas/nivel-3.png) | Rosa | Ciano |
| [4](capturas/nivel-4.png) e [8](capturas/nivel-8.png) | Coral | Índigo |
| [5](capturas/nivel-5.png) | Verde | Orquídea |

## Efeitos sonoros

Os [nove efeitos do jogo](../public/sounds/) foram recodificados a **30% da amplitude original**. Após a decodificação, a amplitude RMS de cada efeito ficou entre 29,86% e 30,05% da original. Cada um manteve a mesma quantidade de amostras. O MP4 e o GIF do cartão ficam sem som.

Para gerar os MP3, extraia a pasta `sounds/` do ZIP fornecido. Na raiz do projeto, com FFmpeg e libmp3lame disponíveis, passe o caminho dessa pasta ao [conversor](sounds.mjs).

```sh
node games/submare/docs/sounds.mjs "/caminho/para/sounds"
```

O conversor verifica o SHA-256 dos nove originais antes de gravar, para evitar uma segunda redução. Ele aplica o fator 0,30, exporta em mono a 44,1 kHz com taxa variável e confere a duração e a amplitude RMS de cada arquivo. O [teste de navegador](../tests/audio.spec.js) verifica a reprodução direta, o silenciamento e a retomada durante a partida.

Alguns decodificadores mantêm amostras de preenchimento no início e no fim do MP3. No WebKit do Linux, por exemplo, o torpedo tem 19.584 amostras no buffer para 17.612 do efeito original. Para comparar a amplitude, o teste usa a energia de todas as amostras e a duração original de cada efeito. Ele também verifica o tamanho do buffer e o ganho do reprodutor.

## Gerar os arquivos

Na raiz, instale Node.js 20.10 ou superior, Git e FFmpeg com libx264 no PATH. Use os comandos abaixo para recriar a galeria a partir de uma cópia com histórico do PR.

```sh
npm ci
npx playwright install chromium
node games/submare/docs/art.mjs
node games/submare/docs/sprites.mjs
node games/submare/docs/capturas.mjs
node games/submare/docs/demo.mjs --comparar
```

- [art.mjs](art.mjs) gera o avatar, o ícone e a capa a partir do cenário, do título e dos sprites do jogo.
- [sprites.mjs](sprites.mjs) exporta as folhas e os sete GIFs individuais. Os [testes](../tests/sprites.spec.js) comparam cada quadro com o respectivo PNG e verificam as cores dos dois inimigos.
- [capturas.mjs](capturas.mjs) usa os [percursos de teste](../tests/course.js) com o teclado no Chromium. Os pares lado a lado usam os PNGs históricos já versionados em [antes](antes/).
- [demo.mjs](demo.mjs) dirige a partida no navegador com relógio e semente reproduzíveis. Verifica seis resgates e 1.520 pontos antes de fechar o servidor local. A opção `--comparar` lê o cliente antigo com `git show` no commit `a3cc9ea3ca7d4c901483b314ac73f503b705fd92` para montar o vídeo duplo. Sem esse histórico, omita a opção para exportar a demonstração atual e os GIFs de cena.

O [piloto das capturas](../tests/play.js) pausa o relógio do navegador antes da navegação. Assim, a animação começa no mesmo instante a cada gravação. O [teste da partida](../tests/game.spec.js) confere a virada no passo 369, quando uma troca de direção divide um quadro de 17 ms em dois intervalos de 4 e 13 ms. Na comparação em vídeo, o gerador sincroniza as 19 bolhas animadas por CSS da abertura anterior com o tempo de cada quadro.

As capturas usam a conta local `dev`. A [documentação do Telegram Games](https://core.telegram.org/bots/games) descreve a foto de apresentação e a animação opcional do cartão. A aceitação do formato, tamanho e duração pelo BotFather e o cadastro real ainda precisam ser conferidos antes da publicação.

## Prompts das matrizes

As ilustrações anteriores, geradas no ChatGPT, permanecem como referências históricas. A abertura atual e o recife são desenhados pelo jogo. Os cinco fundos antigos saíram dos arquivos servidos pelo navegador.

[16 × 9](matrizes/abertura.png) · [4 × 3](matrizes/classica.png) · [Celular](matrizes/vertical.png) · [Tablet](matrizes/tablet.png) · [Recife](matrizes/recife.png)

### Jota Pê

Na ilustração anterior, o Jota Pê levava as bandeiras do Japão, da China e da Malásia. O nome pintado no casco seguia a caligrafia da foto do Asherah. O gerador usou como referência o [sprite do jogo](submarino.png), a foto fornecida e as aberturas anteriores. As versões em pé usaram a ilustração horizontal como referência para o submarino.

#### Paisagem 16 × 9

```text
Use case: precise-object-edit. Make a beautifully hand-crafted 16-bit pixel art game title background, WIDE landscape 16:9. Edit image 1, the existing underwater artwork. Preserve the exact layout, underwater light, color, bright corals along the bottom, background shark, tropical fish, top-right caustics, propeller bubbles and dark quiet EMPTY water on the entire LEFT 46% for menu controls added later. Replace the old submarine entirely. Put the NEW yellow submarine on the RIGHT, same generous size (x=47% through x=92%, y=23% through 68%), shown in a dynamic mostly side view, nose pointing LEFT and slightly down, tail to upper RIGHT, full body and propeller in frame.
Image 2 is the exact new player sprite model to elaborate in exquisite detailed pixel illustration style of image 1, mirrored to face LEFT. Image 3 is the real-world reference for the hull, and especially the painted lettering style. Silhouette: smooth rounded solid yellow bow on left, streamlined yellow teardrop body tapering to a balanced YELLOW fin tail with a churning silver screw and a rising arc of white bubbles on right; a raised forward yellow wheelhouse with a domed dark navy blue roof and ONE continuous horizontal glistening turquoise wraparound windshield; saturated amber orange shadows, yellow cylindrical tank underneath, small horizontal red thruster low on the side. Reflected turquoise highlights on glossy metal, restrained navy panel seams and a few tiny rivets. NO periscope, no circular side windows or hatches, no glass nose, no red fins, no white band or anchor. Clear golden flank is the focal point.
Paint the name exactly “Jota Pê” large and clearly readable on the yellow flank in dark navy blue flowing connected vintage cursive with beautiful calligraphic capital J and P matching the style of the hand-lettered name on image 3. Correct spelling Jota Pê including the little roof circumflex ^ above final lowercase ê. Do not copy the other name. Just below the name place a neatly spaced horizontal row of THREE small crisp rectangular national flag decals, all equally sized and fully visible on the yellow hull, in this order left to right: JAPAN (white, centered red disc), CHINA (red, a large yellow star and four smaller yellow stars in the top left), MALAYSIA (red and white horizontal stripes, dark blue upper-left canton bearing yellow crescent and yellow star). No flagpoles. Make them legible and accurate. No text other than Jota Pê anywhere. No title, UI, border, watermark, people or sky. Match image 1's luminous crisp square clustered pixels, stepped edges, detailed arcade pixel-art finish throughout, not a 3D render.
```

#### Celular

```text
Use case: precise-object-edit. Make a very tall 9:17 portrait mobile phone background for an arcade title scene. Image 1 is the target to edit. Keep the image 1 original TALL canvas size, immaculate bright turquoise surface at the top, handheld pixel art style, scale, cobalt depths, corner coral, distant ruins, tropical fish and bubble trail. Change ONLY which submarine is in image 1: erase the old red-finned submarine AND the periscope completely. Replace it with the EXACT detailed golden yellow 'Jota Pê' submarine from image 2 with the same shape, paint, dark navy calligraphic inscription, national flags and shading as in image 2. Transfer the whole submarine from image 2 as faithfully as possible. It's facing left, bow pointing slightly down, a round solid yellow bow with warm little headlamp, continuous turquoise BLUE windshield high in its blue-roofed yellow wheelhouse, yellow fins, silver propeller, red side thruster and underslung gold cylindrical tank. Keep all lettering on its side exactly "Jota Pê" with a circumflex on ê, large and easy to read. Just beneath that name are three distinct equally sized flag decals from left to right: Japan (red dot centered on white), China (red with large yellow star and four small golden stars in the top left), Malaysia (fourteen alternating red and white stripes with a blue canton bearing a golden crescent and golden star).
The vehicle must be centered at x 50%, y 39% and fit entirely within x 14% to 86% and y 27% to 52% of this tall frame, matching image 1. Leave the TOP 24% unobstructed with its calm aqua sunbeams for the title and leave the LOWER 40% calm deep cobalt water with corner corals for separate buttons. No old submarine elements, no glass nose, no red fins, no periscope or portholes. No text anywhere except Jota Pê painted on the submarine. No menus or interface. No watermark. No additional objects. Full bleed bright, richly detailed, crisp pixel art, the same finish and luminous underwater colors as both references.
```

#### Tablet em pé

```text
Use case: precise-object-edit. Make a portrait 4:5 tablet game background, 1122 by 1402 composition. Image 1 is the target to edit. Keep the 4:5 canvas, same underwater colors, luminous turquoise surface and sunbeams, blue ocean, layered underwater ruins, tropical fish, shark, bubbles and crisp colorful corner corals and generous negative space. Change only the submarine. Remove the old glass-nosed submarine, its red fins and periscope. Replace with the EXACT "Jota Pê" submarine from image 2 with the same shape, details, colors, very clearly readable dark navy connected CURSIVE calligraphic inscription "Jota Pê" including the circumflex above the ê, and three flag decals as image 2. Transfer the whole submarine from image 2 as faithfully and precisely as possible. It's facing left, bow pointing slightly down, a round solid yellow bow with warm little headlamp, continuous turquoise BLUE windshield high in its blue-roofed yellow wheelhouse, yellow fins, silver propeller, red side thruster and underslung gold cylindrical tank. Below the painted name, three distinct national flag decals on the hull in this order: Japan (red disc on white), China (red with a golden star and four small golden stars in upper left), Malaysia (horizontal red and white stripes and a blue canton with yellow crescent and yellow star). No other text or lettering. No other objects.
The new submarine should be the same size as the original in image 1: center it at x 50%, y 40%, entirely inside x 26% through 74% and y 29% through 51% of the canvas. Leave the TOP 26% open turquoise water for a title to be added later. Leave the whole bottom third open rich cobalt seawater for game buttons added later, with just the coral in the two bottom corners. Keep the beautiful detailed 16-bit pixel art finish seen in the references. No title, UI, people, border or watermark.
```

#### Paisagem 4 × 3

```text
Use case: precise-object-edit. Adapt this exact supplied wide 16:9 arcade title background to a full bleed 4:3 landscape tablet screen, horizontal 4:3 aspect ratio, by extending the artwork vertically above AND below, without cropping anything off the left or right. Preserve the existing crisp detailed 16-bit pixel art, the golden submarine with the calligraphic Jota Pê on it, its yellow fins, bubbles, light, three flag decals, whole composition and palette exactly. The left 46% must be quiet empty deep cobalt water for a menu added later. On the right keep the yellow submarine facing left at x=70%, y=46%. Make it fit completely between x=47% and x=92%, y=30% to 64% with room to spare either side. Keep the printed name “Jota Pê” large and readable in the same dark navy cursive, with circumflex on the ê. Beneath the name on the golden hull it has three national flag decals side by side exactly as in the source: Japan, China (1 large + 4 small yellow stars on red), Malaysia (blue canton with gold crescent and star on red and white stripes), in that order. Preserve the exact underwater palette of the reference. Extend the shafts of turquoise light toward the top, cobalt deep water and distant shadowed formations downwards, keep the lively beautiful reef and corals along the bottom 16%, especially at the bottom right corner. Do not duplicate objects or add letters or UI. Do not change the submarine design. No borders, no interface, no logo. The only text is Jota Pê. True horizontal 4:3, neither square nor panoramic.
```

### Abertura anterior em paisagem

```text
Use case: illustration-story. Create the spectacular textless title screen key art for an ORIGINAL Brazilian underwater rescue arcade game, widescreen landscape 16:9. Hand-pixelled gorgeous 16-bit pixel art with crisp square pixel clusters, clean stepped contours, lovingly detailed arcade adventure game promotional art, 480x270 native pixel aesthetic enlarged nearest neighbor. The viewer is ENTIRELY UNDERWATER.
Composition is essential. The LEFT 47 percent of the frame is open quiet deep ocean (cobalt to indigo navy), low contrast and calm, negative space reserved for a title and buttons added later. On the RIGHT at x=72%, y=46% the heroic submarine fills about 42 percent of the width, entirely visible, moving dynamically toward the LEFT and slightly down, three-quarter side view, trailing a beautiful foamy curved stream of tiny white bubbles behind its rotating rear propeller to the upper right. Its silhouette reads instantly: chunky compact rounded golden yellow rescue submersible, orange shaded underside, navy seams and panel lines, one big domed highly reflective cyan blue glass windshield on the left nose, two small circular aqua side portholes, red tail fins, short bent periscope, white stripe with a red rescue cross. A small warm headlamp lights a narrow short path beneath the nose. No people inside. A school of tiny tropical fish swims around it to give scale. Distant silhouette of a sleek shark in profile far below. Bright aqua turquoise surface ripples and white tropical sun shafts enter from overhead near top RIGHT, around the yellow submarine. Dark distant sea stacks, layered hazy blues reveal vast depth below. Spectacular lush detailed pixel-art orange, crimson, lavender and turquoise coral, anemones, soft green seaweed growing on deep blue rocks frame just the BOTTOM 15% corners and right edge of artwork. Saturated harmonious palette of rich lapis and turquoise, touches of violet in shadows, amazing reflected cyan light on shiny yellow. Evocative adventurous retro Japanese arcade craft. Absolutely NO lettering or words, no logo or UI, no border, no watermark, no clouds or air, no flat vector shapes, no blur, no 3D rendering. Keep the left half mostly calm rich blue water.
```

### Âncora na faixa branca da abertura

```text
Use case: precise-object-edit. Make only one tiny graphic adjustment to this underwater arcade game key art. Change the red plus sign painted on the white stripe on the submarine to a clean dark navy blue nautical anchor silhouette. The white band remains and the anchor must be small, simple, clear and visibly an anchor, with curved flukes. No cross symbol anywhere. Everything else MUST REMAIN IDENTICAL, especially the widescreen composition with empty deep blue water on the left, the colors, the submarine proportions and position, coral, bubble trail, stepped pixel art edges and detail. No text.
```

### Celular em pé

```text
Use case: style-transfer. Adapt this original pixel art underwater title illustration from landscape to a TRUE tall portrait mobile phone wallpaper 9:19. The same compact yellow rescue submarine with red fins, blue glass, navy nautical anchor on a white side stripe and golden periscope must be centered at x=50% y=42%, facing left, entirely visible, about 70% of the picture WIDTH, its bubbles arcing up and right. The top 22 percent is open turquoise blue water with filtered sunbeams, calm space for a title to be added later. The submarine, tiny vivid tropical fish and little shark silhouette are all in the middle above y=58%. Below the hero is clean, dark, quiet deep ultramarine blue open water in the center of the lower third where game buttons will go later. A richly detailed low border of glowing coral and rocks only at the very bottom and narrow outer corners. Faint layers of ruins far away in the midground. Preserve the reference's crisply stepped 16-bit pixel art, colors and overall scale of detail, stylized luminous rays, not a 3D render. Full bleed vertical screen. NO text, NO logo, no UI, no border.
```

### Tablet em pé

```text
Use case: precise-object-edit. Extend the supplied tall vertical mobile background horizontally on BOTH sides to create a wider nearly square 4:5 tablet composition, allowing the corner coral and underwater colors to continue wider to the left and right edges. Keep the existing vertical composition very close. The little yellow submarine in the exact same style at x=50%, y=39% now occupies about 46% of the width and only 21% of the height. Keep its curved bubble trail on the right, dark navy anchor symbol, red fins, shiny turquoise glass. The top 23% is open blue water with tropical light rays. A few lovely schools of tiny colorful fish and distant silhouettes of ruins on both far sides at the middle. Lower third is quiet negative space in rich deep ocean blue in the center, with the beautiful detailed orange, purple and turquoise corals restricted to both BOTTOM corners and extreme edges, so a menu added later will remain clear. Entirely underwater. Full-bleed, crisp chunky 16-bit pixel art. No text, no marks or typography, NO UI whatsoever. No bars, no frame.
```

### Recife da partida

```text
Use case: illustration-story. Extremely wide 16:9 horizontal, full bleed 2D pixel art BACKGROUND PLATE for a side-view submarine arcade game. This is an environment only. The camera is underwater, strictly side-on, a spacious open ocean in a tropical Atlantic volcanic archipelago. Entirely underwater. No sky or land above water, no ships, no diver, no submarines, no sharks, no fish, no bubbles or critters at all, no UI. Do not frame with a cave.
Style: gorgeous handcrafted 16-bit pixel art made from deliberate square pixel clusters, clean stepped contours, native 480x240 pixel aesthetic enlarged nearest neighbor, consistent pixel density, beautiful retro arcade quality, horizontal wide game stage. Clear bright marine cyan rippling underside of the water surface ONLY across the very top 3 percent of the frame, tinting the top edge turquoise with a few almost white highlights. Subtle diagonal rays of aqua sunlight streaming softly from above, fading down into vibrant rich marine cobalt blue and deep ultramarine water. Middle 80 percent of the frame must be EMPTY tranquil clear medium and deep BLUE water leaving large negative space for game action, with just the most subtle, distant misty silhouettes of submerged pillars and sunken stone arch formations emerging from depths, atmospheric layers, no hard contrast there. Very bottom 12 percent is the lush beautiful reef silhouetted against the open water: dark navy jagged rocks, purple tube corals, small amber and vermilion fan corals and bits of turquoise kelp with luminous rims, more coral at both bottom corners. A small distant submerged stone ruin in the lower left. Keep the seafloor low, shallow, horizontal and richly detailed at BOTTOM EDGE, edges and center wide open for sprites. Strong vertical depth and a balance of light and dark. Avoid noise or clutter, dramatic bright spots in center, solid black or muddy areas, no text, no marks, no border.
```

### Logotipo transparente

```text
Use case: logo-brand. Design the beautiful original pixel art video game title logotype "SUBMARÉ", one word in one straight line. Spelling exactly S U B M A R É, include the acute accent slanting up to the right above the final E and each letter precisely once. Transparent alpha background. A wide, compact horizontal arcade game logo, slight upward dynamic slant, intended for a rich royal blue underwater scene. Thick custom block capital 16-bit pixel letters, with angular cut corners, stepped pixel curves. The faces of the letters have a brilliant white pearl top with crisp light cyan shading along the lower third like a wave of turquoise ocean water running through the entire word, slightly offset solid blue extrusion below, bold very dark midnight navy outline around each and a thin golden yellow-orange keyline around the group silhouette. Four tiny four-point pixel gleams in white, a few small playful turquoise pixel bubble rings near the sides. The chunky word itself is the entire logo. Carefully kerned. Sharp clean square pixel clusters, professionally hand-drawn retro arcade typography. High contrast and easily legible at thumbnail size. No additional words, no objects, no plaque, no ribbons, no second line, no characters, no outside shadow, no fog, no backdrop. Centered in a landscape aspect ratio on true transparency with breathing room all around.
```
