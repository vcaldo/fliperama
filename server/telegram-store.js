import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sqlite from 'node-sqlite3-wasm'

const CODE_MS = 90_000
export const SESSION_SECONDS = 12 * 60 * 60
const UPDATE_MS = 48 * 60 * 60 * 1000
const token = () => randomBytes(32).toString('base64url')
const digest = value => createHash('sha256').update(value).digest('hex')
const valid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value)

// Keep short-lived account data out of leaderboard backups. Persist both
// webhook receipts and token hashes across container restarts.
export function telegramStore(directory, bot, now = Date.now) {
  let db
  let nextCleanup = 0
  function open() {
    if (!db) {
      mkdirSync(directory, { recursive: true })
      db = new sqlite.Database(join(directory, 'telegram.sqlite'))
      try {
        db.exec(`
          CREATE TABLE IF NOT EXISTS updates (
            bot TEXT NOT NULL, id INTEGER NOT NULL, expires INTEGER NOT NULL,
            PRIMARY KEY (bot, id)
          ) STRICT;
          CREATE TABLE IF NOT EXISTS tickets (
            hash TEXT PRIMARY KEY, bot TEXT NOT NULL, kind TEXT NOT NULL,
            user_id INTEGER NOT NULL, name TEXT NOT NULL, expires INTEGER NOT NULL
          ) STRICT;
          CREATE INDEX IF NOT EXISTS update_expiry ON updates(expires);
          CREATE INDEX IF NOT EXISTS ticket_expiry ON tickets(expires);
        `)
      } catch (error) {
        db.close()
        db = undefined
        throw error
      }
    }
    const time = now()
    if (time >= nextCleanup) {
      db.run('DELETE FROM updates WHERE expires <= ?', time)
      db.run('DELETE FROM tickets WHERE expires <= ?', time)
      nextCleanup = time + 60_000
    }
    return db
  }
  function issue(scope, kind, id, name, ttl) {
    const value = token()
    open().run('INSERT INTO tickets(hash, bot, kind, user_id, name, expires) VALUES (?, ?, ?, ?, ?, ?)',
      [digest(value), scope, kind, id, name, now() + ttl])
    return value
  }
  return {
    close() { db?.close() },
    claim(updateId) {
      // Reserve before any external request. Even after an ambiguous timeout
      // we must not send a second game for the same update.
      return open().run('INSERT INTO updates(bot, id, expires) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
        [bot, updateId, now() + UPDATE_MS]).changes === 1
    },
    sessions(gameId) {
      // The unscoped key preserves tickets issued before the game registry.
      const scope = gameId ? `${bot}:${gameId}` : bot
      return {
        launch(id, name) {
          return issue(scope, 'code', id, name, CODE_MS)
        },
        exchange(code) {
          if (!valid(code)) return
          const row = open().get(`DELETE FROM tickets WHERE hash = ? AND bot = ? AND kind = 'code'
            AND expires > ? RETURNING user_id, name`, [digest(code), scope, now()])
          if (!row) return
          return { cookie: issue(scope, 'session', row.user_id, row.name, SESSION_SECONDS * 1000), name: row.name }
        },
        session(cookie) {
          if (!valid(cookie)) return
          const row = open().get(`SELECT user_id, name, expires FROM tickets WHERE hash = ? AND bot = ? AND kind = 'session'
            AND expires > ?`, [digest(cookie), scope, now()])
          // Long-lived sockets can check the same deadline without querying SQLite on every frame.
          if (row) return { user_id: row.user_id, name: row.name, expired: () => now() >= row.expires }
        },
      }
    },
  }
}
