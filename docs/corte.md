# Corte entre servidores

Este roteiro descreve a transferência da `v1.1.0`. Na operação atual, o [webhook dedicado](telegram.md#trocar-a-url-registrada) fica em `bot.fliperama.fun`. Para voltar a uma instalação que só aceita o webhook antigo, [reverta primeiro o cadastro e a versão](telegram.md#reverter-a-troca) com um único receptor ativo. A retirada da ponte tem uma [verificação própria](#retirar-a-ponte).

Use este roteiro uma vez, com autorização explícita. A origem é `admin@172.233.123.150`, com o proxy `beammp-caddy` ainda atendendo outros sites. O destino é `admin@172.233.108.136`. Nunca inicie o receptor novo com o antigo ativo. Mantenha `@fliperamagamesbot`, os quatro nomes curtos e a URL registrada `https://hugatto.dibre.fun/api/telegram/webhook`.

## Preparação sem interromper os jogos

1. Confirme a [zona, os nove registros e o único estado](../infra/terraform/dns/README.md). Verifique as chaves SSH, o acesso ao Docker, os firewalls, TCP 80/443 livres no destino, disco, relógio e a resolução DNS. Não consulte resolvedores recursivos sobre nomes ainda inexistentes para evitar cache de NXDOMAIN. Confira a identidade e a fila com `docker exec fliperama-bot-1 node tools/telegram-webhook.js info` na origem.
2. Confira os [cinco volumes e nove bancos](publicacao.md#inventário-e-destino) com os mounts reais. Confira o UID/GID gravável (1000), os caminhos, a ausência de outros escritores, jobs que possam reiniciar os serviços e o layout de cada SQLite. O projeto anterior à separação e o Vestiário independente devem permanecer parados. Registre IDs das imagens, retenha os containers, a pasta `/opt/stacks/fliperama`, seu arquivo privado e o **Caddyfile completo**. Não execute limpeza de imagens ou volumes.
3. [Prepare o destino](publicacao.md#preparar-o-servidor). Transfira por SSH somente a configuração privada necessária, com `umask 077`. Preserve o token, os dois segredos, IDs, fuso e nomes curtos. Remova os valores antigos de `PIRUCKLE_ORIGIN` e `VESTIARIO_ORIGIN` em favor dos padrões versionados. Mantenha `TELEGRAM_ORIGIN` no domínio antigo. Verifique a configuração sem imprimi-la.
4. Aguarde CI, merge, `images` e a [release manual](publicacao.md#publicar-uma-versão). Na primeira transferência antecipe **apenas** downloads e validação para reduzir a janela de manutenção. No computador do operador, com o backend já inicializado, use a versão efetivamente publicada.

```bash
cd infra/terraform/dns
version=v1.1.0
state="$HOME/.fliperama/dns"
terraform plan -var="release_version=$version" -target=terraform_data.stage -out="$state/stage.tfplan"
terraform show "$state/stage.tfplan"
terraform apply "$state/stage.tfplan"
terraform plan -var="release_version=$version" -out="$state/corte.tfplan"
terraform show "$state/corte.tfplan"
```

O alvo parcial serve exclusivamente a esta preparação. A conferência e a publicação usam o plano completo seguinte, com o mesmo SHA, arquivos e digests. Após `stage` o plano deve criar dois controles e cinco registros, mudar os quatro A antigos em lugar e não destruir DNS. Não aplique o plano completo antes da cópia final.

5. Na origem crie uma pasta privada fora das duas instalações para a transferência. Copie para ela `tools/volumes.py` da revisão publicada e as duas variantes do proxy. Confira que os quatro blocos atuais são iguais ao fragmento anterior (`git show 28adbaf867af73351ee098332bb414a5b94b15c8:Caddyfile.fliperama`). Substitua somente esse trecho do arquivo completo. Na variante `maintenance`, os quatro hosts devem responder 503 em todas as rotas, inclusive no webhook. Na variante `bridge` use o [fragmento de transição](../infra/terraform/dns/Caddyfile.bridge). Ele fixa o IP, o Host e o SNI verificado para impedir ciclos e preservar a origem. Valide ambos com `docker exec -i beammp-caddy caddy validate --config - --adapter caddyfile < ARQUIVO`. Não altere outros sites.
6. Antes de transferir os A antigos, o Caddy novo precisa servir TLS para os aliases. Verifique validade e nomes dos certificados da origem. Transfira diretamente por SSH **apenas** os quatro diretórios de certificados e chaves dos jogos na árvore `/data/caddy/certificates/<emissor>/` para os mesmos caminhos no volume externo `fliperama_caddy_data`, vazio e privado. Não transfira a conta ACME nem material de outros sites. Confira permissões e hashes em ambos os lados. Para os nomes novos, o apply espera os A nos cinco NS antes de iniciar o ACME automático. O proxy valida a cadeia sem desativar a verificação de TLS.

## Janela com um escritor

Na origem, com Bash, a partir da pasta privada. Mantenha a cópia completa `original` e verifique se o arquivo ativo não mudou desde a preparação. O Caddy da origem usa um bind de arquivo, por isso preserve o inode. Se falhar, restaure a cópia completa, valide e recarregue.

```bash
set -euo pipefail
umask 077
active=/opt/stacks/beammp-manager/caddy/Caddyfile
cmp original "$active"
apply_proxy_file() {
  docker exec -i beammp-caddy caddy validate --config - --adapter caddyfile < "$1"
  cat "$1" > "$active"
  docker exec beammp-caddy caddy validate --config /etc/caddy/Caddyfile
  docker exec beammp-caddy caddy reload --config /etc/caddy/Caddyfile
}
apply_proxy_file maintenance
```

Confira 503 por HTTPS no IP antigo, inclusive em POST sem segredo no webhook. Aguarde requisições em andamento. Deixe o proxy executando. Pare o bot primeiro e depois os jogos. Exija volumes sem escritores antes de ler o primeiro banco.

```bash
docker stop -t 30 fliperama-bot-1
docker stop -t 30 fliperama-{hugatto,tabelinha,piruckle,vestiario}-1
sudo -n python3 volumes.py audit
sudo -n python3 volumes.py backup |
  gpg --batch --pinentry-mode loopback --passphrase-file "$KEY_FILE" \
    --symmetric --cipher-algo AES256 --output final.tar.gz.gpg
sha256sum final.tar.gz.gpg
```

Use `KEY_FILE` privado, fora da pasta de backup, com segredo aleatório fornecido por canal separado. Guarde a cópia cifrada e a chave separadamente. Transfira o arquivo por SSH e compare o SHA-256 antes de decifrar. O [utilitário](../tools/volumes.py) recusa volume em uso, layout incompleto e destino ocupado. Ele confere os bancos em área temporária antes de restaurar, incluindo `scores`, `matches`, `tickets`, `updates`, `messages`, `game_words`, `game_word_messages`, `challenges`, `guesses` e `results`. Não imprima linhas dos bancos. No destino, com o mesmo utilitário da revisão preparada:

```bash
set -euo pipefail
umask 077
sha256sum final.tar.gz.gpg
gpg --batch --pinentry-mode loopback --passphrase-file "$KEY_FILE" --decrypt final.tar.gz.gpg |
  sudo -n python3 volumes.py restore
sudo -n python3 volumes.py audit
```

Exija o mesmo resumo antes e depois da cópia. Em caso de divergência, pare e investigue com ambos os lados sem escritores. Nunca sobrescreva o destino. Use cópias temporárias privadas e remova-as ao fim da janela de reversão. Não retenha sessões ou recibos em backups históricos de placar.

## Ativação

1. Na origem confira novamente que os cinco serviços estão parados. No computador do operador, a partir do mesmo stack e com a mesma cópia do repositório, rode `terraform apply "$state/corte.tfplan"`. O apply instala as imagens pré-validadas, espera os jogos e depois o bot. O proxy de teste em loopback verifica os nove hosts, HTML por hash, saúde, APIs internas e webhook antes de criar DNS.
2. O apply cria os A novos e aguarda os servidores autoritativos. Enquanto o ACME emite, os nomes novos podem ainda não aceitar HTTPS. Confira TCP 80/443, DNS e limites do emissor em caso de falha. Não exponha a porta administrativa do Caddy. O apply verifica HTTPS por IP no destino com nome e SNI corretos antes de transferir os A antigos. Verifique também de fora com `curl --resolve`. Mantenha os serviços antigos parados mesmo se houver falha parcial.
3. Quando o destino responder, na origem confira `cmp maintenance "$active"` e rode `apply_proxy_file bridge`. Esse proxy atende clientes e o Telegram ainda em cache no IP antigo. Não há segundo bot. Mantenha a ponte por pelo menos o TTL antigo de 86.400 s após a convergência e até confirmar a atualização dos clientes. Sua retirada deve preservar todos os outros sites e requer autorização. Não mude o webhook durante o corte.

## Verificação

No computador do operador, teste os dois IPs com validação TLS ativa, sem tokens. Confira também `/`, `/telegram`, `/api/scores`, `/games/hugatto/` e `/games/frisbee/` do Hugatto, `/` e `/mensagens.json` na Tabelinha e as [quatro URLs de abertura](telegram.md#configuração-compartilhada). Caminhos internos e webhook de qualquer outro host devem responder 404. Exija 403 no POST sem segredo do host autorizado. Não registre o conteúdo de placares.

```bash
for ip in 172.233.108.136 172.233.123.150; do
  for game in hugatto tabelinha piruckle vestiario; do
    host="$game.dibre.fun"
    curl -fsS --resolve "$host:443:$ip" "https://$host/healthz"
  done
  curl -sS -o /dev/null -w '%{http_code}\n' --resolve "hugatto.dibre.fun:443:$ip" \
    -d '{}' https://hugatto.dibre.fun/api/telegram/webhook
done
for game in hugatto tabelinha piruckle vestiario; do
  host="$game.fliperama.fun"
  dig @ns1.linode.com "$host" A +short
  curl -fsS --resolve "$host:443:172.233.108.136" "https://$host/healthz"
done
```

Depois da propagação rode `npm run verify:hugatto` e `npm run verify:vestiario` da raiz. Confira [containers e digests](publicacao.md#atualizar-e-verificar), o plano completo sem mudanças e [Telegram real](telegram.md#corte-e-testes-reais) separadamente do ensaio. Se um cliente continuar no IP anterior, teste também pela ponte. O cookie é exclusivo do host. Reabra pelo cartão ao trocar de domínio.

## Retirar a ponte

1. Obtenha autorização para retirar só as rotas do Fliperama. Aguarde o TTL antigo a partir da confirmação nos cinco servidores autoritativos. Na migração de 29/12/2026, a janela de 86.400 s termina em 30/12 às 23h09 UTC. Se houver clientes ainda no IP antigo, preserve a ponte. Confirme DNS nos cinco NS, resolvedores públicos e clientes locais. Confira `getWebhookInfo`, fila e cartões reais com o IP `172.233.108.136`. Teste HTTPS e os links dos quatro aliases no destino.
2. Na origem compare o Caddyfile ativo com a cópia completa de referência. Se houver mudanças de terceiros, parta do arquivo atual e revise o novo diff. Salve uma cópia privada. Remova de uma **cópia** apenas o trecho exato de [Caddyfile.bridge](../infra/terraform/dns/Caddyfile.bridge), que precisa ocorrer uma só vez. Valide o resultado pelo stdin antes de usar `apply_proxy_file`. Preserve o inode do bind, o Caddy de `beammp-manager`, os demais sites e seus certificados.
3. Confira a configuração carregada e a saúde dos outros sites. Verifique que o IP antigo não encaminha mais os quatro hosts e que os links antigos ainda funcionam pelo DNS no destino. Não apague A, volumes, imagens ou revisões. Se houver impacto, restaure a cópia privada pelo mesmo procedimento e teste a ponte novamente.

## Reversão entre servidores

Se a ponte já foi retirada, prepare a manutenção e as rotas de retorno sobre o Caddyfile **atual** da origem. Confira que os outros sites serão preservados antes de qualquer recarga.

1. Se ainda não houve gravações no destino, é possível usar os volumes preservados. Havendo qualquer dúvida, trate o destino como fonte de verdade. Mantenha a versão anterior, seu ambiente e as imagens guardadas. Não restaure o snapshot inicial sobre partidas recentes.
2. Volte os dois proxies a manutenção com 503, sem romper o TLS. Aguarde a drenagem, pare o bot novo e depois os jogos novos. Confirme os cinco volumes sem escritores. Repita auditoria e backup cifrado **do destino**, transfira para a origem e restaure com `volumes.py restore --prefix retorno_` em cinco volumes vazios. Audite com `volumes.py audit --prefix retorno_`. Verifique a compatibilidade dos esquemas antes de reativar qualquer versão. Se necessário, migre uma cópia offline e reconcilie placares, partidas, desafios, tentativas, sessões e recibos. Nunca reúna tickets antigos já trocados.
3. Na origem, aponte `BOT_DATA_VOLUME`, `HUGATTO_DATA_VOLUME`, `TABELINHA_DATA_VOLUME`, `PIRUCKLE_DATA_VOLUME` e `VESTIARIO_DATA_VOLUME` para os nomes recuperados. Use a árvore e as imagens antigas preservadas, com os mesmos segredos e origens antigas. Recupere primeiro os jogos, confira a saúde e só então o receptor. Restaure o Caddyfile completo com `apply_proxy_file original`. Confira as quatro rotas por IP antes de liberar o tráfego.
4. No destino mantenha o proxy para caches, encaminhando os hosts antigos por HTTPS com IP e SNI fixos para a origem já recuperada. Para os nomes novos mantenha manutenção ou redirecione somente as páginas de jogo para os aliases antigos. Nunca encaminhe o webhook em outro host. Não crie pontes em ambas as direções. No mesmo estado e com a última versão instalada fixada, gere `terraform plan -var="release_version=$version" -var=legacy_on_source=true -out="$state/retorno.tfplan"`. Exija apenas os quatro A antigos voltando para `172.233.123.150`. Se aparecer implantação pendente, não a execute com a origem ativa. Revise o estado e a recuperação antes de `terraform apply "$state/retorno.tfplan"`. Mantenha esse parâmetro nos planos seguintes até um novo corte autorizado.
5. Confira ambos os IPs, fila, coleta, sessões e rankings. Preserve as cópias e os volumes de ambos os lados até o aceite. Nunca use `down -v` em produção.
