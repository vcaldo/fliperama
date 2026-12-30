# Crie um jogo para o Telegram no Fliperama

## Ideia do jogo · preencha só este trecho

> {{Dê o nome oficial e conte uma partida do ponto de vista de quem joga. O que aparece na tela? O que você faz, o que muda a cada jogada e como a partida termina? Se quiser, inclua referências visuais, exemplos, regras indispensáveis ou um cadastro que já exista no Telegram.}}

---

Entregue o jogo funcionando neste repositório, com Telegram, Docker, artes, testes e demonstração. Use as regras descritas aqui ou na mensagem que indicou este arquivo. Resuma em uma frase o que o jogador faz repetidamente e qual é o objetivo. Depois, implemente.

Só pergunte ao autor se faltar a ideia ou se a dúvida mudar a mecânica central. Escolha soluções simples para os demais detalhes. Resolva a infraestrutura a partir do projeto e continue o trabalho local mesmo com pendências externas.

## 1. Escolha um jogo de referência

Leia `AGENTS.md`, `README.md`, [docs/jogos.md](jogos.md), [docs/telegram.md](telegram.md) e [docs/publicacao.md](publicacao.md). Antes de criar arquivos, siga o caminho do botão até a partida no exemplo mais próximo. Registre brevemente a escolha e os caminhos reais.

- Todo jogo novo deve rodar em serviço e volume próprios no projeto Compose `fliperama`, integrado ao bot e ao webhook compartilhados. Adicione o nome do jogo em `fliperama.fun` ao mapa de DNS do Terraform e inclua o bloco correspondente na configuração versionada do Caddy. Confira domínio, rota, serviço e imagem. Siga **Hugatto** para a rota `/games/<id>/` ou **Tabelinha** para a raiz do domínio. Consulte **Piruckle** para desafios diários ou dependências isoladas e **Vestiário** para um serviço que responde ao Telegram por conta própria.
- Distinga título, pasta e ID, comando, nome curto do BotFather, link do Telegram e URL HTTPS da aplicação. Na Tabelinha, a pasta é `games/frisbee/`, o comando é `/tabelinha` e o nome curto é `tabelinha`. Verifique conflitos inclusive com jogos remotos. Marque como proposta qualquer cadastro ou domínio sem confirmação.

## 2. Faça uma partida completa

- Deixe claro na primeira tela o que fazer. Mostre o efeito da primeira ação imediatamente. Ao terminar, mostre o resultado e ofereça a próxima ação permitida pelas regras.
- Separe regras e parâmetros ajustáveis do desenho, áudio e controles. Em jogos de ação, mantenha a física independente da taxa de quadros. Ao perder o foco, libere os comandos pressionados e pause quando as regras permitirem.
- Garanta toque no celular e mouse ou teclado no desktop. Respeite as áreas seguras e preserve a partida ao girar a tela, abrir o teclado ou mudar a altura da janela. Se houver som, permita silenciá-lo e trate o bloqueio de reprodução automática.
- Se houver placar, defina pontuação, visibilidade e desempate. Valide o resultado no servidor, como a Tabelinha faz ao reproduzir as jogadas. Permita reenviar após falhas sem duplicar pontos ou gastar outra tentativa.
- Em desafios diários, controle no servidor o fuso, a virada do dia, a retomada e a revelação da resposta. Reabrir o jogo deve preservar as tentativas e o resultado.

## 3. Conecte ao bot existente

