# Crie um jogo para o Telegram no Fliperama

## Ideia do jogo · preencha só este trecho

> {{Dê o nome oficial e conte uma partida do ponto de vista de quem joga. O que aparece na tela? O que você faz, o que muda a cada jogada e como a partida termina? Se quiser, inclua referências visuais, exemplos, regras indispensáveis ou um cadastro que já exista no Telegram.}}

---

Entregue o jogo funcionando neste repositório, com Telegram, Docker, artes, testes e demonstração. Use as regras descritas aqui ou na mensagem que indicou este arquivo. Resuma em uma frase o que o jogador faz repetidamente e qual é o objetivo. Depois, implemente.

Só pergunte ao autor se faltar a ideia ou se a dúvida mudar a mecânica central. Escolha soluções simples para os demais detalhes. Resolva a infraestrutura a partir do projeto e continue o trabalho local mesmo com pendências externas.

## 1. Escolha um jogo de referência

Leia `AGENTS.md`, `README.md`, [docs/jogos.md](jogos.md), [docs/telegram.md](telegram.md) e [docs/publicacao.md](publicacao.md). Antes de criar arquivos, siga o caminho do botão até a partida no exemplo mais próximo. Registre brevemente a escolha e os caminhos reais.

- Todo jogo novo deve rodar em seu próprio container no projeto Compose `fliperama`, integrado ao bot e ao webhook compartilhados. Adicione obrigatoriamente o nome de domínio do jogo ao mapa de DNS do stack Terraform e inclua o bloco correspondente na configuração versionada do Caddy. Confira que o domínio, a rota e o nome do serviço no Compose correspondem. Siga **Hugatto** para a rota `/games/<id>/` ou **Tabelinha** para a raiz do domínio. Consulte **Piruckle** para desafios diários ou dependências isoladas e **Vestiário** para um serviço que responde ao Telegram por conta própria.
- Distinga título, pasta e ID, comando, nome curto do BotFather, link do Telegram e URL HTTPS da aplicação. Na Tabelinha, a pasta é `games/frisbee/`, o comando é `/tabelinha` e o nome curto é `tabelinha`. Verifique conflitos inclusive com jogos remotos. Marque como proposta qualquer cadastro ou domínio sem confirmação.

## 2. Faça uma partida completa

- Deixe claro na primeira tela o que fazer. Mostre o efeito da primeira ação imediatamente. Ao terminar, mostre o resultado e ofereça a próxima ação permitida pelas regras.
- Separe regras e parâmetros ajustáveis do desenho, áudio e controles. Em jogos de ação, mantenha a física independente da taxa de quadros. Ao perder o foco, libere os comandos pressionados e pause quando as regras permitirem.
- Garanta toque no celular e mouse ou teclado no desktop. Respeite as áreas seguras e preserve a partida ao girar a tela, abrir o teclado ou mudar a altura da janela. Se houver som, permita silenciá-lo e trate o bloqueio de reprodução automática.
- Se houver placar, defina pontuação, visibilidade e desempate. Valide o resultado no servidor, como a Tabelinha faz ao reproduzir as jogadas. Permita reenviar após falhas sem duplicar pontos ou gastar outra tentativa.
- Em desafios diários, controle no servidor o fuso, a virada do dia, a retomada e a revelação da resposta. Reabrir o jogo deve preservar as tentativas e o resultado.

## 3. Conecte ao bot existente

