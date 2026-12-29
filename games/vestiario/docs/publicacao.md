# Publicar o Vestiário

Siga a [migração e reversão do Fliperama](../../../docs/publicacao.md). O serviço `vestiario` usa o [Compose da raiz](../../../compose.yaml), o [ambiente do projeto](../../../.env.example) e o volume `vestiario_scores`. Pare o projeto antigo antes de iniciar o serviço novo. Mantenha `/data/vestiario/scores.sqlite` e `/data/telegram.sqlite` juntos.

O [Caddy](../../../Caddyfile.fliperama) encaminha `vestiario.dibre.fun` para `vestiario:8080` e bloqueia o webhook interno. O [bot](../../../docs/telegram.md) encaminha comandos e callbacks com autenticação. O [DNS](../../../infra/terraform/dns/README.md) já foi importado.

Após publicação autorizada, rode `npm run verify:vestiario -- https://vestiario.dibre.fun` e confira o [fluxo no Telegram](telegram.md).
