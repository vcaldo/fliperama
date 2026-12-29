# DNS dos jogos na Linode

O [mapa por ID](main.tf) contém só os registros de jogos da zona existente `dibre.fun` (3780846). A chave é a pasta em `games/`. Em `frisbee`, o nome DNS e o serviço são `tabelinha`. O [provider](https://registry.terraform.io/providers/linode/linode/latest/docs) recebe `LINODE_TOKEN` no ambiente. Não copie o token para HCL, tfvars, argumentos de linha de comando, PR ou logs. Desative debug e rastreamento do shell.

## Estado e adoção

Use o backend local no perfil privado do operador, em `~/.fliperama/dns/terraform.tfstate`. Restrinja o acesso também às cópias de segurança. Este arquivo é a referência única. Não use estados independentes para publicar. Para trocar de máquina, pare as operações e transfira o estado pelo canal privado. O lock do backend local não coordena computadores diferentes. O Git guarda apenas a configuração e o lock das versões.

No Bash, a partir da raiz do Fliperama, use o `LINODE_API_TOKEN` do `.env` **local**. O comando lê apenas a chave indicada. Não leve essa credencial para o servidor dos jogos.

```bash
set +x
unset TF_LOG TF_LOG_PROVIDER LINODE_DEBUG
umask 077
mkdir -p "$HOME/.fliperama/dns"
export LINODE_TOKEN="$(node -e 'const line = require("node:fs").readFileSync(".env","utf8").split(/\r?\n/).find(s => s.startsWith("LINODE_API_TOKEN=")); if (line) process.stdout.write(line.slice(17).trim().replace(/^["\x27]|["\x27]$/g, ""))')"
test -n "$LINODE_TOKEN" || exit 1
cd infra/terraform/dns
terraform init -reconfigure -backend-config="path=$HOME/.fliperama/dns/terraform.tfstate"
terraform fmt -check
terraform validate
terraform state list
```

Na primeira inicialização sem estado, a listagem pode informar que não há estado. Para repetir a adoção caso o estado tenha sido perdido, confirme os IDs na Linode e importe **apenas os endereços ausentes**. A [importação de domain_record](https://registry.terraform.io/providers/linode/linode/latest/docs/resources/domain_record) usa `zona,registro`. Não aplique um plano que proponha recriar registros existentes.

```bash
terraform import 'linode_domain_record.game["hugatto"]'   3780846,50710099
terraform import 'linode_domain_record.game["frisbee"]'   3780846,50764105
terraform import 'linode_domain_record.game["piruckle"]'  3780846,50757696
terraform import 'linode_domain_record.game["vestiario"]' 3780846,50757399
terraform state list
terraform plan -input=false -detailed-exitcode
unset LINODE_TOKEN
```

Em 29/12/2026, Terraform 1.14.1 e Linode 4.11.0 importaram os quatro IDs acima. Todos eram registros A para `172.233.123.150` com `ttl_sec = 0` na API. O plano após importação deu `No changes` (código 0). Um exemplo temporário de quinto jogo produziu `1 to add, 0 to change, 0 to destroy` (código 2). Após retirar o exemplo, o plano voltou a zero. Nenhum `apply` foi executado.

## Adicionar um jogo

Acrescente uma entrada a `local.games` com o nome relativo, tipo, destino e TTL revisados. Confira o domínio completo no [Caddy](../../../Caddyfile.fliperama), a rota e o serviço no [Compose](../../../compose.yaml). Para um domínio já existente, consulte seus dados e importe primeiro. Para um domínio novo, rode `terraform fmt -check`, `terraform validate` e `terraform plan -detailed-exitcode` no estado acima. Exija só a criação esperada e apresente o plano para revisão. Código 1 indica erro. Obtenha autorização explícita antes de qualquer `apply`. Revise outro plano depois da publicação.
