import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import test from 'node:test'
import sqlite from 'node-sqlite3-wasm'
import { openGame } from '../database.js'
import { extract } from '../extract.js'
import { hint } from '../hint.js'
import { feedback, normalizeGuess } from '../rules.js'
import { importMessages } from '../tools/import.js'

const source = { user: 107, chat: -1234 }
const row = (message_id, text) => ({
  chat_id: source.chat, chat_type: 'supergroup', user_id: source.user, message_id, text, date: 1765399999,
})
const player = { user_id: 6780000000001, name: 'João' }
const known = word => ['muito', 'apple', 'pessoa', 'coracao', 'voce', 'casa', 'hello'].includes(word)

async function fixture(t, timeZone) {
  const directory = await mkdtemp(join(tmpdir(), 'piruckle-'))
  let time = Date.parse('2026-03-02T02:59:59Z')
  const open = () => openGame({ directory, source, known, timeZone, now: () => time })
  let game = open()
  const db = new sqlite.Database(join(directory, 'piruckle.sqlite'))
  t.after(async () => {
    game.close()
    db.close()
    await rm(directory, { recursive: true, force: true, maxRetries: 3 })
  })
  return {
    db, get game() { return game },
    restart() { game.close(); game = open() },
    advance(ms) { time += ms },
  }
}

test('extrai só letras, preserva a grafia e ignora endereços, números, risadas e repetições conhecidas', () => {
  const text = `https://exemplo.org/Fritux?a=b www.outro.org nome@example.net t.me/bot
    @Fritux #Pírúckle /teste@bot 🦅💯 2023 x1234y çãb abcdefghi
    kkkk haha rsrsrs aaaa ahuahua hauhsuah kkkrskk
    Muuuito apppple pesssoooa voCÊ voCe coração CORACAO CASA hello
    Frííítux, Frííítux! Fritux? prrruuuxxxá👍zumpa fri\u0301tux`
  assert.deepEqual(extract(text, known), [
    { word: 'fritux', original: 'Frííítux' },
    { word: 'fritux', original: 'Fritux' },
    { word: 'pruxa', original: 'prrruuuxxxá' },
    { word: 'zumpa', original: 'zumpa' },
    { word: 'fritux', original: 'fri\u0301tux' },
  ])
})

test('dica preserva contexto, pontuação e cerca de 40% das palavras em torno da grafia sorteada', () => {
  const text = 'Eu levei o Fritux pra jogar bola no campo hoje!'
  const clue = hint(text, 'Fritux', 'fritux')
  assert.equal(clue.match(/████/g).length, 6)
  assert.match(clue, /jogar bola/)
  assert.ok(clue.endsWith('!'))
  const long = 'Fritux ' + 'antes '.repeat(12) + 'Frííítux ' + 'depois '.repeat(12)
  const words = hint(long, 'Frííítux', 'fritux').split(' ')
  assert.equal(words.length, 17)
  assert.equal(words[0], '…')
  assert.equal(words[8], '████')
  assert.equal(words.at(-1), '…')
  assert.equal(words.filter(w => w === '████').length, 9)
})

test('dica oculta todas as ocorrências, mesmo sem contexto ou com grafias diferentes', () => {
  assert.equal(hint('Fritux!', 'Fritux', 'fritux'), '████!')
  const text = 'Fritux FRÍTUX fri\u0301tux Frííítux frituxes @alguem https://exemplo.org/Fritux 12:45'
  assert.equal(hint(text, 'Frííítux', 'fritux'), '████ ████ ████ ████ ████ ████: ████')
  assert.equal(hint('texto sem a origem', 'Fritux', 'fritux'), '████')
})

