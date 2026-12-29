# Arte do Tabelinha

O pacote `tabelinha-arremesso-e-arvores.zip` forneceu o [arremesso do Bobeto](../public/assets/jogadores/bobeto-arremesso.png), o [arremesso do Rotário](../public/assets/jogadores/rotario-arremesso.png) e o primeiro trecho da [faixa de árvores](../public/assets/camadas/arvores.png). Os prompts abaixo permitem gerar variações alinhadas com a arte do jogo.

## 1. Bobeto arremessando

Anexe [a folha de recepção do Bobeto](../public/assets/jogadores/bobeto-recepcao.png) ao Nano Banana e envie este texto.

> Use a imagem anexa como referência de identidade, anatomia, posição da câmera, uniforme e acabamento. Produza uma animação de arremesso em cinco quadros estáticos consecutivos, da esquerda para a direita, em um PNG transparente de 3360 × 576 px. Cada célula mede 672 × 576 px, sem espaço entre as células. Mantenha o jogador 7 de perfil para a direita, com a mesma pele, cabelo, camisa amarela, calção azul, meiões brancos e chuteiras da referência. Use pixels nítidos e a mesma paleta em todos os quadros.
>
> Quadro 1, postura de espera com as mãos à frente. Quadro 2, braço de arremesso recuado e tronco girado. Quadro 3, transferência de peso e impulso para a frente. Quadro 4, braço estendido no instante da soltura. Quadro 5, continuação do gesto e equilíbrio com a perna de trás.
>
> Em cada célula, conte as coordenadas a partir do canto superior esquerdo. A âncora no chão é x=336, y=538. Na pose de espera, o cabelo começa em y=126. No quadro 4, a mão que solta o objeto fica centrada em x=564, y=272. Mantenha as mãos vazias em toda a sequência. Fundo transparente real. Sem objeto, avião, disco, sombra, balão, texto, grade, divisórias, barras ou cenário.

Guarde o resultado como `bobeto-arremesso.png`.

## 2. Rotário arremessando

Anexe [a folha de recepção do Rotário](../public/assets/jogadores/rotario-recepcao.png). Use o mesmo texto da etapa 1 com estas substituições.

| Elemento | Valor para Rotário |
| --- | --- |
| Jogador | 11, com pele e cabelo da própria referência |
| Topo da cabeça em espera | y=125 |
| Centro da mão no quadro 4 | x=570, y=265 |
| Nome sugerido | `rotario-arremesso.png` |

Mantenha a resolução e a altura da folha de entrada. O jogo já aplica a proporção de 50% na hora de desenhar e calcular o contato. Ambos arremessam para a direita.

## 3. Camadas de paralaxe

As três faixas preservam a altura e a paleta dos desenhos originais. As extensões foram geradas com ImageGen. Para acrescentar um trecho, use os dois lados do encaixe como referência, alinhe a base e recorte pelo contorno da vegetação ou do relevo. Confira as bordas sobre fundos claros e escuros.

| Faixa | Resolução | Enquadramento |
| --- | --- | --- |
| [Serras](../public/assets/camadas/serras.png) | 3337 × 209 px | O desenho central preserva o Cristo e o Pão de Açúcar. As encostas laterais dão espaço para a câmera percorrer um único panorama. |
| [Metrópole](../public/assets/camadas/metropole.png) | 7864 × 222 px | O centro se liga ao mercado, ao porto, ao jardim botânico e ao estádio. A base fica atrás das copas. |
| [Árvores](../public/assets/camadas/arvores.png) | 7920 × 209 px | A figueira, o ipê, as araucárias e a quaresmeira se alternam com as palmeiras originais. |

As faixas de cidade e árvores voltam ao início sem espelhamento. Para conferir a volta, encoste uma segunda cópia à direita da primeira. Na faixa atual, as 36 linhas inferiores da mata são opacas em toda a largura e cobrem a base da cidade.

### Novo trecho de vegetação

Anexe [a margem do Rio Negro](../public/assets/pontes/rio-negro.png) como referência de vegetação e [as serras](../public/assets/camadas/serras.png) como referência de escala e paleta.

> Crie uma faixa horizontal independente de árvores tropicais em pixel art, PNG RGBA de 1536 × 209 px. Use as palmeiras e copas da margem esquerda do Rio Negro como referência. Varie as alturas, as silhuetas e os espaços entre os grupos de árvores. A base da vegetação encosta na borda inferior e as laterais devem se encaixar em repetição horizontal contínua. Preserve o contraste das folhas com o céu e os pixels bem definidos. Deixe transparente toda a área fora da vegetação, inclusive entre folhas e troncos. Sem céu, montanhas, construções, ponte, água, grama, pessoas, texto ou interface.

