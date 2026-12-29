# Adicionar um jogo ou Mini App

Os passos abaixo valem para jogos no processo compartilhado. O [Piruckle](../games/piruckle/README.md) usa um serviço próprio. Apenas o adaptador do bot fica em [server/piruckle.js](../server/piruckle.js). O webhook continua único.

1. Escolha um identificador único, como `meu-jogo`, e crie `games/meu-jogo/`. Guarde a interface e os assets em `public/` e mantenha handlers HTTP, testes e documentação do jogo na mesma pasta.
2. Exporte o jogo em `index.js` com `id` e `create({ mount, env, dataDir, config, store })`. Importe o módulo e inclua-o no [registro](../server/games.js). O servidor monta a interface em `/games/meu-jogo/` e entrega o restante do caminho para o handler do jogo. Use URLs relativas para os assets e as chamadas à API do jogo.
3. Configure a entrada `telegram` no retorno de `create` conforme o tipo abaixo. Use um comando único em minúsculas, com até 32 letras ASCII, números ou sublinhados. Cadastre-o junto com os existentes no menu do bot via `/setcommands` no BotFather.
4. Adicione a entrada do jogo na tabela do [README do Fliperama](../README.md), rode os testes e publique pelo [deploy compartilhado](publicacao.md).

O objeto retornado por `create` implementa `handle(req, res, path, prefix)` e, se necessário, `close()` para liberar recursos. Dentro de `handle`, a raiz do jogo é `/` e uma API como `/api/scores` pertence ao jogo. O [servidor de arquivos](../server/static.js) serve arquivos de uma raiz pública indicada pelo módulo. Guarde dados persistentes em um subdiretório próprio de `dataDir`, fora da raiz pública. O Hugatto tem [aliases e caminhos de dados legados](publicacao.md#migrar-o-deploy-do-hugatto).

## Gaming Platform

Registre o jogo com `/newgame` no BotFather. Associe o nome curto exato ao comando do bot e implemente `launch(from)`, que recebe quem tocou em **Jogar** e devolve a URL HTTPS de abertura. O bot faz o `sendGame` e encaminha o callback pelo nome curto. [Gaming Platform](https://core.telegram.org/bots/games)

```js
telegram: config && {
  command: 'meu_jogo',
  gameShortName: 'nome_curto_do_botfather',
  launch: () => `${config.origin}${mount}/`,
}
```

Se o jogo precisar de sessão, use `store.sessions(id)` para emitir códigos de lançamento e mantenha a troca por cookie dentro da API do jogo. Use a [integração do Hugatto](../games/hugatto/telegram.js) como referência para o fluxo. A chamada sem identificador usada pelo Hugatto existe para preservar sessões anteriores à migração.

## Mini App

Registre um Mini App nomeado no BotFather com a URL HTTPS da sua interface. Use seu link direto no retorno do módulo. O bot envia um botão **Abrir** com esse link, inclusive em grupos. [Links diretos de Mini Apps](https://core.telegram.org/bots/webapps#direct-link-mini-apps)

```js
telegram: config && {
  command: 'meu_app',
  title: 'Meu App',
  miniAppUrl: `https://t.me/${config.username}/meuapp`,
}
```

Se o Mini App usar a identidade do jogador, valide os dados de inicialização em seu backend. Se exigir SDK ou incorporação no Telegram Web, configure a política de conteúdo nas respostas desse módulo e teste nos clientes a que ele se destina. [Integração de Mini Apps](https://core.telegram.org/bots/webapps#initializing-mini-apps)
