# Fliperama

Ao criar um jogo, siga o [prompt de novo jogo](docs/prompt-novo-jogo.md). Use a descrição enviada pelo autor como o trecho “Ideia do jogo”. Aplique o roteiro completo apenas a novos jogos.

- Leia o [README](README.md) e o [guia de integração](docs/jogos.md). Preserve o [bot e o webhook únicos](docs/telegram.md).
- Todo jogo novo deve rodar em seu próprio container no projeto Compose `fliperama`, integrado ao bot e ao webhook compartilhados. Adicione obrigatoriamente o nome de domínio do jogo ao mapa de DNS do stack Terraform e inclua o bloco correspondente na configuração versionada do Caddy. Confira que o domínio, a rota e o nome do serviço no Compose correspondem. Veja o [mapa](infra/terraform/dns/main.tf) e os [blocos do Caddy](Caddyfile.fliperama).
- Mantenha credenciais e dados reais fora do repositório, dos testes e das gravações. Para testar com Docker, siga o [ensaio local isolado](docs/publicacao.md#ensaio-local-isolado).
- Para mudanças de código, rode `npm test` e os testes de navegador dos jogos afetados. Para documentação, confira links, caminhos e comandos locais pertinentes.
- Separe simulações de testes no Telegram real. Alterações em produção, DNS, Caddy ativo, webhook e BotFather exigem autorização explícita.