Use o resultado como um trecho da faixa de árvores. Preserve o encaixe das duas extremidades ao exportar o conjunto como `arvores.png`.

## 4. Margens entre as pontes

A ordem em [scenery.js](../public/js/scenery.js) forma um ciclo. Cada PNG em [margens](../public/assets/margens/) liga a extremidade direita da primeira ponte à esquerda da seguinte. A geração com ImageGen usa os dois [sprites originais](../public/assets/pontes/) juntos como referência.

| Par de pontes | Elementos da margem |
| --- | --- |
| [Estaiada e Golden Gate](../public/assets/margens/estaiada--golden-gate.png) | Mirante com cerca de madeira e ciprestes |
| [Golden Gate e JK](../public/assets/margens/golden-gate--jk.png) | Cais, cobertura branca e ipê-amarelo |
| [JK e Desvio](../public/assets/margens/jk--desvio.png) | Escadaria de pedra entre o ipê e as casas |
| [Desvio e Rio Negro](../public/assets/margens/desvio--rio-negro.png) | Ilha com coqueiro e canoa |
| [Rio Negro e Luís I](../public/assets/margens/rio-negro--luis-i.png) | Barco rabelo junto aos socalcos |
| [Luís I e Hercílio Luz](../public/assets/margens/luis-i--hercilio-luz.png) | Arco natural de pedra e buganvílias |
| [Hercílio Luz e Madeira](../public/assets/margens/hercilio-luz--madeira.png) | Trapiche de pesca com rede e cestos |
| [Madeira e Newton Navarro](../public/assets/margens/madeira--newton-navarro.png) | Jangada na praia entre as dunas |
| [Newton Navarro e 25 de Abril](../public/assets/margens/newton-navarro--25-de-abril.png) | Moinho no caminho para o bonde |
| [25 de Abril e Estaiada](../public/assets/margens/25-de-abril--estaiada.png) | Jardim com coreto e jacarandá |

Cada arquivo tem duas faixas de mesma altura, com a linha da água na base de cada uma. A faixa de cima mostra a ligação completa. Na de baixo, a metade esquerda encerra a última ponte e a direita inicia a primeira. Deixe o centro dessa faixa transparente para os dois recortes terminarem dentro da água. A tela inicial usa as pontas de dois arquivos vizinhos.

Para criar ou substituir uma margem, mantenha a vista de perfil, a luz do alto à esquerda e as cores dos dois sprites. Desenhe só a terra e os elementos da margem. A água, o céu e os reflexos são desenhados pelo jogo. Deixe os vãos entre estacas, sob arcos e ao redor da vegetação com alfa zero.

Cada ponte mede 650 unidades do jogo e a distância entre centros é de 798. A faixa cobre as 148 unidades de água entre elas e inclui 30 de cada extremidade, num total de 208. Para exportar, use a escala da ponte com maior largura em pixels e arredonde separadamente as larguras das duas extremidades e do trecho central. Os arquivos atuais medem 487 ou 443 px de largura. Copie os pixels de contato das pontes e faça o recorte pelo contorno da vegetação e das pedras. Use vizinho mais próximo, paleta indexada e alfa de 0 ou 255.

## Conferência antes de usar

- Abra cada PNG sobre cores claras e escuras. O quadriculado do editor deve desaparecer ao trocar o fundo.
- Confira a escala de cada quadro, o número na camisa e o alinhamento das chuteiras. Se a ferramenta errar a resolução, exporte as cinco poses individualmente e monte a faixa em um editor de pixel art, com interpolação por vizinho mais próximo.
- Para medir a soltura, abra o quarto quadro isoladamente. Confira o centro da mão na própria célula. O avião será desenhado pelo jogo.
- Rode `npm run test:browser -- games/frisbee` na raiz. Confira a abertura e o voo em retrato e paisagem. Observe os dois lados de cada margem, os reflexos e a volta da 25 de Abril para a Estaiada.
- As âncoras de cada quadro estão em [poses.js](../public/js/poses.js). A ordem das camadas está em [scenery.js](../public/js/scenery.js) e o desenho usa as mesmas coordenadas de contato em [renderer.js](../public/js/renderer.js).
