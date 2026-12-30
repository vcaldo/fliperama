import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sqlite from 'node-sqlite3-wasm'
import { eligible } from './source.js'
import { extract } from './extract.js'
import { hint } from './hint.js'
import { feedback, maxAttempts, normalizeGuess } from './rules.js'

export const DEFAULT_ZONE = 'America/Sao_Paulo'

const schema = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL,
    message_id INTEGER NOT NULL,
    date INTEGER NOT NULL,
    text TEXT NOT NULL,
    UNIQUE (chat_id, message_id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS game_words (
    id INTEGER PRIMARY KEY,
    word TEXT UNIQUE NOT NULL,
    length INTEGER NOT NULL CHECK(length BETWEEN 4 AND 8 AND length = length(word)),
    available INTEGER NOT NULL DEFAULT 1 CHECK(available IN (0, 1)),
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  ) STRICT;
  CREATE TABLE IF NOT EXISTS game_word_messages (
    id INTEGER PRIMARY KEY,
    word_id INTEGER NOT NULL REFERENCES game_words(id),
    message_id INTEGER NOT NULL REFERENCES messages(id),
    original_form TEXT NOT NULL,
    UNIQUE (word_id, message_id, original_form)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS challenges (
    day TEXT PRIMARY KEY,
    word_id INTEGER UNIQUE NOT NULL REFERENCES game_words(id),
    source_id INTEGER NOT NULL REFERENCES game_word_messages(id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS guesses (
    day TEXT NOT NULL REFERENCES challenges(day),
    user_id INTEGER NOT NULL,
    attempt INTEGER NOT NULL CHECK(attempt BETWEEN 1 AND 7),
    guess TEXT NOT NULL,
    PRIMARY KEY (day, user_id, attempt)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY,
    day TEXT NOT NULL REFERENCES challenges(day),
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 7),
    UNIQUE (day, user_id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS daily_ranking ON results(day, score DESC, id ASC);
`

// All writes go through the service. Never yield the event loop mid-transaction.
function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const value = work()
    db.exec('COMMIT')
    return value
  } catch (error) {
    if (db.inTransaction) db.exec('ROLLBACK')
    throw error
  }
}

function collect(db, source, known, message) {
  if (!eligible(source, message)) return false
  const { chat_id, message_id, date } = message
  if (db.get('SELECT 1 FROM messages WHERE chat_id = ? AND message_id = ?', [chat_id, message_id])) return false
  const text = [message.text, message.caption].filter(value => typeof value === 'string' && value).join('\n')
  const words = extract(text, known)
  if (!words.length) return false
  const row = db.run('INSERT INTO messages(chat_id, message_id, date, text) VALUES (?, ?, ?, ?)',
    [chat_id, message_id, date, text])
  for (const { word, original } of words) {
    db.run('INSERT INTO game_words(word, length) VALUES (?, ?) ON CONFLICT(word) DO NOTHING', [word, word.length])
    db.run(`INSERT INTO game_word_messages(word_id, message_id, original_form)
      SELECT id, ?, ? FROM game_words WHERE word = ?`, [row.lastInsertRowid, original, word])
  }
  return true
}

function challenge(db, day) {
  const saved = db.get(`SELECT w.word, c.source_id FROM challenges c
    JOIN game_words w ON w.id = c.word_id WHERE c.day = ?`, day)
  if (saved) return saved

  const word = db.get('SELECT id, word FROM game_words WHERE available = 1 ORDER BY random() LIMIT 1')
  if (!word) return
  const source = db.get('SELECT id FROM game_word_messages WHERE word_id = ? ORDER BY random() LIMIT 1', word.id)
  db.run('UPDATE game_words SET available = 0 WHERE id = ?', word.id)
  db.run('INSERT INTO challenges(day, word_id, source_id) VALUES (?, ?, ?)', [day, word.id, source.id])
  return { word: word.word, source_id: source.id }
}

function play(db, day, player, entry) {
  const conflict = { status: 409, error: 'A partida mudou. Atualize o tabuleiro.' }
  if (entry && entry.day !== day) return conflict
  const puzzle = challenge(db, day)
  if (!puzzle) return { day, unavailable: true }

  const { word, source_id } = puzzle
  const limit = maxAttempts(word.length)
  const key = [day, player.user_id]
  const guesses = db.all('SELECT guess FROM guesses WHERE day = ? AND user_id = ? ORDER BY attempt', key)
    .map(row => row.guess)
  let result = db.get('SELECT score FROM results WHERE day = ? AND user_id = ?', key)

  if (entry) {
    const guess = normalizeGuess(entry.guess, word.length)
    if (!guess) return { status: 400, error: `Use ${word.length} letras.` }
    // A retry after a lost response must not consume an extra attempt.
    if (entry.attempt === guesses.length + 1 && !result) {
      db.run('INSERT INTO guesses(day, user_id, attempt, guess) VALUES (?, ?, ?, ?)', [...key, entry.attempt, guess])
      guesses.push(guess)
      if (guess === word || guesses.length === limit) {
        const score = guess === word ? limit - guesses.length + 1 : 0
        db.run('INSERT INTO results(day, user_id, name, score) VALUES (?, ?, ?, ?)', [...key, player.name, score])
        result = { score }
      }
    } else if (!Number.isInteger(entry.attempt) || guesses[entry.attempt - 1] !== guess) {
      return conflict
    }
  }

  const state = {
    day, length: word.length, limit,
    guesses: guesses.map(guess => ({ guess, feedback: feedback(word, guess) })),
  }
  const origin = db.get(`SELECT x.original_form AS original, m.date, m.text
    FROM game_word_messages x JOIN messages m ON m.id = x.message_id WHERE x.id = ?`, source_id)
  if (result) state.result = { score: result.score, word, ...origin }
  else state.hint = hint(origin.text, origin.original, word)
  return state
}

function localChallenge(db, day) {
  // One synthetic message per calendar day. No source chat or native dictionary.
  const id = Date.parse(day) / 86400000
  const letter = n => String.fromCharCode(97 + Math.floor(n) % 26)
  const word = 'zu' + letter(id / 676) + 'p' + letter(id / 26) + 'x' + letter(id)
  collect(db, { user: 1, chat: -1 }, token => token !== word, {
    user_id: 1, chat_id: -1, chat_type: 'group', message_id: id, date: id * 86400,
    text: 'A palavra de hoje é ' + word + '!',
  })
}

export function openGame({ directory, source, known, local = false, timeZone = DEFAULT_ZONE, now = Date.now }) {
  const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone })
  const today = () => calendar.format(now())
  mkdirSync(directory, { recursive: true })
  const db = new sqlite.Database(join(directory, 'piruckle.sqlite'))
  try {
    db.exec(schema)
  } catch (error) {
    db.close()
    throw error
  }
  return {
    stats() {
      return db.get(`SELECT (SELECT count(*) FROM messages) AS messages,
        (SELECT count(*) FROM game_words) AS words,
        (SELECT count(*) FROM game_word_messages) AS links`)
    },
    collect(messages) {
      return transaction(db, () => messages.filter(message => collect(db, source, known, message)).length)
    },
    game(player, entry) {
      const state = transaction(db, () => {
        const day = today()
        if (local) localChallenge(db, day)
        return play(db, day, player, entry)
      })
      return { ...state, timeZone, name: player.name }
    },
    ranking(player) {
      const day = today()
      const scores = db.all(`SELECT name, score, user_id = ? AS mine FROM results
        WHERE day = ? ORDER BY score DESC, id ASC LIMIT 10`, [player.user_id, day])
      return { day, scores }
    },
    close() { db.close() },
  }
}
