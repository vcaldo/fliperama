import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sqlite from 'node-sqlite3-wasm'

const ranked = `WITH ranked AS (
  SELECT player, name, best,
    ROW_NUMBER() OVER (ORDER BY best DESC, rowid ASC) AS position
  FROM scores
)`

function open(directory) {
  mkdirSync(directory, { recursive: true })
  const db = new sqlite.Database(join(directory, 'scores.sqlite'))
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS scores (
      player TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      best INTEGER NOT NULL CHECK(best BETWEEN 0 AND 1050)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS highest ON scores(best DESC);`)
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

export function leaderboard(directory) {
  let db
  return {
    close() { db?.close() },
    standings(account, total) {
      db ??= open(directory)
      const id = account && String(account.user_id)
      if (account && total !== undefined) {
        // A retry is idempotent. A changed display name follows the account.
        db.run(`INSERT INTO scores(player, name, best) VALUES (?, ?, ?)
          ON CONFLICT(player) DO UPDATE SET name = excluded.name, best = MAX(best, excluded.best)`,
        [id, account.name, total])
      }
      const scores = db.all(ranked + ' SELECT position, name, best FROM ranked ORDER BY position LIMIT 100')
      const player = account && db.get(ranked + ' SELECT position, name, best FROM ranked WHERE player = ?', id)
      return { scores, player }
    },
  }
}
