// Executed on stdin by npm run verify:piruckle, inside the actual Alpine image.
import assert from 'node:assert/strict'
import { dictionary } from './games/piruckle/dictionary/index.js'
import { openGame } from './games/piruckle/database.js'

const known = dictionary()
for (const word of ['muito', 'voce', 'coracao', 'coracoes', 'arvore', 'apple', 'hello', 'chicago']) {
  assert.ok(known(word), word)
}
const game = openGame({ directory: '/data', source: { user: 100, chat: -123 }, known })
try {
  const row = { user_id: 100, chat_id: -123, chat_type: 'group', message_id: 99, date: 1762102800,
    caption: 'Pírúckle! voce corações CORACOES muuuito apppple pesssoooa chicago hello' }
  assert.equal(game.collect([row]), 1)
  assert.equal(game.collect([row]), 0)
  assert.deepEqual(game.stats(), { messages: 1, words: 1, links: 1 })
  const player = { user_id: 34, name: 'Teste' }
  const { day } = game.game(player)
  const { result } = game.game(player, { day, attempt: 1, guess: 'piruckle' })
  assert.equal(result.original, 'Pírúckle')
  assert.equal(result.score, 7)
  console.log('Hunspell, pt_BR, en_US e SQLite funcionando no Alpine sem rede.')
} finally {
  game.close()
}
