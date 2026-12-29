# Publicar o Vestiário

O Vestiário roda em um container só dele, com volume, `.env` e domínio próprios. O Hugatto continua no container do Fliperama. Os dois usam a rede do Caddy e o mesmo bot.

| Componente | Vestiário |
| --- | --- |
| Projeto e serviço Compose | `vestiario`, em [compose.yaml](../compose.yaml) e [compose.prod.yaml](../compose.prod.yaml) |
| Diretório no servidor | `/opt/stacks/vestiario` |
| Destino interno | `vestiario:8080` na rede `beammp-manager_default` |
| Volume | `vestiario_scores`, com o ranking em `/data/vestiario/scores.sqlite` |
| Domínio | `vestiario.dibre.fun` |

## 1. Apontar o domínio

No DNS de `dibre.fun`, crie o registro `vestiario` com o mesmo tipo e destino do registro `hugatto`. Confira antes de seguir, porque o Caddy só consegue emitir o certificado depois que o nome aponta para o servidor.

```sh
dig +short hugatto.dibre.fun
dig +short vestiario.dibre.fun
```

## 2. Subir o container

Na sua máquina, a partir de uma versão registrada no Git, em Linux ou WSL:

```sh
DESTINO=admin@IP_DO_SERVIDOR
git archive HEAD Dockerfile .dockerignore package.json package-lock.json server games tools/telegram-webhook.js |
    ssh "$DESTINO" 'mkdir -p /opt/stacks/vestiario && tar -x -C /opt/stacks/vestiario'
```

No servidor, crie o `.env` do jogo a partir do [exemplo](../.env.example). Copie token, usuário, segredo e origem do `.env` do Fliperama, porque o bot é o mesmo.

```sh
cd /opt/stacks/vestiario/games/vestiario
install -m 0600 .env.example .env
nano .env
docker compose -f compose.yaml -f compose.prod.yaml up -d --build --wait
docker exec beammp-caddy wget -qO- http://vestiario:8080/healthz
```

## 3. Ligar o HTTPS

O Caddy emite e renova o certificado sozinho para cada domínio do arquivo. Acrescente o bloco de [Caddyfile.vestiario](../Caddyfile.vestiario) ao fim do Caddyfile em uso e valide antes de recarregar. Os outros sites continuam no ar durante a recarga. Ajuste `/etc/caddy/Caddyfile` se o container usar outro caminho.

```sh
CADDY=/opt/stacks/beammp-manager/caddy/Caddyfile
cp "$CADDY" "$CADDY.antes-do-vestiario"
cat Caddyfile.vestiario >> "$CADDY"
docker exec beammp-caddy caddy validate --config /etc/caddy/Caddyfile
docker exec beammp-caddy caddy reload --config /etc/caddy/Caddyfile
curl -fsSI https://vestiario.dibre.fun/games/vestiario/
```

Se a validação falhar, restaure com `cat "$CADDY.antes-do-vestiario" > "$CADDY"` e não recarregue.

## 4. Ligar o comando no bot

O jogo já está no [BotFather](telegram.md#cadastrar-no-botfather). Atualize o Fliperama pelo [guia dele](../../../docs/publicacao.md#iniciar-ou-atualizar), com esta linha a mais em `/opt/stacks/fliperama/.env`:

```sh
TELEGRAM_REMOTE_GAMES=vestiario=http://vestiario:8080
```

O Hugatto fica fora do ar só durante o reinício do container. O webhook continua no mesmo endereço, então não é preciso registrá-lo de novo.

## Conferir, atualizar e desligar

Na sua máquina, o verificador compara os arquivos publicados e confere que o ranking recusa quem não veio do Telegram.

```sh
npm run verify:vestiario -- https://vestiario.dibre.fun
```

Para atualizar só o Vestiário, repita o passo 2. Para tirar o jogo do bot, esvazie `TELEGRAM_REMOTE_GAMES` e reinicie o Fliperama. Para copiar o ranking, pare o serviço, use `docker compose cp vestiario:/data/vestiario/scores.sqlite` e ligue de novo.