test('dica não muda com palpites, novas mensagens, outro jogador ou reinício e só acompanha a partida aberta', async t => {
  const f = await fixture(t)
  const text = 'Você viu Frííítux em casa?'
  f.game.collect([row(1, text)])
  const first = f.game.game(player)
  assert.match(first.hint, /████/)
  assert.doesNotMatch(JSON.stringify(first), /fr[ií]|original|date|user_id|text|1765399999/i)
  f.game.collect([row(2, 'Fritux')])
  const entry = { day: first.day, guess: 'xxxxxx', attempt: 1 }
  assert.equal(f.game.game(player, entry).hint, first.hint)
  f.restart()
  assert.equal(f.game.game(player).hint, first.hint)
  assert.equal(f.game.game({ user_id: 9, name: 'Ana' }).hint, first.hint)
  const end = f.game.game(player, { ...entry, guess: 'fritux', attempt: 2 })
  assert.equal(end.hint, undefined)
  assert.equal(end.result.text, text)
  assert.equal(end.result.score, 5)
})

test('apenas os acentos são ignorados no palpite, e as letras exatas têm prioridade nas repetições', () => {
  assert.equal(normalizeGuess('AÇÃo', 4), 'acao')
  assert.equal(normalizeGuess('AÇA\u0303o', 4), 'acao')
  assert.equal(normalizeGuess('aaaaa', 5), 'aaaaa')
  for (const guess of [null, 123, [], 'casa ', 'aa3a', 'å!as', 'maçãs', 'abc', 'ab🙂', 'a bç']) {
    assert.equal(normalizeGuess(guess, 4), undefined)
  }
  assert.deepEqual(feedback('arara', 'aaaaa'), ['correct', 'absent', 'correct', 'absent', 'correct'])
  assert.deepEqual(feedback('abaca', 'baaab'), ['present', 'present', 'correct', 'present', 'absent'])
  assert.deepEqual(feedback('abbey', 'babbb'), ['present', 'present', 'correct', 'absent', 'absent'])
})

test('uma palavra, todas as grafias e mensagens, sem duplicar ou reativar a já usada', async t => {
  const { db, game } = await fixture(t)
  assert.equal(game.collect([row(1, 'Hello, casa!'), row(2, 'FríTux fritux FríTux'), row(2, 'Outra')]), 1)
  assert.deepEqual(game.stats(), { messages: 1, words: 1, links: 2 })
  const { day } = game.game(player)
  assert.equal(game.collect([row(3, 'FRITUX'), row(3, 'Fritux')]), 1)
  assert.deepEqual(game.stats(), { messages: 2, words: 1, links: 3 })
  assert.equal(db.get('SELECT available FROM game_words').available, 0)
  const { result } = game.game(player, { day, guess: 'fritux', attempt: 1 })
  assert.equal(result.text, 'FríTux fritux FríTux')
  assert.ok(result.text.includes(result.original))
  assert.equal(result.date, row().date)
  assert.equal(result.score, 6)
})

test('importação em lotes aceita UTF-8 com BOM e preserva a coleta ao vivo na repetição', async t => {
  const { game } = await fixture(t)
  game.collect([row(1, 'Frítux')])
  const { day } = game.game(player)
  const records = [
    { ...row(60, 'Privado'), chat_type: 'private' }, { ...row(61, 'Outro'), user_id: 123 },
    ...Array.from({ length: 51 }, (_, i) => row(i + 1, 'Fritux')),
  ]
  const input = '\uFEFF' + records.map(r => JSON.stringify(r)).join('\r\n') + '\r\n\r\n'
  const batches = []
  const load = () => importMessages(Readable.from([input]), source, rows => {
    batches.push(rows.length)
    return game.collect(rows)
  })
  assert.deepEqual(await load(), { read: 53, inserted: 50 })
  assert.deepEqual(await load(), { read: 53, inserted: 0 })
  assert.deepEqual(batches, [50, 1, 50, 1])
  assert.deepEqual(game.stats(), { messages: 51, words: 1, links: 51 })
  assert.equal(game.game(player, { day, guess: 'fritux', attempt: 1 }).result.original, 'Frítux')
})