Use [@fliperamagamesbot](https://t.me/fliperamagamesbot) e o webhook único em `POST /api/telegram/webhook`. Preserve `TELEGRAM_ORIGIN` e os comandos existentes. O servidor deve iniciar mesmo sem o bot configurado. Nunca peça o token no chat nem o envie ao navegador. Mantenha segredos, dados privados e URLs de sessão fora do Git, dos logs e das capturas.

- **[Telegram Games](https://core.telegram.org/bots/games)** é o caminho habitual. Reutilize `server/telegram.js` para enviar o cartão com `sendGame`, reconhecer `game_short_name` e responder via `answerCallbackQuery` com a URL HTTPS. Use `callback_query.from` para identificar quem tocou em **Jogar**, mesmo que outra pessoa tenha enviado o comando.
- **[Mini App](https://core.telegram.org/bots/webapps)** usa o botão **Abrir** e o link direto cadastrado. Se usar identidade, [valide a assinatura e a idade de initData no servidor](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app). Descarte dados inválidos.
- Defina o que funciona fora do Telegram. Para sessões de Games, use `store.sessions(id)`, remova `#code` do histórico e troque o código de uso único por cookie seguro do jogo. Proteja as APIs restritas mesmo se alguém ignorar a tela de entrada. Mostre como reabrir após expiração. Avise quando o nome aparecer em placar público e mantenha o ID da conta no servidor.

## 4. Valide o Docker e a partida

Acrescente o serviço aos arquivos Compose da raiz, com volume exclusivo, verificação de saúde e autenticação interna. Configure o encaminhamento no serviço `bot`. Confira conflitos de porta, rede, volume e domínio. Preserve os dados em `/data` e deixe matrizes e gravações fora da imagem. Atualize [Caddyfile.fliperama](../Caddyfile.fliperama) e [local.games](../infra/terraform/dns/main.tf). Valide o bloco, rode `terraform fmt -check` e `terraform validate` e apresente o [plano](../infra/terraform/dns/README.md) com a criação esperada para revisão antes de qualquer `apply`. O proxy ativo fica fora deste repositório.

1. Siga o [ensaio local isolado](publicacao.md#ensaio-local-isolado). Rode `docker compose config --quiet` com `compose.yaml` e `compose.override.yaml`, depois com `compose.yaml` e `compose.prod.yaml`. Isole projeto, volumes nomeados, portas e credenciais. Atualize o ensaio para incluir o novo jogo e valide os serviços locais com build. Teste `/healthz`, HTML, assets, API e, se aplicável, roteamento por `Host` e persistência após reinício.
2. Na raiz, rode `npm ci` e `npm test`. Use bancos temporários e [Bot API](https://core.telegram.org/bots/api) simulada. Cubra regras e limites, comando em privado e em grupo, duas pessoas no mesmo cartão, reenvios, sessão ausente ou expirada e código reutilizado. Verifique os demais jogos.
3. Execute `npx playwright install chromium firefox webkit` e `npm run test:browser -- games/<id>` com a pasta real. Jogue até o resultado e a próxima ação no desktop e em celular pequeno, em retrato e paisagem. Gire a tela durante uma jogada. Rode a suíte completa se mudar código compartilhado. Corrija falhas e repita. Restrinja dados fictícios aos testes e à gravação local.

## 5. Entregue as artes e a demonstração

- Crie uma identidade original. Entregue logo em PNG transparente com a grafia exata do nome, capa legível de 640 × 360 px e avatar de 1024 × 1024 px com símbolo centralizado para recorte circular. Confira contraste e cortes no tamanho de uso. Preserve as matrizes e as licenças. O avatar é do jogo, sem alterar a foto do bot compartilhado.
- Após os testes, [grave com Playwright](https://playwright.dev/docs/videos) uma sequência reproduzível da partida. Mostre o início, uma decisão e a consequência visível. Feche o contexto, converta com FFmpeg ou equivalente e assista ao resultado. Entregue `demo.gif` em repetição contínua, com 6 a 12 segundos, sem distorções, esperas ou dados pessoais. Inclua o script, o comando e, quando útil, MP4 sem áudio como no [Vestiário](../games/vestiario/docs/telegram.md).
- Guarde em `games/<id>/public/` só o que a aplicação serve. Organize capa, matrizes e demonstração em `games/<id>/docs/`. Indique o destino de cada arquivo. Confira os formatos, dimensões e limites atuais do cadastro escolhido no BotFather. Exporte as versões correspondentes e sinalize o que ainda precisa de validação.

## 6. Documente e separe as evidências

Atualize o README do jogo, a tabela da raiz, a lista de comandos em `docs/telegram.md` e os guias e exemplos de ambiente afetados. Informe arquivos alterados, como iniciar, comandos executados, resultados, caminhos das artes e da demonstração e decisões tomadas.

- **Local** — diferencie testes de regras, simulação do Telegram, Playwright e Docker.
- **Telegram real** — registre apenas clientes e fluxos efetivamente testados. Confira privado e grupo, outra pessoa tocando no cartão, abertura, partida, resultado e reabertura quando houver acesso autorizado.
- **Pendências para publicar** — agrupe em uma lista para o responsável apenas o que faltar e o que cada item impede. Confira bot e webhook, cadastro e nome curto ou link do Mini App, menu completo, acesso e segredos no ambiente, URL pública e DNS apontando para o proxy esperado.

Só altere produção, DNS, Caddy ativo, webhook ou BotFather com autorização explícita. Após implantação autorizada, verifique separadamente certificado, rota HTTPS, conteúdo do jogo e abertura pelo botão real antes de declarar a publicação concluída.