Use [@fliperamagamesbot](https://t.me/fliperamagamesbot) e o webhook único em `POST https://bot.fliperama.fun/api/telegram/webhook`. Preserve `TELEGRAM_ORIGIN`, os comandos e os nomes curtos existentes. Configure `<SERVIÇO>_ORIGIN` com a origem HTTPS do novo jogo. O servidor deve iniciar mesmo sem o bot configurado. Nunca peça o token no chat nem o envie ao navegador. Mantenha segredos, dados privados e URLs de sessão fora do Git, dos planos, do estado, dos logs e das capturas.

- **[Telegram Games](https://core.telegram.org/bots/games)** é o caminho habitual. Reutilize `server/telegram.js` para enviar o cartão com `sendGame`, reconhecer `game_short_name` e responder via `answerCallbackQuery` com a URL HTTPS. Use `callback_query.from` para identificar quem tocou em **Jogar**, mesmo que outra pessoa tenha enviado o comando.
- **[Mini App](https://core.telegram.org/bots/webapps)** usa o botão **Abrir** e o link direto cadastrado. [Valide a assinatura e a idade de initData no servidor](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app). Descarte dados inválidos.
- Em produção, só libere a partida com uma sessão válida iniciada pelo Telegram. No acesso direto sem sessão, inclusive nos endereços legados, mostre a página padronizada com o nome do jogo, **Abra este jogo pelo Telegram** e o botão **Abrir no Telegram** para o jogo correspondente no bot. Valide as ações de jogo no servidor, inclusive as gravações no placar.
- Em desenvolvimento, permita jogar pelo navegador como `dev` com `npm start` e `make dev-up`, sem credenciais, cliente ou chamadas ao Telegram. Use dados locais isolados e identidade fixa, sem login, edição ou administração. Se houver placar, permita registrar o resultado da partida normalmente.
- Inclua o nome e a URL local completa do novo jogo na saída de `make dev-up` depois que os serviços estiverem saudáveis. Cubra os dois modos de acesso com testes automatizados.
- Para sessões de Games, use `store.sessions(id)`, remova `#code` do histórico e troque o código de uso único por cookie seguro do jogo. Proteja as APIs restritas mesmo se alguém ignorar a tela de entrada. Mostre como reabrir após expiração. Avise quando o nome aparecer em placar público e mantenha o ID da conta no servidor.

## 4. Siga o padrão Docker do Fliperama

Parta do [serviço de referência](jogos.md#adicionar-o-serviço) e integre o jogo ao mesmo projeto `fliperama`. Mantenha um único fluxo de build, release e deploy para todos os jogos.

1. Em [compose.yaml](../compose.yaml), herde `<<: *service` e mantenha o `build`. Reutilize o [Dockerfile da raiz](../Dockerfile) e o [filtro do build](../.dockerignore). Se precisar de dependências próprias, siga o Piruckle com contexto na raiz e filtro próprio. Confira se a imagem inclui os arquivos necessários e exclui segredos, bancos, testes, matrizes e gravações.
2. Preserve o usuário `node`, a raiz somente leitura, os limites de recursos, a porta interna `8080`, `GET /healthz` e um volume gravável exclusivo em `/data`. Configure o encaminhamento autenticado no `bot` e documente as variáveis em [.env.example](../.env.example) sem valores privados.
3. Reserve uma porta livre em `127.0.0.1` no [override local](../compose.override.yaml). Em [produção](../compose.prod.yaml), declare o volume externo. Use a rede padrão do projeto. Só o Caddy, fixado por digest e com certificados persistentes, publica TCP 80 e 443.
   O jogo deve subir saudável com `make dev-up` junto com todos os demais, sem credenciais do Telegram e sem lista de serviços no Makefile. Siga a [verificação local](jogos.md#verificar-o-serviço-local) para conferir porta, `/healthz`, rota e persistência após `make dev-down`. Registre a URL local nos dois READMEs e explique como testar sessões com a Bot API simulada.
4. Atualize [Caddyfile.fliperama](../Caddyfile.fliperama) e [local.games](../infra/terraform/dns/main.tf) conforme o [exemplo](jogos.md#adicionar-o-serviço). Mapeie `games/<id>` para nome DNS, serviço e caminho HTTPS de abertura. Preserve o Host, bloqueie APIs internas e o webhook no domínio novo. Não expanda os aliases antigos em `dibre.fun`. Confirme a zona autoritativa e verifique registros existentes antes de criar ou importar.
5. Valide o Caddy, rode `terraform fmt -check -recursive`, `terraform validate` e `terraform test`. Antes da release com o novo jogo, o [plano](../infra/terraform/dns/README.md) deve rejeitar a revisão antiga sem alterar o host nem o DNS. Depois da publicação da release, confira o plano com o A esperado. Não faça deploy automático.

## 5. Crie e execute os testes

Adicione testes automatizados para o jogo e para cada integração nova. Cubra o caminho feliz, limites e falhas. Ao corrigir um defeito, inclua um caso que reproduza a falha. Use dados fictícios, bancos temporários e a [Bot API simulada](../tests/compose/mock.mjs). Preserve as verificações dos jogos existentes.

1. **Regras, servidor e Telegram** — crie arquivos `games/<id>/tests/*.test.js`. Cubra as regras de fim de partida, pontuação ou tentativas, entradas inválidas, persistência e reenvio sem duplicação. Teste o comando em privado e em grupo. Para Games, teste duas pessoas no mesmo cartão, sessão ausente ou expirada e código reutilizado. Para Mini Apps, teste o botão de abertura e a recusa de dados inválidos ou vencidos. Na raiz, rode `npm ci` e `npm test`.
2. **Navegador** — crie `games/<id>/tests/*.spec.js` com Playwright. Automatize a entrada sem sessão, a abertura pelo bot simulado e uma partida como `dev` até o resultado, com registro no placar quando houver. Confira a próxima ação. Teste os controles no desktop e em celular pequeno, em retrato e paisagem. Gire a tela durante a partida e cubra a recuperação de falhas de rede quando aplicável. Rode `npx playwright install chromium firefox webkit` e `npm run test:browser -- games/<id>` com a pasta real. Se mudar código compartilhado, rode também `npm run test:browser` completo.
3. **Docker e roteamento** — [inclua o jogo no ensaio](jogos.md#integrar-ao-ci-e-ao-deploy) com asserções próprias em [tests/compose/run.js](../tests/compose/run.js). Siga o [ensaio local isolado](publicacao.md#ensaio-local-isolado), incluindo a validação das duas combinações de Compose com `.env.example`. Isole projeto, volumes nomeados, portas e credenciais. Execute `node tests/compose/run.js` e confira saúde, HTML, assets, API, roteamento por `Host`, bloqueio das rotas internas, interação com o bot e persistência depois da recriação.
4. **URLs do Telegram** — acrescente o jogo aos [destinos esperados](../tests/compose/launch.js) e confira os [links do catálogo](../tests/launch.test.js). Capture o cartão e a URL que a aplicação realmente envia à Bot API simulada. Valide nome curto, HTTPS, domínio e caminho. Abra o destino pelo Caddy local antes e depois do deploy por digest. Confira a página de entrada sem sessão e, após a troca do código, exija o HTML da partida correta e os arquivos JavaScript e CSS acessíveis. Teste também destino inexistente e página de outro jogo. Para Mini Apps, confira separadamente o link do botão e a página do aplicativo. Não registre códigos ou URLs de sessão.
5. **Imagens, release e reversão** — no registro temporário do ensaio, confirme que as tags de SHA completo e de versão do novo serviço apontam para o mesmo digest do manifesto e que o container roda por esse digest após o deploy. Não use a tag Docker `latest`. Confira os [testes de release e deploy](../tests/release.test.js) executados por `npm test`. Se alterar o fluxo, acrescente casos para o comportamento novo. Preserve a cobertura de imagem pendente, conflito de tag, manifesto inválido, falha de download antes do `up`, falha na atualização e seleção de versão anterior para rollback. Simule GitHub e Telegram sem publicar uma release de teste.

Confirme que as suítes descobriram e executaram os novos casos. Corrija falhas e repita os testes afetados. Informe os casos pulados e o motivo.

## 6. Entregue as artes e a demonstração

- Crie uma identidade original. Entregue logo em PNG transparente com a grafia exata do nome, capa legível de 640 × 360 px e avatar de 1024 × 1024 px com símbolo centralizado para recorte circular. Confira contraste e cortes no tamanho de uso. Preserve as matrizes e as licenças. O avatar é do jogo, sem alterar a foto do bot compartilhado.
- Após os testes, [grave com Playwright](https://playwright.dev/docs/videos) uma sequência reproduzível da partida. Mostre o início, uma decisão e a consequência visível. Feche o contexto, converta com FFmpeg ou equivalente e assista ao resultado. Entregue `demo.gif` em repetição contínua, com 6 a 12 segundos, sem distorções, esperas ou dados pessoais. Inclua o script, o comando e, quando útil, MP4 sem áudio como no [Vestiário](../games/vestiario/docs/telegram.md).
- Guarde em `games/<id>/public/` só o que a aplicação serve. Organize capa, matrizes e demonstração em `games/<id>/docs/`. Indique o destino de cada arquivo. Confira os formatos, dimensões e limites atuais do cadastro escolhido no BotFather. Exporte as versões correspondentes e sinalize o que ainda precisa de validação.

## 7. Documente e separe as evidências

Atualize o README do jogo, a tabela da raiz, a lista de comandos em `docs/telegram.md` e os guias e exemplos de ambiente afetados. Informe arquivos alterados, como iniciar, comandos executados, resultados, caminhos das artes e da demonstração e decisões tomadas.

- **Local** — diferencie testes de regras, simulação do Telegram, Playwright e Docker.
- **PR e CI** — no PR, descreva o novo serviço, as mudanças de configuração e os testes adicionados. Acompanhe o [CI](../.github/workflows/ci.yml) no último commit. Exija `tests` e `compose` aprovados antes do merge. Corrija falhas e confira a nova execução. Informe o link e o resultado de cada job ou o bloqueio encontrado. O job `images` fica pulado no PR e publica no GHCR após os testes da `main`.
- **Release e deploy** — siga o [fluxo existente](publicacao.md#releases-e-deploy-manual). A [release manual](../.github/workflows/release.yml) vincula o SHA completo aos digests das imagens do CI. Documente o volume externo, as variáveis, o acesso de leitura ao pacote e a reversão dos dados. Com autorização, só o operador publica via `terraform apply` manual do plano salvo. Use a última estável ou uma versão explícita. Confira se o apply usa Compose e Caddy daquele SHA, baixa todas as imagens antes do `up`, prepara o volume novo, espera a saúde, testa as rotas antes do DNS e confirma TLS. Verifique a repetição sem mudanças.
- **Telegram real** — registre apenas clientes e fluxos efetivamente testados. Confira privado e grupo, outra pessoa tocando no cartão, abertura, partida, resultado e reabertura quando houver acesso autorizado.
- **Pendências para publicar** — agrupe em uma lista para o responsável apenas o que faltar e o que cada item impede. Confira bot e webhook, cadastro e nome curto ou link do Mini App, menu completo, acesso e segredos no ambiente, URL pública e DNS apontando para o proxy esperado.

Só altere produção, DNS, Caddy ativo, webhook ou BotFather com autorização explícita. Após implantação autorizada, verifique separadamente certificado, rota HTTPS, conteúdo do jogo e abertura pelo botão real antes de declarar a publicação concluída.
