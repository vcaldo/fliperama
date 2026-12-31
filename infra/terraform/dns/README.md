# Publicação manual e DNS

Este é o stack do Fliperama. Ele gerencia registros na Linode e instala releases por SSH no servidor existente `172.233.108.136`. O CI nunca executa o apply. A [publicação](../../../docs/publicacao.md) descreve os workflows, os volumes, a verificação e a reversão. Para a primeira migração, siga também o [corte entre os servidores](../../../docs/corte.md).

## Zonas e estado

A API da Linode e a delegação pública confirmaram `ns1.linode.com` a `ns5.linode.com`. Em 29/12/2026 os cinco servidores autoritativos respondiam sem A na raiz de `fliperama.fun` e com NXDOMAIN nos quatro nomes novos. A API não indicava A, AAAA ou CNAME conflitante. A zona primária `3892548` já existia. Os registros novos são criados, sem importar a zona. O A da raiz aponta ao mesmo proxy. Só `/` redireciona para [@fliperamagamesbot](https://t.me/fliperamagamesbot).

| Chave em `local.games` | Nome em `fliperama.fun` | ID original em `dibre.fun` (3780846) | Serviço | Abertura HTTPS |
| --- | --- | --- | --- | --- |
| `hugatto` | `hugatto` | 50710099 | `hugatto` | `/games/hugatto/telegram` |
| `frisbee` | `tabelinha` | 50764105 | `tabelinha` | `/` |
| `piruckle` | `piruckle` | 50757696 | `piruckle` | `/games/piruckle/telegram` |
| `vestiario` | `vestiario` | 50757399 | `vestiario` | `/games/vestiario/telegram` |
| `submare` | `submare` | sem alias antigo | `submare` | `/games/submare/telegram` |

O [Submaré](../../../games/submare/README.md) propõe somente um novo A, `submare.fliperama.fun`. Antes de publicar, confira a disponibilidade na zona e o plano com uma release que contenha serviço, origem, imagem por digest, volume e rota no Caddy. A revisão anterior sem o jogo deve ser recusada. Os números a seguir descrevem a migração original.

O [mapa](main.tf) preserva `linode_domain_record.game["<id>"]` com `prevent_destroy` e os quatro IDs importados. O plano inicial mantém esses objetos e altera em lugar o alvo `172.233.123.150` para `172.233.108.136` e o TTL de 0 na API (86.400 s efetivos) para 300 s. Acrescenta cinco `linode_domain_record.public` com TTL 300 e três `terraform_data`. Não deve destruir nenhum registro. A raiz e os outros sites de `dibre.fun` ficam fora deste stack.

Em 30/12/2026 os cinco servidores autoritativos respondiam NXDOMAIN para `bot.fliperama.fun`. A API da Linode confirmou a ausência de A, AAAA ou CNAME para `bot` ou curinga. A partir da `v1.1.1`, `linode_domain_record.public["bot"]` acrescenta um único A com TTL 300 para `172.233.108.136`. A raiz e o bot são reservados fora de `local.games`. A [preparação do HTTPS](../../../docs/telegram.md#preparar-o-domínio-do-bot) preserva o cadastro no Telegram e os outros nove registros.

Desde a `v1.2.0`, o Caddy aceita o webhook apenas em `POST https://bot.fliperama.fun/api/telegram/webhook`. A troca do cadastro é uma [operação separada](../../../docs/telegram.md#trocar-a-url-registrada). Somente planos explícitos de `v1.1.1` ou `v1.1.0` aceitam o receptor no Hugatto antigo. As duas opções mantêm os dez A no estado, inclusive o do bot.

O estado único fica em `~/.fliperama/dns/terraform.tfstate`. Restrinja o acesso às cópias e aos planos. Não inicialize outro estado para publicar. O backend local só coordena operações que usam o mesmo arquivo. Para trocar de máquina, interrompa as operações e transfira o estado pelo canal privado.

## Inicializar no computador do operador

Use Terraform 1.14.1 ou compatível (1.7+ para os testes com mocks), Node.js 20.10+, Git, Docker com Compose, cliente OpenSSH e chave verificada para `admin@172.233.108.136`. O plano usa o Docker local para interpretar Compose e validar o Caddy por digest sem dados privados. Mantenha os providers do lock versionado. Confira `docker context show`. Nunca use o Docker de produção como contexto do operador.

O provider lê `LINODE_TOKEN` no ambiente. Prefira injeção pelo gerenciador de segredos. No Bash do operador, para utilizar apenas `LINODE_API_TOKEN` do `.env` **local** existente, parta da raiz do repositório. Não carregue todo o arquivo nem copie essa chave ao servidor.

```bash
set +x
unset TF_LOG TF_LOG_PROVIDER LINODE_DEBUG
umask 077
mkdir -p "$HOME/.fliperama/dns"
export LINODE_TOKEN="$(node -e 'const line = require("node:fs").readFileSync(".env","utf8").split(/\r?\n/).find(s => s.startsWith("LINODE_API_TOKEN=")); if (line) process.stdout.write(line.slice(17).trim().replace(/^["\x27]|["\x27]$/g, ""))')"
test -n "$LINODE_TOKEN" || exit 1
git fetch origin main --tags
cd infra/terraform/dns
terraform init -reconfigure -backend-config="path=$HOME/.fliperama/dns/terraform.tfstate"
terraform fmt -check -recursive
terraform validate
terraform test
terraform state list
```

No PowerShell passe argumentos completos entre aspas, como `'-var=release_version=v1.2.3'` e `"-out=$HOME/.fliperama/dns/rollout.tfplan"`. Mantenha tokens fora de HCL, tfvars, argumentos, logs, gravações, PR e arquivos de estado. Para repositório privado, injete `GH_TOKEN` com leitura de conteúdo no processo local. O destino só precisa de acesso de leitura às imagens.

## Plano e apply

Somente com autorização para produção. Na primeira transferência use a [ordem de corte](../../../docs/corte.md) antes de aplicar o plano completo. No uso normal, escolha uma das duas chamadas de `plan`.

```bash
plan="$HOME/.fliperama/dns/rollout.tfplan"
terraform plan -input=false -out="$plan"
# Para uma versão específica, substitua a linha anterior pela próxima
# terraform plan -input=false -var='release_version=v1.2.3' -out="$plan"
terraform show "$plan"
terraform apply -input=false "$plan"
terraform plan -input=false -detailed-exitcode
unset LINODE_TOKEN GH_TOKEN
```

Na conferência final repita o mesmo `-var` caso tenha fixado a versão. Código 0 significa sem mudança, 1 indica erro e 2 indica diferença. Sem versão, um novo plano pode selecionar uma release mais recente. Um `terraform apply` interativo também gera seu próprio plano. Para executar exatamente a revisão já inspecionada, aplique sempre o arquivo salvo, sem outro plano entre as duas operações.

1. [release.mjs](release.mjs) lê uma vez `releases/latest` ou a tag explícita. Exige versão estável publicada, tag direta de commit, SHA de 40 caracteres, um único `manifest.json` e um digest GHCR da imagem correta para cada build. Lê objetos Git por SHA ou a API de conteúdo do mesmo commit. [topology.mjs](topology.mjs) compara mapa, Compose em produção, volumes, bot, origens e rotas adaptadas pelo Caddy. Um jogo ausente interrompe o plano antes do SSH e do DNS.
2. O plano guarda apenas metadados públicos, digests e hashes dos arquivos. O apply confere os hashes no mesmo SHA. [rollout.py](rollout.py) executa no destino, usando o `.env` privado local ao servidor. `stage` baixa todas as imagens e valida suas revisões e o Caddy. `install` sobe jogos e bot, espera saúde e exige o HTML da versão, os bloqueios internos e o webhook correto em um proxy descartável de loopback.
3. Só então o Terraform publica os novos registros. `publish` aguarda os cinco NS, inicia ou atualiza o Caddy, valida antes de recarregar e confere HTTPS por IP com SNI, inclusive nos aliases antigos. Só depois muda os A de `dibre.fun`. A revisão aprovada fica em `current` e a anterior em `previous`. O mesmo plano lógico saudável não recria containers. Uma falha de provisionamento exige diagnóstico e novo plano. Para reparar desvio do host sem mudar versão, use `-replace=terraform_data.stage` no plano, confira as três etapas e exija zero exclusões de DNS.

## Adoção e jogo novo

Confira sempre a delegação e os registros no provedor, inclusive curingas, CNAME e AAAA. Consulte o autoritativo diretamente para evitar cache de respostas negativas antes da criação.

```sh
dig NS fliperama.fun +short
dig @ns1.linode.com novo.fliperama.fun A +norecurse
dig @ns1.linode.com novo.fliperama.fun AAAA +norecurse
dig @ns1.linode.com novo.fliperama.fun CNAME +norecurse
```

Adicione só a `local.games` a chave da pasta com `name`, `service` e `path`. Atualize [Compose](../../../compose.yaml), [volumes de produção](../../../compose.prod.yaml), [Caddy](../../../Caddyfile.fliperama), ambiente, bot e [ensaio](../../../tests/compose/run.js). Não aumente `legacy`. Após o merge e a release do SHA integrado, o plano deve mostrar só o A novo e a troca dos controles de instalação. O apply cria o volume exclusivo e testa o serviço antes de publicar o A.

Se o registro já existir e faltar no estado, confirme zona, nome, tipo, destino e ID antes de importar **apenas o endereço ausente**. Nunca aplique uma recriação. Exemplo de recuperação do ID histórico do Hugatto e modelo de importação para um jogo já existente na zona nova, em Bash.

```bash
terraform import 'linode_domain_record.game["hugatto"]' 3780846,50710099
terraform import 'linode_domain_record.public["novo"]' "3892548,$ID_CONFIRMADO"
```

Após a importação confira o plano completo. Nunca use `destroy`, `state rm` ou um backend vazio para contornar `prevent_destroy`. O teste `terraform test` usa providers simulados e não publica DNS.
