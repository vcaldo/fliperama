# Como gerar as poses de arremesso e a faixa de árvores

O jogo já usa o [arremesso do Bobeto](../public/assets/jogadores/bobeto-arremesso.png), o [arremesso do Rotário](../public/assets/jogadores/rotario-arremesso.png) e a [faixa de árvores](../public/assets/camadas/arvores.png) do pacote `tabelinha-arremesso-e-arvores.zip`. Os prompts abaixo permitem gerar variações alinhadas com os sprites de corrida e recepção.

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

## 3. Vegetação para a paralaxe

Anexe [a margem do Rio Negro](../public/assets/pontes/rio-negro.png) como referência de vegetação e [as serras](../public/assets/camadas/serras.png) como referência de escala e paleta.

> Crie uma faixa horizontal independente de árvores tropicais em pixel art, PNG RGBA de 1536 × 209 px. Use as palmeiras e copas da margem esquerda do Rio Negro como referência. Varie as alturas, as silhuetas e os espaços entre os grupos de árvores. A base da vegetação encosta na borda inferior e as laterais devem se encaixar em repetição horizontal contínua. Preserve o contraste das folhas com o céu e os pixels bem definidos. Deixe transparente toda a área fora da vegetação, inclusive entre folhas e troncos. Sem céu, montanhas, construções, ponte, água, grama, pessoas, texto ou interface.

Guarde o resultado como `arvores.png`.

## Conferência antes de usar

- Abra cada PNG sobre cores claras e escuras. O quadriculado do editor deve desaparecer ao trocar o fundo.
- Confira a escala de cada quadro, o número na camisa e o alinhamento das chuteiras. Se a ferramenta errar a resolução, exporte as cinco poses individualmente e monte a faixa em um editor de pixel art, com interpolação por vizinho mais próximo.
- Para medir a soltura, abra o quarto quadro isoladamente. Confira o centro da mão na própria célula. O avião será desenhado pelo jogo.
- Coloque duas cópias da faixa de árvores lado a lado e confira a emenda.
- As âncoras de cada quadro estão em [poses.js](../public/js/poses.js). A ordem das camadas está em [scenery.js](../public/js/scenery.js) e o desenho usa as mesmas coordenadas de contato em [renderer.js](../public/js/renderer.js).
