import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sqlite from 'node-sqlite3-wasm'
import { dictionary } from '../dictionary/index.js'
import { sourceConfig } from '../source.js'

const { chat } = sourceConfig(process.env)
const known = dictionary()
const file = join(process.env.FLIPERAMA_DATA_DIR, 'piruckle.sqlite')
const db = new sqlite.Database(file, { readOnly: true })
try {
  const invalid = db.get(`SELECT count(*) AS n FROM messages WHERE chat_id != ?`, chat).n
  const orphaned = db.get(`SELECT count(*) AS n FROM game_words w WHERE NOT EXISTS (
    SELECT 1 FROM game_word_messages x JOIN messages m ON m.id = x.message_id
    WHERE x.word_id = w.id AND m.chat_id = ?)`, chat).n
  const accepted = db.all('SELECT word FROM game_words').filter(row => known(row.word)).length
  const lengths = db.all('SELECT length, count(*) AS words FROM game_words GROUP BY length ORDER BY length')
  console.log({ lengths, invalid, orphaned, accepted })
  if (invalid || orphaned || accepted || db.get('PRAGMA integrity_check').integrity_check !== 'ok' ||
      db.all('PRAGMA foreign_key_check').length) throw new Error('A base do Piruckle precisa de revisão.')

  // Private output is opt-in. Never print raw messages or overwrite a report.
  if (process.argv[2] === '--examples') {
    const samples = db.all(`SELECT w.word, x.original_form, m.text, datetime(m.date,'unixepoch') AS utc
      FROM game_words w JOIN game_word_messages x ON x.id = (
        SELECT id FROM game_word_messages WHERE word_id = w.id ORDER BY random() LIMIT 1
      ) JOIN messages m ON m.id = x.message_id ORDER BY random() LIMIT 50`)
    const content = samples.map((row, i) =>
      `${i + 1}. ${row.word} (${row.original_form}) · ${row.utc} UTC\n${row.text}`).join('\n\n')
    writeFileSync('/report/amostra.txt', content + '\n', { mode: 0o600, flag: 'wx' })
  }
} finally {
  db.close()
}