test('sorteio, última tentativa e coleta são atômicos mesmo com falha no SQLite', async t => {
  const { db, game } = await fixture(t)
  const fail = table => db.exec(`CREATE TRIGGER broken BEFORE INSERT ON ${table}
    BEGIN SELECT RAISE(ABORT, 'falha simulada'); END`)
  const repair = () => db.exec('DROP TRIGGER broken')
  fail('game_word_messages')
  assert.throws(() => game.collect([row(1, 'fritux')]))
  assert.deepEqual(game.stats(), { messages: 0, words: 0, links: 0 })
  repair()
  game.collect([row(1, 'fritux')])
  fail('challenges')
  assert.throws(() => game.game(player))
  assert.equal(db.get('SELECT available FROM game_words').available, 1)
  repair()
  const { day } = game.game(player)
  fail('results')
  const guess = { day, attempt: 1, guess: 'frítux' }
  assert.throws(() => game.game(player, guess))
  assert.deepEqual(game.game(player).guesses, [])
  repair()
  assert.equal(game.game(player, guess).result.score, 6)
})

test('virada em São Paulo, retomada, esgotamento e novo contexto sem repetir palavra', async t => {
  const f = await fixture(t)
  f.game.collect([row(1, 'Zupa')])
  const first = f.game.game(player)
  assert.equal(first.day, '2026-03-01')
  assert.equal(JSON.stringify(first).toLowerCase().includes('zupa'), false)
  const guess = { day: first.day, attempt: 1, guess: 'nada' }
  const state = f.game.game(player, guess)
  f.game.collect([row(2, 'zupa frolito')])
  f.restart()
  assert.deepEqual(f.game.game(player), state)
  assert.deepEqual(f.game.game(player, guess), state)
  assert.equal(f.game.game(player, { ...guess, guess: 'zupa' }).status, 409)
  f.advance(1000)
  const second = f.game.game(player)
  assert.equal(second.day, '2026-03-02')
  assert.equal(second.length, 7)
  assert.equal(second.limit, 7)
  assert.deepEqual(second.guesses, [])
  assert.equal(f.game.game(player, guess).status, 409)
  f.advance(86_400_000)
  assert.equal(f.game.game(player).unavailable, true)
  f.game.collect([row(3, 'Zupa Frolito')])
  assert.equal(f.game.game(player).unavailable, true)
  f.game.collect([row(4, 'frong')])
  assert.equal(f.game.game(player).length, 5)
  assert.equal(f.db.get('SELECT count(*) AS n FROM challenges').n, 3)
})

test('todos os comprimentos, fuso alternativo, acerto na última e derrota valendo zero', async t => {
  const f = await fixture(t, 'UTC')
  for (const word of ['zupa', 'frong', 'fritux', 'frolito', 'piruckle']) {
    f.game.collect([row(word.length, word)])
    const { day, limit, length } = f.game.game(player)
    if (length === 4) assert.equal(day, '2026-03-02')
    assert.equal(length, word.length)
    assert.equal(limit, word.length <= 6 ? 6 : 7)
    assert.equal(f.game.game(player, { day, attempt: 1, guess: 'x' }).status, 400)
    const wrong = 'x'.repeat(length)
    for (let attempt = 1; attempt < limit; attempt++) {
      const current = f.game.game(player, { day, attempt, guess: wrong })
      assert.equal(current.result, undefined)
      assert.equal(current.guesses.length, attempt)
    }
    const lose = { day, attempt: limit, guess: wrong }
    const state = f.game.game(player, lose)
    assert.equal(state.result.score, 0)
    assert.equal(state.result.word, word)
    assert.equal(state.result.text, word)
    assert.deepEqual(f.game.game(player, lose), state)
    assert.equal(f.game.game(player, { day, attempt: limit + 1, guess: word }).status, 409)
    const other = { user_id: 222, name: 'Outro' }
    for (let attempt = 1; attempt < limit; attempt++) f.game.game(other, { day, attempt, guess: wrong })
    assert.equal(f.game.game(other, { day, attempt: limit, guess: word }).result.score, 1)
    assert.deepEqual(f.game.ranking(player).scores.map(s => s.score), [1, 0])
    f.advance(86_400_000)
    assert.deepEqual(f.game.ranking(player).scores, [])
  }
  assert.equal(f.db.get('SELECT count(*) AS n FROM results').n, 10)
})
