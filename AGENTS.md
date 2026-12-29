# Fliperama

Ao criar um jogo, siga o [prompt de novo jogo](docs/prompt-novo-jogo.md). Use a descrição enviada pelo autor como o trecho “Ideia do jogo”. Aplique o roteiro completo apenas a novos jogos.

- Leia o [README](README.md) e o [guia de integração](docs/jogos.md). Preserve o [bot e o webhook únicos](docs/telegram.md).
- Todo jogo novo deve rodar em seu próprio container no projeto Compose `fliperama`, integrado ao bot e ao webhook compartilhados. Adicione obrigatoriamente o nome de domínio do jogo ao mapa de DNS do stack Terraform e inclua o bloco correspondente na configuração versionada do Caddy. Confira que o domínio, a rota e o nome do serviço no Compose correspondem. Veja o [mapa](infra/terraform/dns/main.tf) e os [blocos do Caddy](Caddyfile.fliperama).
- Siga o [padrão Docker da raiz](docs/jogos.md#adicionar-o-serviço). Reutilize `<<: *service`, mantenha o `build` no Compose e use os arquivos local e de produção existentes. O [CI](.github/workflows/ci.yml) descobre os builds pelo Compose. Preserve o [fluxo de releases e deploy](docs/publicacao.md#releases-e-deploy-manual) por SHA completo e digest, sem tag Docker `latest` ou deploy automático.
- Para cada comportamento novo, acrescente testes automatizados. Para correções, cubra a regressão. Rode `npm test` e os testes de navegador dos jogos afetados. Se mudar código compartilhado, rode `npm run test:browser` completo. Para documentação, confira links, caminhos e comandos locais pertinentes.
- Para jogos novos, amplie o [ensaio Docker](tests/compose/run.js). Para mudanças de integração, imagens, release ou deploy, atualize os testes correspondentes e rode o [ensaio local isolado](docs/publicacao.md#ensaio-local-isolado). Mantenha credenciais e dados reais fora do repositório, dos testes e das gravações.
- Nos PRs, acompanhe os jobs `tests` e `compose` até a aprovação no último commit. Corrija falhas e repita as verificações. Se houver bloqueio externo, informe o que ficou pendente. O job `images` só publica em pushes aprovados na `main`.
- Separe simulações de testes no Telegram real. Alterações em produção, DNS, Caddy ativo, webhook e BotFather exigem autorização explícita.
