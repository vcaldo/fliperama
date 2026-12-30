# Prompts dos fundos do Hugatto

As 42 imagens de origem foram geradas com a ferramenta nativa `image_gen` do Codex. Cada chamada reúne três trechos, nesta ordem.

1. Use a instrução comum de **Panoramas** ou **Emendas**.
2. Acrescente a instrução da camada desejada.
3. Acrescente o trecho da mesma camada para o lugar ou o par de lugares.

Separe os trechos com quebras de linha. Use `transparent_background: false` para a atmosfera e `transparent_background: true` para as duas outras camadas. O [guia de arte](arte.md#cenários) descreve as referências, o recorte, o alinhamento e a exportação.

## Panoramas

Anexe a mesma imagem do cenário em `264b635` nas três chamadas do lugar.

### Instrução comum

> Use case: stylized-concept. Asset type: Hugatto, arte final para jogo de voo lateral. Imagem 1 é a referência aprovada de composição, identidade, escala e luz. Panorama MUITO LARGO em perfil, proporção 3:1 de uma margem à outra, em pixel art 16-bit. Preserve os marcos, a paleta e a iluminação do panorama anexado em suas respectivas camadas. Enriqueça a textura com detalhes legíveis em movimento. A paisagem se organiza em três camadas de mesma perspectiva e escala, atmosfera ao longe, marco principal no plano intermediário e detalhes próximos junto às bordas e à base. Deixe o corredor de voo visualmente limpo. Pixels nítidos, agrupados em blocos intencionais e linhas em degraus, matizes luminosos e sombras coloridas, sem borrão ou 3D, acabamento de cenário de arcade feito à mão. Sem interface, vinheta, moldura, personagem do jogo, torres de obstáculos, legenda ou marca d'água. Entregue SOMENTE a camada especificada, um único panorama horizontal, sem divisórias.

### Instruções por camada

**Atmosfera**

> CAMADA 1/3, somente atmosfera ao longe. Imagem inteiramente OPACA, ocupando todo o quadro até a base e as laterais. O espaço transparente de cima da referência deve ser preenchido. O marco e detalhes próximos serão sobrepostos depois, por isso omita-os totalmente. Faça os 60% superiores amplos, claros, de baixo contraste e quase vazios no centro, com belos recortes de luz ambiente e textura leve junto às bordas. Concentre a paisagem distante no terço inferior. Sem texto.

**Marco**

> CAMADA 2/3, somente o marco e o plano intermediário, como um recorte RGBA com transparência real, com a silhueta superior livre. Céu e todo o vazio com alfa zero, sem simular xadrez, sem fundo colorido. Composição ancorada na borda INFERIOR, de ponta a ponta da esquerda à direita, sem margem na base ou nas laterais. Deixe aproximadamente a metade superior do quadro transparente para o voo. Concentre o marco no centro para funcionar no recorte vertical central. Frente próxima e atmosfera serão camadas independentes.

**Primeiro plano**

> CAMADA 3/3, faixa de detalhes de primeiro plano isolados para rolar junto ao rodapé. PNG RGBA com TRANSPARÊNCIA REAL acima, entre e ao redor dos elementos. Nada de fundo, xadrez falso, horizonte, céu, edifícios ou cena completa. Gere apenas uma franja panorâmica muito baixa e comprida ancorada na borda INFERIOR, com pequenos agrupamentos separados por longos vãos transparentes, ritmos variados e uma silhueta assimétrica. A altura máxima deve ser 15% do quadro e a parte central deve ser ainda mais baixa. Deixe os 85% de cima TOTALMENTE transparentes. Sem texto.

### Rio de Janeiro

**Atmosfera**

> Rio de Janeiro numa manhã ensolarada de luz dourada e brisa azul turquesa. Gradação em degraus de azul intenso no topo a celeste e creme no horizonte. Finas estrias e pilhas de cúmulos marfim com sombras lavanda e água-marinha junto às laterais, recortando luz solar suave. No baixo horizonte nebuloso, recortes sobrepostos das serras azuladas da baía, mínimas torres do centro do Rio ao longe e um pouco de mar turquesa com fagulhas de sol. Exclua os morros próximos, Pão de Açúcar, bondinho, casario próximo e barcos.

**Marco**

> Rio de Janeiro. Dê destaque ao maciço dourado do Pão de Açúcar com rocha sulcada, mata atlântica iluminada e pequeno bondinho vermelho visível no cabo à sua direita. Traga esse grupo da esquerda da referência para o centro, com o pico a x=48% e o bondinho a x=54%. Recorte limpo em volta da pedra e dos fios. Morros verdes menores nas laterais com casinhas de cores vivas, prédios brancos de orla, uma linha de palmeiras, a faixa de mar azul-turquesa nos 13% inferiores com reflexos de sol e dois veleiros brancos. Luz quente da manhã. Sem textos, sem moldura de folhas.

**Primeiro plano**

> Rio de Janeiro. Detalhes vistos de perto na orla da baía. Três ou quatro pequenos grupos alternados de folhas tropicais de costela-de-adão verde petróleo, verde esmeralda e amarelo-limão em contraluz, com poucas flores de hibisco cor coral e rochas baixas iluminadas. Deixe aberturas para o mar. Nada de mar desenhado, barcos, morros, solo contínuo ou árvores altas.

### UnB

**Atmosfera**

> Brasília, campus UnB às margens do lago Paranoá. Céu de cerrado azul cobalto a azul celeste e creme no horizonte, com duas massas altas de cúmulos ao longe emoldurando a imagem e algumas pequenas nuvens claras no terço central. Cerrado verde azulado em suaves colinas distantes, cidade moderna de Brasília com blocos brancos diminutos em escala de horizonte e ao lado direito a ponte JK de três arcos sobre o lago cor azul cerúleo. Reflexos. Nada de campus, barcos ou árvores próximas.

**Marco**

> UnB, campus de Brasília na margem do lago Paranoá. Vista de perfil com gramados verde claro. No centro exato, destacar a icônica Oca do auditório de cúpula redonda canelada e o prédio adjacente de cobertura escultórica de concreto branco do Teatro de Arena, como nesta referência. Imediatamente à esquerda o longo Minhocão de brises verticais de concreto descrevendo a curva, à direita volumes geométricos vermelhos e o prédio brutalista. Árvores autóctones de copa redonda, ipês amarelos e rosa e sombras verde-azuladas, caminhos claros. Nos 12% inferiores lago azul com reflexos em traços horizontais, um veleiro branco. Preserve a leitura das formas modernistas em retrato. Sem texto. Não inclua horizonte distante ou ponte.

**Primeiro plano**

> Orla do lago da UnB. Quatro grupos espaçados em ritmos diferentes de capim de beira d'água em verdes e azuis escuros com pequenas flores amarelas, pedras baixas, tímidos galhinhos de ipês rosa na ponta. Vãos de transparência para enxergar o lago. Sem árvores altas, sem chão contínuo ou água.

### Itaú

**Atmosfera**

> Ambiente do átrio moderno do Itaú. Ar e luz azul serena pela manhã, gradação de azul safira no alto até céu claro com finos cúmulos dourados. Na metade inferior, grande pano de vidro azul celeste com reflexos de laranja solar, montantes azul-petróleo finos, com vista suave para as copas e para edifícios de escritórios distantes. Fachada interna com treliças metálicas em perspectiva só no topo e nas duas bordas, fachos quentes de sol oblíquo. O centro é predominantemente céu aberto através do vidro. Nada de móveis, letreiros, logotipos ou painéis opacos ao centro.

**Marco**

> Itaú, moderno saguão corporativo. A parede de vidro atrás é uma camada separada. Recrie o átrio aberto, com mezaninos de vidro, treliças de aço azulado e lâmpadas quentes só nas laterais. Ao centro EXATO, o marco: painel vertical laranja vivo com o logotipo da referência, quadrado azul marinho com cantos redondos e as letras amarelas exatas “Itaú”, com acento no ú. O letreiro deve ser único, grande e legível sobre o balcão da recepção. Torres de plantas de interior ao lado, conjuntos de poltronas laranja e azul-petróleo, mesas com telas e caixas eletrônicos nas laterais. Piso de mármore com reflexos âmbar e azul até a base. Transparência real acima, atrás do logo e nos vãos, sem céu, molduras de teto contínuas ou outras palavras.

**Primeiro plano**

> Saguão corporativo do Itaú, detalhes de vasos baixos com folhagens verde-petróleo em jardineiras retangulares de madeira com luz laranja, pequenos pufes cor de laranja e azul marinho espaçados, brilhos de luz ambiente no rodapé. Grupos em tamanhos diferentes, com grandes intervalos de transparência pura para preservar a vista do piso. Sem mesa alta nem parede.

### Maracanã

**Atmosfera**

> Maracanã, crepúsculo sobre o estádio. Amplo céu aberto vibrante em camadas de índigo, lavanda, rosa coral e pêssego dourado no horizonte, grandes nuvens alongadas com bordas incandescentes e formas em degraus finos, raios de luz quase imperceptíveis. Ao fundo nos 18% de baixo apenas silhuetas azul-violeta dos morros cariocas e as primeiras luzinhas na bruma. Somente a atmosfera vista sobre o Maracanã. NÃO desenhe o estádio, arquibancada, postes de luz nem campo.

**Marco**

> Dentro do Maracanã na hora dourada. O centro emoldura um grande placar com o escudo do Flamengo em listras pretas e vermelhas, monograma branco CRF, nítido e central, com a arquibancada rubro-negra cheia. Curva inconfundível da cobertura em elipse côncava do Maracanã iluminada por refletores brancos e toques quentes de luz vermelha na lona. Transparência acima da cobertura. Torcida rubro-negra como pequenos pontos pixelados em faixas agrupadas, bandeirões diagonais e uma discreta fumaça vermelha nos cantos, sem letras extras. Faixa de gramado verde com linhas brancas e minúsculas figuras de jogadores no gramado, até a margem de baixo. Manter a leitura da cobertura, do placar e do gramado no recorte estreito central.

**Primeiro plano**

> Na lateral do campo do Maracanã, visto de perfil, primeiro plano de uma pequena grade tubular de metal azul-escuro com tecidos rubro-negros pendurados e dobrados, duas bandeirinhas onduladas pequenas em listras horizontais vermelhas e pretas em hastes curtas, pontos de luz dos refletores, alguns tufos de relva, tudo muito baixo e espaçado. Sem arquibancada, pessoas, campo, letras ou marcas.

### Hugo’s Mansion

**Atmosfera**

> Brasília, a margem nobre do Lago Paranoá numa tarde dourada luminosa. Céu azul-turquesa com nuvens cor de damasco e creme, luz quente que recorta as bordas e percorre a água, transição cuidadosa em tons de ciano suave no centro. Colinas verde-azuladas do cerrado, linha diminuta de prédios brancos modernos ao fundo, ponte JK de três arcos bem ao longe à direita. Lago azul calmo com reflexos dourados e um rastro de brilho. Sem mansões ou árvores próximas.

**Marco**

> Hugo's Mansion às margens do Lago Paranoá. No centro exato, destacar a suntuosa mansão neoclássica creme de dois pisos, telha de barro laranja, janelões azuis em arco e sacada de ferro, palmeiras altas aos lados como a referência. No seu portão frontal inscrições grandes e nítidas: exatamente “HUGO'S MANSION”. Caminho de pedra com escadaria até o pequeno cais, jardim aparado, ciprestes e ipês rosa e dourados. Villas menores e quadra de tênis discreta nas extremidades, reflexo no lago de água azul vivo na faixa inferior de 13%, lancha branca pequena. Tarde dourada luminosa. Sem outras palavras, ponte ou prédios distantes.

**Primeiro plano**

> Margem particular do lago diante da mansão. Quatro grupos espaçados de pequenas sebes esculpidas verde jade em vasos ornamentais de pedra marfim com buganvílias cor-de-rosa, e mourões de madeira baixos de um cais com argolas e cordas. Luz dourada. Deixe vãos de transparência para o lago, sem edifícios, sem escadaria ou água pintada.

### Quarto

**Atmosfera**

> Atmosfera do alto de uma suíte elegante da mansão, em luz de fim da tarde. Grande janela panorâmica de vidro claro de parede inteira voltada para um extenso céu azul lavanda, rosa e dourado com nuvens claras vistas lá fora e uma linha de árvores verde-água ao longe, um pouco de lago. Reflexos muito sutis de luz âmbar oblíqua no vidro. Moldura de sanca de madeira clara somente no alto, cortinas de linho marfim iluminadas apenas nas extremidades. Vidraça central ampla e livre como céu, sem móveis, carro ou pessoas.

**Marco**

> Quarto de luxo em corte lateral com o detalhe divertido da referência: no centro exato uma pequena carroça elétrica de golfe branca e verde, vista de perfil apontando para a esquerda, capota creme, rodas pretas, pequeno entregador adulto de terno escuro ao volante e baú de entregas vermelho atrás. O carrinho deve caber por inteiro no recorte vertical central. Logo à esquerda cama de casal com colcha marfim e bege texturizada, cabeceira estofada e abajur dourado. Ao fundo vão amplo com cortinas, no lugar das janelas use transparência real para revelar a vista do lago. Nos extremos laterais sofá e mesa gamer com telas púrpura, porta do corredor de madeira. Piso de tábuas envernizadas até a base, com reflexos dourados e tapetes. Sem teto central, sem céu, sem letras.

**Primeiro plano**

> Quarto de luxo. Na borda inferior, quatro grupos separados por espaços livres com pequenas plantas de folhagem azul-esverdeada em vasos de cerâmica bege ao lado de pufes de veludo em caramelo com costura dourada, livros empilhados, pontas de um tapete persa de franjas, luz quente nas bordas. Deixe o piso e todo fundo realmente transparentes. Sem móveis altos, pessoas, carrinho, cama ou parede.

### Podcast

**Atmosfera**

> Interior acolhedor do bar de podcast ao anoitecer. Ambiente noturno do estúdio de pé direito alto, parede de tijolinho de baixo contraste em tons violeta ameixa e azul-noite, recortes de luz âmbar e pêssego vindos de delicadas lâmpadas Edison suspensas só nos dois extremos, vigas de madeira e finos tubos de cobre no topo. Uma larga claraboia horizontal com vista para o céu roxo e rosa do anoitecer no alto. A textura de fundo do centro é sutil e tranquila, com luz difusa azul-violeta e cobre. Sem letreiros, mesas, pessoas ou equipamentos próximos.

**Marco**

> No BAR PODCAST como na referência. Centralize o set de gravação do programa: duas pessoas adultas com fones de ouvido em lados opostos da mesa de madeira, microfones em braços pretos, entre dois ring lights brancos e uma pequena câmera em tripé. Acima e perto deles ao centro um único letreiro luminoso de neon âmbar e vermelho em três linhas exatamente “BAR” / “PODCAST” / “AO VIVO”, nítido. Ambiente íntimo de luz quente com sombras violeta. Laterais povoadas por balcão de garrafas, banquetas altas, pequenos grupos de adultos conversando em mesas e sofás de couro vermelho como na referência. Piso de madeira até a base com reflexos. Sem outras palavras, sem paredes ou teto, vãos entre pessoas, cadeiras e equipamentos realmente transparentes.

**Primeiro plano**

> Bar de podcast com iluminação quente e sombras ameixa. Quatro pequenos grupos espaçados de detalhes de balcão e mesas redondas escuras de madeira, copos de cerveja dourada com espuma, pequenas luzes de mesa douradas e folhas pendentes de plantas em vasos verde-petróleo. Níveis baixos, vãos grandes e transparentes para o piso. Sem cadeiras altas, letreiros, equipamentos ou pessoas.

## Emendas

Anexe os dois panoramas compostos na ordem do voo e a guia com as duas pontas da camada em edição.

### Instrução comum

> Use case: compositing. Arte final para Hugatto, jogo de voo lateral. Crie uma faixa de ligação em pixel art 16-bit entre os dois cenários anexados. À esquerda, continue exatamente a extremidade direita do cenário de saída. À direita, encaixe a extremidade esquerda do cenário de chegada. Mantenha a perspectiva de perfil, a linha de base, a escala e a densidade de pixels nos encaixes. Faça a luz, a paleta e os elementos da paisagem mudarem gradualmente ao longo do trecho. Use uma área de sobreposição nas duas pontas para recorte e alinhamento.
>
> Imagens 1 e 2: referências dos cenários de saída e de chegada. Imagem 3: ALVO da edição, com as pontas exatas da camada. Entregue só a imagem 3 completada. Mantenha os pixels do quarto esquerdo e do quarto direito da imagem 3 em suas posições, com a mesma altura. Preencha o vão que ocupa os 50% centrais da imagem 3, conectando as duas pontas sem nenhuma linha de corte. Não redesenhe panoramas completos. Pixels quadrados em grupos definidos, sem borrão. Sem textos, logos, letreiros, pessoas, interface, moldura ou marcas.

### Instruções por camada

**Atmosfera**

> Edite somente a camada DISTANTE da imagem 3. Proporção horizontal 4:3. Fundo INTEIRAMENTE OPACO até as quatro bordas. Grande área livre para o voo. Conecte as texturas e a luz da atmosfera. Não inclua o marco, construções próximas ou vegetação próxima.

**Marco**

> Edite somente a camada INTERMEDIÁRIA da imagem 3. Proporção horizontal 4:3. Recorte com TRANSPARÊNCIA REAL acima das silhuetas e nos vãos como na imagem 3, sem pintar céu, bruma ou fundo. Preserve a base opaca contínua, sem nenhuma fresta até a borda inferior. Não repita marcos principais dos panoramas. Não inclua o primeiro plano.

**Primeiro plano**

> Edite somente a camada de PRIMEIRO PLANO da imagem 3, proporção 3:1. Elementos próximos junto à base, muito baixos e espaçados, com transparência RGBA REAL acima e entre eles. Preserve o topo 60% transparente. Sem fundo, chão contínuo, prédios ou água. Conecte detalhes na mesma escala e alinhados à margem inferior.

### Rio de Janeiro → UnB

**Atmosfera**

> Da manhã no Rio ao dia azul sobre a UnB. Continue os dois bancos de nuvens claras, encaixe os morros azulados distantes, suavize a passagem do mar azul-turquesa ao lago cor de céu.

**Marco**

> Do Rio de Janeiro à UnB. Acompanhe a faixa de água na base das duas margens, com brilhos ao sol, uma estreita península arborizada com trapiche de madeira, mata atlântica dando lugar aos ipês do cerrado e ao campus.

**Primeiro plano**

> Das folhas tropicais e hibiscos do Rio passe por algumas pedras de granito e flores rasteiras até os juncos e gramíneas do lago da UnB.

### UnB → Itaú

**Atmosfera**

> Da UnB ao saguão do Itaú. Da margem do lago e céu azul com nuvens à esquerda até uma vista do mesmo céu através da treliça de vidro e aço de um grande vão aberto do átrio à direita.

**Marco**

> Da UnB ao saguão do Itaú. A margem do lago vira terraço com degraus largos de pedra clara, jardineiras tropicais e um pórtico moderno de aço e vidro que entra no saguão. Preserve o piso refletindo âmbar à direita.

**Primeiro plano**

> Dos juncos e flores amarelas do lago da UnB à folhagem verde intensa numa jardineira de madeira iluminada em laranja no saguão do Itaú. Integre as duas espécies de folhas em um canteiro bem baixo.

### Itaú → Maracanã

**Atmosfera**

> Da manhã no saguão do Itaú ao crepúsculo sobre o Maracanã. Treliças e janelões à esquerda emolduram céu gradualmente dourado, coral e violeta com as nuvens da direita e horizonte carioca distante.

**Marco**

> Do Itaú ao Maracanã. Mezanino de metal e vidro com luzes âmbar vira um camarote elevado com escadaria lateral, grades e degraus de concreto, da arquibancada vermelha à borda do gramado. Continue o arco do telhado do estádio em direção às vigas do escritório.

**Primeiro plano**

> Dos pufes laranja e azul do saguão do Itaú às grades com tecido rubro-negro do Maracanã. Ligue com dois assentos de arquibancada baixos, um vermelho e um azul.

### Maracanã → Hugo’s Mansion

**Atmosfera**

> Da luz violeta e coral do Maracanã à tarde clara em Hugo's Mansion. Nuvens douradas alongadas passam para tons de mel em céu turquesa, os morros cariocas recuam para a margem verde de um amplo lago.

**Marco**

> Do Maracanã à mansão de Hugo. Encerre a cobertura do estádio, os assentos rubro-negros e a grama em um túnel de saída em arco e escadaria de pedra iluminados que dão lugar às copas e à margem ajardinada do lago em frente às casas.

**Primeiro plano**

> Da grade rubro-negra do Maracanã aos jardins da mansão. Grades de metal baixas vão sumindo entre arbustos e uma pequena cerca de pedra creme com flores de buganvília.

### Hugo’s Mansion → Quarto

**Atmosfera**

> Do lago da mansão ao quarto. Céu azul-turquesa com nuvens douradas assume gradualmente cor lavanda e rosa ao pôr do sol. À direita telas de vidro, cortina e moldura emolduram a paisagem externa.

**Marco**

> Do jardim de Hugo's Mansion ao Quarto. O pequeno cais junto ao lago chega à escada com balaustrada de pedra e lindos vasos de flores, um pórtico aberto com cortina recolhida revela a sala do quarto e sua madeira dourada à direita.

**Primeiro plano**

> Da sebe de flores rosa da mansão a um vaso com planta de interior bege à beira de um tapete persa dourado, com uma almofada baixa.

### Quarto → Podcast

**Atmosfera**

> Do Quarto iluminado pelo poente para a noite no bar de Podcast. A luz lavanda do vidro encontra uma parede de tijolos de cor violeta com lâmpadas quentes e viga de madeira no alto.

**Marco**

> Do Quarto ao bar de Podcast. Estantes de madeira e a porta do quarto levam a um nicho com luz quente, uma passagenzinha em arco de tijolos e ao balcão do bar. Ligue as tábuas dos dois pisos progressivamente, de caramelo a marrom escuro.

**Primeiro plano**

> De uma ponta de tapete do quarto até o balcão do bar. Alguns livros empilhados, um vasinho e uma pequena luminária dourada formam a ligação.

### Podcast → Rio de Janeiro

**Atmosfera**

> Da noite no bar de Podcast à manhã luminosa no Rio de Janeiro. Uma grande abertura no muro de tijolos do bar revela o céu azul da baía. Na transição do roxo ao celeste há nuvens de borda dourada, morros azulados distantes e a linha de mar turquesa à direita.

**Marco**

> Da última mesa do bar de Podcast à baía do Rio de Janeiro. Crie uma pequena varanda lateral do bar com guarda-corpo de madeira, postes iluminados, escadas descendo para uma margem de pedra com pequenas casas coloridas e morros tropicais. A luz muda de âmbar para sol, da madeira ao mar na base.

**Primeiro plano**

> Dos copos e da madeira do bar a algumas folhas de costela-de-adão e hibiscos da orla da baía do Rio. Uma baixa floreira de madeira com folhagem verde escura e flor coral faz a ligação.
