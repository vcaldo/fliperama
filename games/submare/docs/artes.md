# Arte do Submaré

A identidade visual foi criada para este projeto com o gerador de imagens do ChatGPT. Os comandos originais de geração e ajuste estão ao fim deste arquivo. A abertura, o recife e o logotipo são imagens independentes. Os personagens em movimento são desenhos originais feitos em [JavaScript](../public/js/sprites.js). A fonte [Jersey 10](../public/assets/jersey-10.woff2) veio do Hugatto, sob a [SIL Open Font License 1.1](../public/assets/OFL.txt).

| Arquivo | Uso |
| --- | --- |
| [Abertura](matrizes/abertura.png) · [Celular](matrizes/vertical.png) · [Tablet](matrizes/tablet.png) | Matrizes de tela cheia. A faixa da esquerda ou a base ficam livres para o menu. |
| [Recife](matrizes/recife.png) | Fundo da partida. O céu, o barco, a água, os peixes, a iluminação e as partículas são camadas desenhadas pelo jogo. |
| [Submarino](submarino.png) · [Quadros da hélice](submarino-quadros.png) | O sprite do jogador segue o perfil do [Asherah](https://en.wikipedia.org/wiki/Asherah_%28submarine%29), com a lateral sem inscrições. O desenho de 56 × 32 pixels está ampliado 8 vezes no PNG. A animação tem 12 quadros de 168 × 96 pixels, organizados em 4 colunas e 3 linhas. |
| [Logotipo](matrizes/logo.png) | PNG transparente original de 2172 × 724. A [versão web](../public/assets/logo.png) tem 1280 × 427. |
| [Capa](capa.png) | PNG de 640 × 360 para o cartão do jogo no BotFather. |
| [Avatar](avatar.png) | PNG de 1024 × 1024 para a identidade do jogo. O submarino cabe no recorte circular. Preserve a foto do bot compartilhado. |
| [Ícone](../public/assets/icone.png) | PNG de 96 × 96 para a aba do navegador. |
| [Demonstração GIF](demo.gif) | 640 × 360, 25 quadros por segundo, 11,8 s, repetição infinita. |
| [Demonstração MP4](demo.mp4) | H.264, 960 × 540, 60 quadros por segundo, 11,8 s, sem áudio. |

## Efeitos sonoros

Os [nove efeitos do jogo](../public/sounds/) foram recodificados a **30% da amplitude original**. Após a decodificação, a amplitude RMS de cada efeito ficou entre 29,86% e 30,05% da original. Cada um manteve a mesma quantidade de amostras. O MP4 e o GIF do cartão ficam sem som.

Para gerar os MP3, extraia a pasta `sounds/` do ZIP fornecido. Na raiz do projeto, com FFmpeg e libmp3lame disponíveis, passe o caminho dessa pasta ao [conversor](sounds.mjs).

```sh
node games/submare/docs/sounds.mjs "/caminho/para/sounds"
```

O conversor verifica o SHA-256 dos nove originais antes de gravar, para evitar uma segunda redução. Ele aplica o fator 0,30, exporta em mono a 44,1 kHz com taxa variável e confere a duração e a amplitude RMS de cada arquivo. O [teste de navegador](../tests/audio.spec.js) verifica a reprodução direta, o silenciamento e a retomada durante a partida.

## Gerar os arquivos

Na raiz, com Node.js 20.10 ou superior, dependências instaladas, Chromium do Playwright e FFmpeg com libwebp e libx264 disponíveis no PATH, execute os comandos abaixo.

```sh
node games/submare/docs/art.mjs
node games/submare/docs/sprites.mjs
node games/submare/docs/demo.mjs
```

Ao mudar o desenho do submarino em [sprites.js](../public/js/sprites.js), rode apenas [sprites.mjs](sprites.mjs) para atualizar os dois PNGs. O [teste do sprite](../tests/sprites.spec.js) compara cada quadro do jogo com a imagem exportada.

[art.mjs](art.mjs) exporta as matrizes para WebP de qualidade 94 e gera os PNGs finais. Apenas a pasta [public/assets](../public/assets/) é servida. [demo.mjs](demo.mjs) abre um servidor de desenvolvimento temporário, joga a [sequência de seis resgates](../tests/course.js) com o teclado no Chromium, captura o navegador, fecha o contexto e codifica os quadros. O vídeo corta 1,44 s da primeira recarga e mantém a partida seguinte em velocidade normal. A gravação mostra apenas a identidade local `dev`.

A [documentação do Telegram Games](https://core.telegram.org/bots/games) descreve a foto de apresentação e a animação opcional do cartão. As medidas aqui seguem o padrão do Fliperama. Confirme no diálogo de cadastro do BotFather a aceitação do formato, tamanho e duração atuais antes da publicação. O cadastro real permanece pendente.

## Prompts das matrizes

### Abertura em paisagem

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
